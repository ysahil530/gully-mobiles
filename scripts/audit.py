"""Sequential production audits, with a preview subprocess that is always stopped."""

import argparse
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parents[1]
REPORTS = ROOT / "docs" / "reports"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--phase", choices=("2", "6", "7"), default="6")
    parser.add_argument("--baseline", action="store_true")
    args = parser.parse_args()
    phase = args.phase + ("-baseline" if args.baseline else "")
    node = shutil.which("node")
    if not node or not (ROOT / "frontend" / "dist" / "index.html").exists():
        print("Install frontend dependencies and build the production app first.")
        return 1
    REPORTS.mkdir(parents=True, exist_ok=True)
    commands = [
        [
            sys.executable,
            "scripts/lighthouse.py",
            "--report-directory",
            f"lighthouse-phase-{phase}",
        ],
        [node, "scripts/measure-browser.mjs", f"--phase={phase}"],
    ]
    if args.baseline:
        commands[0].extend(["--width", "360"])
    else:
        commands.append(
            [sys.executable, "scripts/performance.py", "--phase", args.phase]
        )
    # Direct Node subprocess, no shell or user-visible helper window.
    with (REPORTS / f"preview-phase-{phase}.txt").open(
        "w", encoding="utf-8"
    ) as server_log:
        server = subprocess.Popen(
            [
                node,
                "node_modules/vite/bin/vite.js",
                "preview",
                "--host",
                "127.0.0.1",
                "--port",
                "4173",
                "--strictPort",
            ],
            cwd=ROOT / "frontend",
            stdout=server_log,
            stderr=subprocess.STDOUT,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
        )
        failed = False
        try:
            for _ in range(60):
                if server.poll() is not None:
                    raise RuntimeError(
                        "Preview could not start; port 4173 may already be in use."
                    )
                try:
                    with urlopen("http://127.0.0.1:4173", timeout=1) as response:
                        if response.status == 200:
                            break
                except (URLError, OSError):
                    time.sleep(0.5)
            else:
                raise RuntimeError("Preview did not become ready.")
            for index, command in enumerate(commands):
                completed = subprocess.run(
                    command,
                    cwd=ROOT,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.STDOUT,
                    encoding="utf-8",
                    errors="replace",
                    check=False,
                )
                (REPORTS / f"audit-phase-{phase}-{index + 1}.txt").write_text(
                    completed.stdout, encoding="utf-8"
                )
                print(completed.stdout, flush=True)
                failed |= completed.returncode != 0
        except RuntimeError as error:
            print(str(error))
            failed = True
        finally:
            server.terminate()
            try:
                server.wait(timeout=10)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait()
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
