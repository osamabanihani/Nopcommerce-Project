"""Loopback-only helper for rendering Madar media.

Serves the project folder and accepts rendered frames as POST /save?path=<relative path>.
Writes are restricted to the media output folders.
"""
import base64
import http.server
import sys
from functools import partial
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).resolve().parents[2]
FRAMES = Path(sys.argv[2]).resolve() if len(sys.argv) > 2 else ROOT / "tools/studio/frames"
ALLOWED = [ROOT / "store-data/images", ROOT / "src/Presentation/Nop.Web/Themes/Madar/Content/media", FRAMES]


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript"}

    def do_POST(self):
        url = urlparse(self.path)
        name = parse_qs(url.query).get("path", [""])[0]
        base = FRAMES if name.startswith("frames/") else ROOT
        target = (base / name.removeprefix("frames/")).resolve()
        if url.path != "/save" or not any(target.is_relative_to(folder) for folder in ALLOWED):
            self.send_error(403)
            return
        body = self.rfile.read(int(self.headers.get("Content-Length", 0))).decode("ascii")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(base64.b64decode(body.split(",", 1)[1]))
        self.send_response(204)
        self.end_headers()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=str(ROOT)))
    print(f"studio on http://127.0.0.1:{port}/tools/studio/studio.html", flush=True)
    server.serve_forever()
