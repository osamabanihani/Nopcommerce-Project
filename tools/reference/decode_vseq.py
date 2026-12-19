"""Local helper for exporting VSEQ image sequences to WebP frames (local reference preview only).

The VSEQ files are unprotected containers: a little-endian length, a JSON header with WebCodecs decoder
settings and per-frame offsets, then plain H.264 samples. This server only hands a file to
vseq-decoder.html, which decodes it with the browser's standard WebCodecs VideoDecoder, and writes the
frames the page uploads. Nothing is decrypted or circumvented.

    python tools/reference/decode_vseq.py --source "<folder with sequence-one/frames.vseq ...>" --out <dir> --port 8765

then open http://127.0.0.1:8765/vseq-decoder.html?seq=one&variants=[...] in a browser that decodes H.264
(Chrome or Edge). build_reference_local.py drives this with Playwright.
"""
import argparse
import http.server
import json
import re
import struct
from pathlib import Path
from urllib.parse import parse_qs, urlparse

HERE = Path(__file__).resolve().parent


def header(path):
    data = Path(path).read_bytes()
    length = struct.unpack("<I", data[:4])[0]
    head = json.loads(data[4:4 + length])
    return {k: v for k, v in head.items() if k != "frames"} | {"frames": len(head["frames"])}


def serve(source, out, port):
    source, out = Path(source), Path(out)

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            url = urlparse(self.path)
            if url.path == "/vseq-decoder.html":
                body, kind = (HERE / "vseq-decoder.html").read_bytes(), "text/html; charset=utf-8"
            elif m := re.fullmatch(r"/vseq/(one|two|three)", url.path):
                body, kind = (source / f"sequence-{m[1]}" / "frames.vseq").read_bytes(), "application/octet-stream"
            else:
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def do_POST(self):
            q = parse_qs(urlparse(self.path).query)
            seq, kind, index = q["seq"][0], q["kind"][0], int(q["i"][0])
            if seq not in ("one", "two", "three") or kind not in ("d", "m"):
                self.send_error(400)
                return
            data = self.rfile.read(int(self.headers["Content-Length"]))
            target = out / seq
            target.mkdir(parents=True, exist_ok=True)
            (target / f"{kind}-{index:03d}.webp").write_bytes(data)
            self.send_response(204)
            self.end_headers()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", port), Handler)
    return server


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True)
    parser.add_argument("--out", required=True)
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--info", action="store_true", help="print the headers and exit")
    args = parser.parse_args()
    if args.info:
        for n in ("one", "two", "three"):
            print(n, header(Path(args.source) / f"sequence-{n}" / "frames.vseq"))
    else:
        print(f"serving on http://127.0.0.1:{args.port}/vseq-decoder.html", flush=True)
        serve(args.source, args.out, args.port).serve_forever()
