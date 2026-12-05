#!/usr/bin/env python3
"""Locker opens counter + GitHub stars API (stdlib only)."""
from __future__ import annotations

import json
import os
import threading
import time
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

HOST = "127.0.0.1"
PORT = int(os.environ.get("LOCKER_API_PORT", "8791"))
DATA = Path(os.environ.get("LOCKER_API_DATA", str(Path(__file__).resolve().parent / "data")))
OPENS_FILE = DATA / "opens.json"
RATE_WINDOW = 0.35
GITHUB_USER = os.environ.get("LOCKER_GITHUB_USER", "z3-k3")
GITHUB_TOKEN = (
    os.environ.get("LOCKER_GITHUB_TOKEN")
    or os.environ.get("GITHUB_TOKEN")
    or ""
).strip()
STARS_CACHE_TTL = 600.0

_lock = threading.Lock()
_open_rate: dict[str, float] = {}
_stars_cache: dict = {"stars": 0, "at": 0.0, "ok": False, "private": False}


def _ensure() -> None:
    DATA.mkdir(parents=True, exist_ok=True)
    if not OPENS_FILE.exists():
        OPENS_FILE.write_text('{"count":0}\n', encoding="utf-8")


def _read_json(path: Path, default):
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        return default


def _write_json(path: Path, data) -> None:
    tmp = path.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    tmp.replace(path)


def get_opens() -> int:
    with _lock:
        data = _read_json(OPENS_FILE, {"count": 0})
        return int(data.get("count", 0))


def bump_opens(ip: str) -> int:
    now = time.time()
    last = _open_rate.get(ip, 0.0)
    with _lock:
        data = _read_json(OPENS_FILE, {"count": 0})
        count = int(data.get("count", 0))
        if now - last >= RATE_WINDOW:
            count += 1
            data["count"] = count
            _write_json(OPENS_FILE, data)
            _open_rate[ip] = now
        return count


def get_github_stars() -> dict:
    """Sum stargazers across owned repos (includes private when a token is set)."""
    now = time.time()
    with _lock:
        if _stars_cache["ok"] and now - float(_stars_cache["at"]) < STARS_CACHE_TTL:
            return {
                "stars": int(_stars_cache["stars"]),
                "user": GITHUB_USER,
                "private": bool(_stars_cache.get("private")),
                "cached": True,
            }

    total = 0
    page = 1
    ok = False
    include_private = bool(GITHUB_TOKEN)
    try:
        while page <= 10:
            headers = {
                "Accept": "application/vnd.github+json",
                "User-Agent": "zeke.locker-stars",
                "X-GitHub-Api-Version": "2022-11-28",
            }
            if GITHUB_TOKEN:
                headers["Authorization"] = f"Bearer {GITHUB_TOKEN}"
                url = (
                    "https://api.github.com/user/repos"
                    f"?per_page=100&page={page}&affiliation=owner&sort=updated"
                )
            else:
                url = (
                    f"https://api.github.com/users/{GITHUB_USER}/repos"
                    f"?per_page=100&page={page}&type=owner"
                )
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=10) as resp:
                repos = json.loads(resp.read().decode("utf-8"))
            if not isinstance(repos, list) or not repos:
                ok = True
                break
            for repo in repos:
                owner = (repo.get("owner") or {}).get("login") or ""
                if GITHUB_TOKEN and owner and owner.lower() != GITHUB_USER.lower():
                    continue
                total += int(repo.get("stargazers_count") or 0)
            ok = True
            if len(repos) < 100:
                break
            page += 1
    except (urllib.error.URLError, TimeoutError, ValueError, json.JSONDecodeError):
        with _lock:
            if _stars_cache["ok"]:
                return {
                    "stars": int(_stars_cache["stars"]),
                    "user": GITHUB_USER,
                    "private": bool(_stars_cache.get("private")),
                    "cached": True,
                    "stale": True,
                }
        return {
            "stars": 0,
            "user": GITHUB_USER,
            "private": include_private,
            "error": True,
        }

    if ok:
        with _lock:
            _stars_cache["stars"] = total
            _stars_cache["at"] = now
            _stars_cache["ok"] = True
            _stars_cache["private"] = include_private

    return {
        "stars": total,
        "user": GITHUB_USER,
        "private": include_private,
        "cached": False,
    }


class Handler(BaseHTTPRequestHandler):
    server_version = "zeke-locker-api/2"

    def log_message(self, fmt, *args):
        pass

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Cache-Control", "no-store")

    def _json(self, code: int, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self._cors()
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _ip(self) -> str:
        return (
            self.headers.get("X-Real-IP")
            or self.headers.get("X-Forwarded-For", "").split(",")[0].strip()
            or self.client_address[0]
        )

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path).path.rstrip("/") or "/"
        if path in ("/api/opens", "/opens"):
            self._json(200, {"count": get_opens()})
            return
        if path in ("/api/github-stars", "/github-stars"):
            self._json(200, get_github_stars())
            return
        if path in ("/health", "/api/health"):
            self._json(200, {"ok": True})
            return
        self._json(404, {"error": "not found"})

    def do_POST(self):
        path = urlparse(self.path).path.rstrip("/") or "/"
        length = int(self.headers.get("Content-Length", "0") or 0)
        if length:
            self.rfile.read(min(length, 8192))

        if path in ("/api/opens", "/opens", "/api/open", "/open"):
            self._json(200, {"count": bump_opens(self._ip())})
            return

        self._json(404, {"error": "not found"})


def main():
    _ensure()
    httpd = ThreadingHTTPServer((HOST, PORT), Handler)
    print(f"locker api on http://{HOST}:{PORT} data={DATA}", flush=True)
    httpd.serve_forever()


if __name__ == "__main__":
    main()
