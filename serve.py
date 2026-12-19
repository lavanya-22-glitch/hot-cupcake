"""Tiny dev server for the prototype. Serves ./app and tells the browser never to cache,
so edits show up on a normal reload. Usage: python serve.py [port]"""
import functools
import http.server
import os
import sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 5173


class NoCache(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


handler = functools.partial(NoCache, directory=os.path.join(os.path.dirname(os.path.abspath(__file__)), "app"))
with http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler) as server:
    print(f"Serving app on http://localhost:{PORT}")
    server.serve_forever()
