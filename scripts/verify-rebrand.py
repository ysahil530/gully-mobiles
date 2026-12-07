"""Save an honest old-name scan without reading secrets or rewriting evidence."""

import json
import re
import subprocess
from datetime import UTC, datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
REPORT = ROOT / "docs" / "reports" / "gullymobiles-hosting-review" / "rename-scan.json"
PATTERN = re.compile(r"gadget[ _-]?galli|\bgalli\b|\bGalliOS\b", re.IGNORECASE)
OLD_PATH = re.compile(
    r"(?<![\w-])gadget-galli(?=[/\\])|(?<=[/\\])gadget-galli(?![\w-])",
    re.IGNORECASE,
)
TEXT_SUFFIXES = {
    ".py",
    ".ts",
    ".tsx",
    ".css",
    ".js",
    ".mjs",
    ".cjs",
    ".json",
    ".jsonl",
    ".md",
    ".txt",
    ".log",
    ".toml",
    ".lock",
    ".yaml",
    ".yml",
    ".html",
    ".svg",
    ".code-workspace",
}


def exception(path: str, line: str) -> str | None:
    if path == "scripts/verify-rebrand.py":
        return "scan pattern and explicit compatibility allowlist"
    if (
        path.startswith(("docs/reports/", "eval/results/"))
        or path == "eval/retrieval-samples.json"
    ):
        return "recorded outcomes; historical identifiers retained"
    if path in ("backend/prompts/shopping-v1.txt", "backend/prompts/shopping-v2.txt"):
        return "historical prompt version"
    if path in ("docs/phase-1.md", "docs/phase-3.md"):
        return "historical phase note"
    if path == "backend/app/rag.py" and line == 'LEGACY_COLLECTION = "gadget-galli"':
        return "one-time Chroma collection migration identifier"
    if path in (
        "frontend/src/components/CartContext.tsx",
        "frontend/src/components/Assistant.tsx",
    ) and line.startswith("const LEGACY_STORAGE"):
        return "legacy browser storage migration key"
    if path.endswith((".test.ts", ".test.tsx")) or "/tests/" in path:
        return "regression-test reference"
    if path in ("data/products.json", "docs/data-review.md") and "GalliOS" in line:
        return "unchanged fictional product specification"
    if path in (
        "README.md",
        "docs/design-brief.md",
        "docs/phase-7.md",
        "docs/hosting-readiness.md",
    ):
        return "documented compatibility or local-directory exception"
    return None


def main() -> int:
    command = ["git", "ls-files", "-z", "--cached", "--others", "--exclude-standard"]
    listed = subprocess.run(command, cwd=ROOT, check=True, capture_output=True).stdout
    matches = []
    old_paths = []
    files_scanned = 0
    for name in sorted(set(listed.decode("utf-8").split("\0")) - {""}):
        path = ROOT / name
        # Explicitly exclude the private file even if accidentally tracked.
        if path.name.startswith(".env") or path == REPORT or not path.is_file():
            continue
        if path.suffix not in TEXT_SUFFIXES:
            continue
        files_scanned += 1
        raw = path.read_bytes()
        encoding = "utf-16" if raw.startswith((b"\xff\xfe", b"\xfe\xff")) else "utf-8"
        for number, line in enumerate(raw.decode(encoding).splitlines(), 1):
            if OLD_PATH.search(line):
                old_paths.append({"path": name, "line": number})
            found = list(PATTERN.finditer(line))
            if found:
                matches.append(
                    {
                        "path": name,
                        "line": number,
                        "occurrences": len(found),
                        "exception": exception(name, line.strip()),
                    }
                )
    unexpected = [item for item in matches if item["exception"] is None]
    report = {
        "measured_at": datetime.now(UTC).isoformat(),
        "command": command,
        "scope": "tracked and non-ignored untracked UTF-8/UTF-16 text files",
        "excluded": "private .env files, ignored caches/dependencies/build/index, binary assets, .git internals, this report",
        "pattern": PATTERN.pattern,
        "files_scanned": files_scanned,
        "matching_files": len({item["path"] for item in matches}),
        "matched_lines": len(matches),
        "unexpected_matches": len(unexpected),
        "old_folder_path_matches": len(old_paths),
        "old_folder_paths": old_paths,
        "old_name_free_whole_repository_claim": False,
        "matches": matches,
    }
    REPORT.parent.mkdir(parents=True, exist_ok=True)
    REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(
        f"Scanned {files_scanned} text files; {len(unexpected)} unexpected matching lines; "
        f"{len(old_paths)} old folder paths."
    )
    for item in unexpected:
        print(f"{item['path']}:{item['line']}")
    for item in old_paths:
        print(f"Old folder path: {item['path']}:{item['line']}")
    return 1 if unexpected or old_paths else 0


if __name__ == "__main__":
    raise SystemExit(main())
