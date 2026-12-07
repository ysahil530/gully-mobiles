import argparse
import asyncio
import json
from pathlib import Path

import pytest
from pydantic import SecretStr, ValidationError

from app.config import Settings
from app.rag import RagIndex
from app.schemas import AgentAnswer, TextBlock
from scripts import evaluate as evaluation
from tests.conftest import FakeChat, model_reply


def test_dataset_has_twenty_reviewed_cases_and_all_required_categories() -> None:
    questions = evaluation.load_questions()
    assert len(questions) == 20
    assert {question.kind for question in questions} >= {
        "spec",
        "recommendation",
        "comparison",
        "emi",
        "delivery",
        "policy",
        "review",
        "hinglish",
        "hindi",
        "out_of_scope",
        "adversarial",
    }
    assert sum(question.expected_refusal for question in questions) == 2
    with pytest.raises(ValidationError):
        evaluation.Question.model_validate(
            {
                "id": "q-01",
                "kind": "spec",
                "message": "phone",
                "expected_ids": [],
            }
        )


def test_dataset_rejects_duplicate_and_unknown_labels(tmp_path: Path) -> None:
    path = tmp_path / "questions.jsonl"
    item = evaluation.load_questions()[0].model_dump_json()
    path.write_text(item + "\n" + item, encoding="utf-8")
    with pytest.raises(ValueError, match="unique"):
        evaluation.load_questions(path)
    path.write_text(item.replace("ph-06", "ph-99"), encoding="utf-8")
    with pytest.raises(ValueError, match="reviewed"):
        evaluation.load_questions(path)


def test_top_five_chunk_scoring_and_latency_percentiles() -> None:
    assert evaluation.retrieval_score(["ph-01", "ph-06"], ["ph-06"]) == {
        "hit_at_5": 1.0,
        "reciprocal_rank_at_5": 0.5,
    }
    assert evaluation.retrieval_score(["ph-01"] * 5 + ["ph-06"], ["ph-06"])["hit_at_5"] == 0
    assert evaluation.percentile([], 0.95) is None
    assert evaluation.percentile([100, 200, 300], 0.5) == 200
    assert evaluation.percentile([100, 200, 300], 0.95) == 290


def test_redaction_preserves_numeric_metrics_and_valid_json() -> None:
    safe = evaluation.redact_data(
        {
            "latency_ms": 1234.123456789,
            "message": "Contact person@example.test or 9876543210.",
        }
    )
    encoded = json.dumps(safe)
    assert json.loads(encoded)["latency_ms"] == 1234.123456789
    assert "person@example.test" not in encoded and "9876543210" not in encoded


@pytest.mark.parametrize(
    "response,status",
    [
        (model_reply('{"verdict":"faithful","reason":"Matches tool evidence."}'), "ok"),
        (model_reply('{"verdict":"invented","reason":"No valid judgment."}'), "unavailable"),
        (model_reply("not JSON"), "unavailable"),
    ],
)
def test_judge_is_validated_and_reports_actual_usage(response: object, status: str) -> None:
    model = FakeChat([response])  # type: ignore[list-item]
    result = asyncio.run(
        evaluation.judge_answer(
            model,
            Settings(),
            evaluation.load_questions()[0],
            AgentAnswer(blocks=[TextBlock(content="Please choose a phone.")]),
            [],
        )
    )
    assert result["status"] == status
    assert result["usage"]["total_tokens"] == 110  # type: ignore[index]
    if status != "ok":
        assert result["verdict"] is None
    assert not model.generations[0][1].tools


def test_missing_judge_usage_and_budget_never_count_as_success() -> None:
    response = model_reply('{"verdict":"faithful","reason":"Matches."}')
    response.usage_metadata = None
    model = FakeChat([response])
    result = asyncio.run(
        evaluation.judge_answer(
            model,
            Settings(),
            evaluation.load_questions()[0],
            AgentAnswer(blocks=[TextBlock(content="Please choose a phone.")]),
            [],
        )
    )
    assert result["status"] == "usage_unavailable"
    assert result["verdict"] is None and result["usage"] is None
    assert result["reserved_tokens"] == 356
    model = FakeChat([])
    model.input_count = Settings().max_input_tokens + 1
    result = asyncio.run(
        evaluation.judge_answer(
            model,
            Settings(),
            evaluation.load_questions()[0],
            AgentAnswer(blocks=[TextBlock(content="Please choose a phone.")]),
            [],
        )
    )
    assert result["status"] == "input_budget"
    assert not model.generations


def test_no_agents_or_judges_do_not_become_zero_latency_or_perfect_faithfulness() -> None:
    summary = evaluation.summarize(
        [
            {"retrieval": {"hit_at_5": 1.0, "reciprocal_rank_at_5": 0.5}},
        ],
        True,
    )
    assert summary["faithfulness"] is None
    assert summary["latency_p95_ms"] is None
    assert summary["refusal_accuracy"] is None
    assert summary["hit_at_5"] == 1


def test_evaluation_can_run_offline_with_explicit_fakes_and_safe_reports(
    monkeypatch: pytest.MonkeyPatch, fake_index: RagIndex, tmp_path: Path
) -> None:
    class ClosingFakeChat(FakeChat):
        async def close(self) -> None:
            pass

    model = ClosingFakeChat(
        [
            model_reply(),
            model_reply(AgentAnswer(blocks=[TextBlock(content="Please choose a phone.")])),
            model_reply(),
            model_reply(AgentAnswer(blocks=[TextBlock(content="Please choose a phone.")])),
        ]
    )
    monkeypatch.setattr(evaluation, "GeminiChat", lambda settings: model)
    monkeypatch.setattr(evaluation, "open_index", lambda settings: fake_index)
    monkeypatch.setattr(
        evaluation,
        "load_settings",
        lambda: Settings(gemini_api_key=SecretStr("test-secret-never-publish")),
    )
    args = argparse.Namespace(
        questions=evaluation.QUESTIONS,
        limit=1,
        judge_model=None,
        retrieval_only=False,
        no_judge=True,
        output=tmp_path / "reports",
    )
    assert asyncio.run(evaluation.evaluate(args)) == 0
    report = json.loads((args.output / "results.json").read_text(encoding="utf-8"))
    assert report["full_dataset"] is False
    assert report["judge_enabled"] is False
    assert report["summary"]["hybrid"]["agent_runs"] == 1
    assert report["summary"]["vector"]["faithfulness"] is None
    assert "test-secret" not in (args.output / "results.json").read_text(encoding="utf-8")
    assert "not measured" in (args.output / "results.md").read_text(encoding="utf-8")
    assert (
        json.loads((args.output / "manual-sample.json").read_text(encoding="utf-8"))[
            "review_status"
        ]
        == "pending"
    )
