import json
import runpy
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Any, cast

import pytest

ROOT = Path(__file__).resolve().parents[2]
deployment = runpy.run_path(str(ROOT / "scripts" / "configure-deployment.py"))
configure = cast(
    Callable[[str], dict[str, Any]],
    deployment["configuration"],
)


def test_public_proxy_and_spa_routes_without_secrets() -> None:
    config = configure("https://demo.onrender.com/")
    assert config["rewrites"] == [
        {"source": "/api/:path*", "destination": "https://demo.onrender.com/api/:path*"},
        {"source": "/((?!api/).*)", "destination": "/index.html"},
    ]
    assert config["outputDirectory"] == "dist"


def test_repository_root_build_includes_shared_catalogue() -> None:
    config = deployment["configuration"]("https://demo.onrender.com", repository_root=True)
    assert config["framework"] is None
    assert config["installCommand"] == "npm --prefix frontend ci"
    assert config["buildCommand"] == "npm --prefix frontend run build"
    assert config["outputDirectory"] == "frontend/dist"
    assert config["rewrites"] == configure("https://demo.onrender.com")["rewrites"]


def test_committed_frontend_and_repository_root_proxies_agree() -> None:
    root_config = json.loads((ROOT / "vercel.json").read_text(encoding="utf-8"))
    frontend_config = json.loads((ROOT / "frontend" / "vercel.json").read_text(encoding="utf-8"))
    assert root_config["rewrites"] == frontend_config["rewrites"]
    assert root_config["outputDirectory"] == "frontend/dist"
    assert frontend_config["outputDirectory"] == "dist"


def test_cli_updates_both_configurations_without_touching_secrets(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    (tmp_path / "frontend").mkdir()
    secret_file = tmp_path / ".env"
    secret_file.write_text("PRIVATE_SENTINEL", encoding="utf-8")
    main = cast(Callable[[], int], deployment["main"])
    monkeypatch.setitem(main.__globals__, "ROOT", tmp_path)
    monkeypatch.setattr(
        sys, "argv", ["configure-deployment.py", "--api-origin", "https://demo.onrender.com"]
    )
    assert main() == 0
    root_config = json.loads((tmp_path / "vercel.json").read_text(encoding="utf-8"))
    frontend_config = json.loads(
        (tmp_path / "frontend" / "vercel.json").read_text(encoding="utf-8")
    )
    assert root_config["rewrites"] == frontend_config["rewrites"]
    assert root_config["outputDirectory"] == "frontend/dist"
    assert secret_file.read_text(encoding="utf-8") == "PRIVATE_SENTINEL"
    assert "PRIVATE_SENTINEL" not in capsys.readouterr().out


@pytest.mark.parametrize("repository_root", [False, True])
@pytest.mark.parametrize(
    "origin",
    [
        "http://demo.onrender.com",
        "https://user:secret@demo.onrender.com",
        "https://demo.onrender.com/api",
        "https://demo.onrender.com?key=secret",
        "https://demo.onrender.com#secret",
        "https://demo.onrender.com:8000",
        "https://demo.onrender.com:invalid",
        "file:///secrets",
    ],
)
def test_proxy_rejects_credentials_paths_and_non_https_origins(
    origin: str, repository_root: bool
) -> None:
    with pytest.raises(ValueError):
        deployment["configuration"](origin, repository_root=repository_root)
