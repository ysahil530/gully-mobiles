"""Audit the production preview only; writes the unmodified Lighthouse reports."""

import argparse
import hashlib
import json
import os
import shutil
import subprocess
import sys
from datetime import UTC, datetime
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
FRONTEND = ROOT / "frontend"
REPORTS = ROOT / "docs" / "reports" / "lighthouse-phase-2"
BASE = "http://127.0.0.1:4173"
ROUTES = {
    "home": "/",
    "phones": "/shop?category=phones",
    "product": "/product/aarvya-roshni",
    "search": "/search?q=nazar",
}
WIDTHS = (360, 768, 1280)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--width", action="append", type=int, choices=WIDTHS)
    parser.add_argument("--route", action="append", choices=ROUTES)
    parser.add_argument("--report-directory", default="lighthouse-phase-2")
    parser.add_argument(
        "--base-url", default=BASE, help="Production preview or deployed HTTPS origin."
    )
    args = parser.parse_args()
    base = args.base_url.rstrip("/")
    if not base.startswith(("http://127.0.0.1:", "https://")):
        parser.error("Use the local production preview or a deployed HTTPS origin.")
    widths = args.width or WIDTHS
    routes = {
        name: path
        for name, path in ROUTES.items()
        if not args.route or name in args.route
    }
    reports = ROOT / "docs" / "reports" / args.report_directory
    build_hash = None
    node = shutil.which("node")
    lighthouse = FRONTEND / "node_modules" / "lighthouse" / "cli" / "index.js"
    if not node or not lighthouse.exists():
        print("Install the Lighthouse dev dependency in frontend first.")
        return 1
    try:
        with urlopen(base, timeout=15) as response:
            if response.status != 200:
                raise RuntimeError("Preview is not responding with HTTP 200.")
            build_hash = hashlib.sha256(response.read()).hexdigest()
    except (URLError, OSError) as error:
        print(f"The production origin {base} is unavailable: {error}")
        return 1

    reports.mkdir(parents=True, exist_ok=True)
    summary = []
    for width in widths:
        for name, path in routes.items():
            target = reports / f"{name}-{width}"
            command = [
                node,
                str(lighthouse),
                base + path,
                "--output=json",
                "--output=html",
                f"--output-path={target}",
                "--only-categories=performance,accessibility,best-practices",
                "--form-factor=mobile",
                "--throttling-method=simulate",
                "--screenEmulation.mobile=true",
                f"--screenEmulation.width={width}",
                "--screenEmulation.height=900",
                "--screenEmulation.deviceScaleFactor=1",
                "--chrome-flags=--headless=new --disable-gpu",
                "--quiet",
            ]
            print(f"Auditing {name} at {width}px...", flush=True)
            completed = subprocess.run(
                command,
                cwd=FRONTEND,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                encoding="utf-8",
                errors="replace",
                check=False,
                env={**os.environ, "NO_COLOR": "1"},
            )
            (reports / f"{name}-{width}.log").write_text(
                completed.stdout, encoding="utf-8"
            )
            report_path = target.with_suffix(".report.json")
            if completed.returncode or not report_path.exists():
                print(completed.stdout, flush=True)
                summary.append(
                    {
                        "route": name,
                        "width": width,
                        "error": f"Lighthouse exit {completed.returncode}",
                    }
                )
                continue
            result = json.loads(report_path.read_text(encoding="utf-8"))
            audits = result["audits"]
            categories = result["categories"]
            interaction = audits.get("interaction-to-next-paint", {})
            row = {
                "route": name,
                "command": command,
                "width": width,
                "path": path,
                "lighthouse_version": result["lighthouseVersion"],
                "performance": categories["performance"]["score"],
                "accessibility": categories["accessibility"]["score"],
                "best_practices": categories["best-practices"]["score"],
                "lcp_ms": audits["largest-contentful-paint"].get("numericValue"),
                "cls": audits["cumulative-layout-shift"].get("numericValue"),
                "tbt_ms": audits["total-blocking-time"].get("numericValue"),
                "inp_ms": interaction.get("numericValue"),
                "screen_emulation": result["configSettings"]["screenEmulation"],
                "throttling_method": result["configSettings"]["throttlingMethod"],
                "runtime_error": result.get("runtimeError"),
            }
            row["lab_targets_pass"] = (
                not row["runtime_error"]
                and row["performance"] is not None
                and row["performance"] >= 0.9
                and row["accessibility"] == 1
                and row["best_practices"] == 1
                and row["lcp_ms"] is not None
                and row["lcp_ms"] < 2500
                and row["cls"] is not None
                and row["cls"] < 0.05
                and row["tbt_ms"] is not None
                and row["tbt_ms"] < 200
            )
            summary.append(row)
            print(json.dumps(row, ensure_ascii=False), flush=True)
    output = {
        "measured_at": datetime.now(UTC).isoformat(),
        "build_hash": build_hash,
        "base_url": base,
        "method": "Lighthouse mobile form factor, simulated throttling; production origin; no AI interaction",
        "note": "INP requires field or explicit interaction data; missing values are not treated as a pass.",
        "results": summary,
        "all_lab_targets_pass": len(summary) == len(widths) * len(routes)
        and all(row.get("lab_targets_pass") is True for row in summary),
        "all_inp_targets_verified": len(summary) == len(widths) * len(routes)
        and all(
            row.get("inp_ms") is not None and row["inp_ms"] < 200 for row in summary
        ),
    }
    (reports / "summary.json").write_text(
        json.dumps(output, indent=2) + "\n", encoding="utf-8"
    )
    print(
        f"Lab targets pass: {output['all_lab_targets_pass']}; INP targets verified: {output['all_inp_targets_verified']}"
    )
    # Navigation cannot verify INP. The separate browser interaction runner and
    # combined performance gate must also pass; a missing INP is never a zero.
    return 0 if output["all_lab_targets_pass"] else 1


if __name__ == "__main__":
    sys.exit(main())
