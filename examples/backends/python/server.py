"""Run from examples/backends. Only four fixed, read-only routes are exposed."""
import json
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

NOTICE = Path("notice.json").read_bytes()
STATIC = {"/": ("text/html", Path("public/index.html").read_bytes()),
          "/web.js": ("text/javascript", Path("public/web.js").read_bytes()),
          "/notification": ("application/json", NOTICE)}


class Reports(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path not in (*STATIC, "/events"):
            self.send_error(404)
            return
        content_type, body = STATIC.get(self.path, ("text/event-stream", None))
        self.send_response(200)
        self.send_header("Content-Type", content_type + "; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if body:
            self.wfile.write(body)
            return
        for seq, percent in enumerate((10, 60, 100), 1):
            doc = json.loads(NOTICE)
            done = percent == 100
            if not done:
                doc["type"] = "info"
                doc["content"][0]["text"] = "Preparing report"
                doc["content"][2]["value"] = percent
                del doc["expanded"]
            frame = dict(id=doc["id"], seq=seq, state="ready" if done else "working",
                         notification=doc, done=done, sentAt=int(time.time() * 1000))
            try:
                self.wfile.write(f"data: {json.dumps(frame)}\n\n".encode())
                self.wfile.flush()
            except ConnectionError:
                return
            if not done:
                time.sleep(0.6)


if __name__ == "__main__":
    ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1])), Reports).serve_forever()
