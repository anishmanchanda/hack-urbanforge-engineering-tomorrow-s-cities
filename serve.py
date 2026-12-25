"""Local demo and a downloadable copy of its public project files."""
import io
import os
import sys
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile, ZIP_DEFLATED

os.chdir(Path(__file__).parent)
patterns = (
    "index.html", "style.css", "src/*.js", "data/*.json", "data/fetch.py",
    "results/*.json", "bench/*.mjs", "test/*.js", "docs/*.md", "docs/*.jpg",
    "docs/demo.mp4", "docs/tour.m4a", "docs/tour.vtt", "README.md", "REUSED.md", "SUBMISSION.md", "LICENSE",
    "DISCLOSURES.md", "package.json", "package-lock.json", "test.sh", "run.sh", "serve.py",
)
public = {str(p) for pattern in patterns for p in Path(".").glob(pattern)
          if p.is_file() and not p.is_symlink()}


def source():
    content = io.BytesIO()
    with ZipFile(content, "w", ZIP_DEFLATED) as archive:
        for path in sorted(public):
            archive.write(path, "next-bench/" + path)
    content.seek(0)
    return content


def build_static():
    """A host can serve the extracted directory without running Python."""
    with ZipFile("next-bench-static.zip", "w", ZIP_DEFLATED) as bundle:
        for path in sorted(public):
            if path.startswith(("test/", "bench/")) or path.endswith((".py", ".sh")):
                continue
            bundle.write(path)
        bundle.writestr("next-bench.zip", source().getvalue())
    print("Built next-bench-static.zip")


class Demo(SimpleHTTPRequestHandler):
    def send_head(self):
        name = unquote(urlsplit(self.path).path).lstrip("/") or "index.html"
        if name == "next-bench.zip":
            content = source()
            self.send_response(200)
            self.send_header("Content-Type", "application/zip")
            self.send_header("Content-Length", str(content.getbuffer().nbytes))
            self.end_headers()
            content.seek(0)
            return content
        if name not in public:
            self.send_error(404)
            return None
        if name in ("docs/tour.m4a", "docs/demo.mp4"):
            # Some mobile players probe the first few bytes before playing.
            size = Path(name).stat().st_size
            start, end = 0, size - 1
            span = re.fullmatch(r"bytes=(\d+)-(\d*)", self.headers.get("Range", ""))
            if span:
                start = int(span[1])
                if span[2]:
                    end = min(end, int(span[2]))
                if start > end:
                    self.send_response(416)
                    self.send_header("Content-Range", f"bytes */{size}")
                    self.end_headers()
                    return None
            self.send_response(206 if span else 200)
            self.send_header("Content-Type", "audio/mp4" if name.endswith(".m4a") else "video/mp4")
            self.send_header("Accept-Ranges", "bytes")
            if span:
                self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
            self.send_header("Content-Length", str(end - start + 1))
            self.end_headers()
            with open(name, "rb") as media:
                media.seek(start)
                return io.BytesIO(media.read(end - start + 1))
        return super().send_head()


if __name__ == "__main__":
    if sys.argv[1:] == ["--build"]:
        build_static()
        sys.exit()
    port = int(os.environ.get("PORT") or "8000")
    with ThreadingHTTPServer(("127.0.0.1", port), Demo) as server:
        print(f"Next Bench is running at http://localhost:{port}", flush=True)
        server.serve_forever()
