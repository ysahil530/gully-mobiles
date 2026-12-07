"""Set the public backend origin in both Vercel configurations; never accepts keys."""

import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]


def configuration(origin: str, *, repository_root: bool = False) -> dict[str, object]:
    url = urlsplit(origin)
    if (
        url.scheme != "https"
        or not url.hostname
        or url.username
        or url.password
        or url.query
        or url.fragment
        or url.path not in ("", "/")
        or url.port not in (None, 443)
    ):
        raise ValueError(
            "Use a public HTTPS origin without a path, credentials, or query."
        )
    config: dict[str, object] = {
        "framework": None if repository_root else "vite",
        "buildCommand": "npm --prefix frontend run build"
        if repository_root
        else "npm run build",
        "outputDirectory": "frontend/dist" if repository_root else "dist",
        "rewrites": [
            {
                "source": "/api/:path*",
                "destination": origin.rstrip("/") + "/api/:path*",
            },
            {"source": "/((?!api/).*)", "destination": "/index.html"},
        ],
    }
    if repository_root:
        config["installCommand"] = "npm --prefix frontend ci"
    return config


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--api-origin", required=True)
    args = parser.parse_args()
    try:
        configs = {
            ROOT / "vercel.json": configuration(args.api_origin, repository_root=True),
            ROOT / "frontend" / "vercel.json": configuration(args.api_origin),
        }
    except ValueError:
        print("Invalid public API origin. Do not provide an API key.")
        return 1
    for path, config in configs.items():
        path.write_text(json.dumps(config, indent=2) + "\n", encoding="utf-8")
    print(
        "Updated vercel.json and frontend/vercel.json. No secrets were read or written."
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
