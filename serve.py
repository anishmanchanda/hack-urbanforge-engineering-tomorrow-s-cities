"""Local demo and a downloadable copy of its public project files."""
import io
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile, ZIP_DEFLATED

os.chdir(Path(__file__).parent)
patterns = (
    "index.html", "style.css", "src/*.js", "data/*.json", "data/fetch.py",
    "results/*.json", "bench/*.mjs", "test/*.js", "docs/*.md", "docs/*.jpg",
    "docs/demo.mp4", "README.md", "REUSED.md", "SUBMISSION.md", "LICENSE",
    "DISCLOSURES.md", "package.json", "package-lock.json", "test.sh", "run.sh", "serve.py",
)
public = {str(p) for pattern in patterns for p in Path(".").glob(pattern)
          if p.is_file() and not p.is_symlink()}


class Demo(SimpleHTTPRequestHandler):
    def send_head(self):
        name = unquote(urlsplit(self.path).path).lstrip("/") or "index.html"
        if name == "next-bench.zip":
            content = io.BytesIO()
            with ZipFile(content, "w", ZIP_DEFLATED) as archive:
                for path in sorted(public):
                    archive.write(path, "next-bench/" + path)
            self.send_response(200)
            self.send_header("Content-Type", "application/zip")
            self.send_header("Content-Length", str(content.tell()))
            self.end_headers()
            content.seek(0)
            return content
        if name not in public:
            self.send_error(404)
            return None
        return super().send_head()


if __name__ == "__main__":
    port = int(os.environ.get("PORT") or "8000")
    with ThreadingHTTPServer(("127.0.0.1", port), Demo) as server:
        print(f"Next Bench is running at http://localhost:{port}", flush=True)
        server.serve_forever()
