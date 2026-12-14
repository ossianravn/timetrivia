"""PROTOTYPE server for the three play-screen directions.

    python prototypes/serve.py

Serves prototypes/visual-directions on port 4833 with caching off, on every network
interface, and prints the address to open on a phone on the same Wi-Fi.
"""
import http.server
import socket
import sys
from functools import partial
from pathlib import Path

PORT = 4833
ROOT = Path(__file__).resolve().parent / "visual-directions"


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("192.0.2.1", 9))  # no packet is sent; this only picks the outgoing interface
        return s.getsockname()[0]
    except OSError:
        return None
    finally:
        s.close()


if __name__ == "__main__":
    Handler.extensions_map[".js"] = "text/javascript"
    Handler.extensions_map[".woff2"] = "font/woff2"
    server = http.server.ThreadingHTTPServer(("0.0.0.0", PORT), partial(Handler, directory=str(ROOT)))
    print(f"This computer:  http://localhost:{PORT}/")
    ip = lan_ip()
    if ip:
        print(f"Phone, same Wi-Fi:  http://{ip}:{PORT}/")
    sys.stdout.flush()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
