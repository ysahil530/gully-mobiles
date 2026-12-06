"""Repeat implemented-phase checks and save real output; never reads secrets."""

import json
import os
import shutil
import subprocess
import sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPORTS = ROOT / "docs" / "reports"
FRONTEND = ROOT / "frontend"
BACKEND = ROOT / "backend"
PYTHON = BACKEND / ".venv" / ("Scripts/python.exe" if os.name == "nt" else "bin/python")
NPM = shutil.which("npm.cmd" if os.name == "nt" else "npm")


def main() -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    if NPM is None or not PYTHON.exists():
        print("Install frontend dependencies and run `uv sync` in backend first.")
        return 1
    REPORTS.mkdir(parents=True, exist_ok=True)
    checks = [
        ("frontend-lint", FRONTEND, [NPM, "run", "lint"]),
        ("frontend-typecheck", FRONTEND, [NPM, "run", "typecheck"]),
        (
            "jest",
            FRONTEND,
            [
                NPM,
                "run",
                "test:coverage",
                "--",
                "--json",
                "--outputFile=../docs/reports/jest-results.json",
            ],
        ),
        ("frontend-build", FRONTEND, [NPM, "run", "build"]),
        ("backend-lint", BACKEND, [str(PYTHON), "-m", "ruff", "check", "app", "tests"]),
        (
            "backend-format",
            BACKEND,
            [str(PYTHON), "-m", "ruff", "format", "--check", "app", "tests"],
        ),
        ("backend-typecheck", BACKEND, [str(PYTHON), "-m", "mypy", "app", "tests"]),
        ("pytest", BACKEND, [str(PYTHON), "-m", "pytest"]),
        ("playwright", FRONTEND, [NPM, "exec", "--", "playwright", "test"]),
    ]
    outcomes = []
    for name, cwd, command in checks:
        result = subprocess.run(
            command,
            cwd=cwd,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
        (REPORTS / f"{name}.txt").write_text(result.stdout, encoding="utf-8")
        outcomes.append(
            {"check": name, "command": command, "exit_code": result.returncode}
        )
        print(f"{name}: {'PASS' if result.returncode == 0 else 'FAIL'}")
        if result.returncode:
            print(result.stdout)
            break
    summary = {
        "measured_at": datetime.now(
            timezone(timedelta(hours=5, minutes=30))
        ).isoformat(),
        "phase": 2,
        "checks": outcomes,
        "all_passed": len(outcomes) == len(checks)
        and all(item["exit_code"] == 0 for item in outcomes),
    }
    (REPORTS / "checks.json").write_text(
        json.dumps(summary, indent=2) + "\n", encoding="utf-8"
    )
    coverage = FRONTEND / "coverage" / "coverage-summary.json"
    if coverage.exists():
        shutil.copyfile(coverage, REPORTS / "coverage-summary.json")
    return 0 if summary["all_passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
