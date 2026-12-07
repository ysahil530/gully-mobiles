"""Repeat implemented-phase checks and save real output; never reads secrets."""

import argparse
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--phase", type=int, default=6)
    parser.add_argument("--report-subdir")
    args = parser.parse_args()
    if args.report_subdir and (
        not args.report_subdir.isascii()
        or not all(c.isalnum() or c in "_-" for c in args.report_subdir)
    ):
        parser.error("--report-subdir must be a simple folder name")
    reports = REPORTS / args.report_subdir if args.report_subdir else REPORTS
    if NPM is None or not PYTHON.exists():
        print("Install frontend dependencies and run `uv sync` in backend first.")
        return 1
    reports.mkdir(parents=True, exist_ok=True)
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
                f"--outputFile={reports / 'jest-results.json'}",
            ],
        ),
        ("frontend-build", FRONTEND, [NPM, "run", "build"]),
        (
            "backend-lint",
            BACKEND,
            [str(PYTHON), "-m", "ruff", "check", "app", "scripts", "tests"],
        ),
        (
            "backend-format",
            BACKEND,
            [str(PYTHON), "-m", "ruff", "format", "--check", "app", "scripts", "tests"],
        ),
        (
            "backend-typecheck",
            BACKEND,
            [str(PYTHON), "-m", "mypy", "app", "scripts", "tests"],
        ),
        ("pytest", BACKEND, [str(PYTHON), "-m", "pytest"]),
        ("playwright", FRONTEND, [NPM, "exec", "--", "playwright", "test"]),
    ]
    outcomes = []
    for name, cwd, command in checks:
        child_env = os.environ.copy()
        child_env["PLAYWRIGHT_JSON_OUTPUT_FILE"] = str(reports / "playwright.json")
        result = subprocess.run(
            command,
            cwd=cwd,
            env=child_env,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            encoding="utf-8",
            errors="replace",
            check=False,
        )
        (reports / f"{name}.txt").write_text(result.stdout, encoding="utf-8")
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
        "phase": args.phase,
        "checks": outcomes,
        "all_passed": len(outcomes) == len(checks)
        and all(item["exit_code"] == 0 for item in outcomes),
    }
    (reports / "checks.json").write_text(
        json.dumps(summary, indent=2) + "\n", encoding="utf-8"
    )
    coverage = FRONTEND / "coverage" / "coverage-summary.json"
    if coverage.exists():
        shutil.copyfile(coverage, reports / "coverage-summary.json")
    return 0 if summary["all_passed"] else 1


if __name__ == "__main__":
    sys.exit(main())
