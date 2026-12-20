"""Local proxy between the Thaali web app and Swiggy's MCP servers.

Swiggy's MCP servers use OAuth 2.1 (PKCE), so the browser app never holds a
token. This proxy does the login once, stores the token locally, and forwards
JSON-RPC calls from the app with the token attached.

Usage (Python 3.9+, standard library only):
    python proxy/swiggy_mcp_proxy.py login     # opens Swiggy sign-in in your browser
    python proxy/swiggy_mcp_proxy.py tools     # prints the live tool list
    python proxy/swiggy_mcp_proxy.py serve     # runs the proxy on http://localhost:8787

The app calls POST http://localhost:8787/mcp/food (or /mcp/im, /mcp/dineout).
"""
from __future__ import annotations

import base64
import hashlib
import http.server
import json
import re
import secrets
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path

MCP_BASE = "https://mcp.swiggy.com"
AUTH_BASE = f"{MCP_BASE}/auth"
SERVERS = {"food": f"{MCP_BASE}/food", "im": f"{MCP_BASE}/im", "dineout": f"{MCP_BASE}/dineout"}
REDIRECT_PORT = 8788
REDIRECT_URI = f"http://127.0.0.1:{REDIRECT_PORT}/callback"
PROXY_PORT = 8787
LOCAL_ORIGIN = re.compile(r"^http://(localhost|127\.0\.0\.1):\d{2,5}$")  # local dev servers only
TOKEN_FILE = Path(__file__).with_name(".swiggy_token.json")  # git-ignored
PROTOCOL_VERSION = "2025-06-18"


# --------------------------------------------------------------------- http utils
def _post(url: str, data: dict | bytes, headers: dict | None = None, form: bool = False, timeout: int = 30):
    body = urllib.parse.urlencode(data).encode() if form else (data if isinstance(data, bytes) else json.dumps(data).encode())
    hdrs = {"Content-Type": "application/x-www-form-urlencoded" if form else "application/json"}
    hdrs.update(headers or {})
    req = urllib.request.Request(url, data=body, headers=hdrs, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as res:
        return res.status, dict(res.headers), res.read()


# ------------------------------------------------------------------------- tokens
def load_token() -> dict | None:
    return json.loads(TOKEN_FILE.read_text()) if TOKEN_FILE.exists() else None


def save_token(tok: dict) -> None:
    tok["obtained_at"] = int(time.time())
    TOKEN_FILE.write_text(json.dumps(tok, indent=2))


def register_client() -> str:
    _, _, raw = _post(f"{AUTH_BASE}/register", {
        "client_name": "thaali-local-dev",
        "redirect_uris": [REDIRECT_URI],
        "grant_types": ["authorization_code", "refresh_token"],
        "response_types": ["code"],
        "token_endpoint_auth_method": "none",
    })
    return json.loads(raw)["client_id"]


def login() -> None:
    client_id = register_client()
    verifier = secrets.token_urlsafe(64)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    state = secrets.token_urlsafe(16)
    result: dict = {}

    class Callback(http.server.BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802
            qs = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            result.update({k: v[0] for k, v in qs.items()})
            ok = "code" in qs and qs.get("state", [""])[0] == state
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            msg = "Signed in. You can close this tab and go back to the terminal." if ok else f"Sign-in failed: {result}"
            self.wfile.write(f"<p style='font:16px system-ui'>{msg}</p>".encode())

        def log_message(self, *_):
            pass

    # Threaded, so an idle browser pre-connect can't block the real callback.
    server = http.server.ThreadingHTTPServer(("127.0.0.1", REDIRECT_PORT), Callback)
    server.daemon_threads = True
    url = f"{AUTH_BASE}/authorize?" + urllib.parse.urlencode({
        "response_type": "code", "client_id": client_id, "redirect_uri": REDIRECT_URI,
        "scope": "mcp:tools", "state": state, "code_challenge": challenge,
        "code_challenge_method": "S256", "resource": MCP_BASE,
    })
    print("Opening Swiggy sign-in in your browser. Sign in with your phone number and OTP.")
    print("If it doesn't open, paste this URL into your browser:\n", url, "\n")
    webbrowser.open(url)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    deadline = time.time() + 600
    while "code" not in result and "error" not in result and time.time() < deadline:
        time.sleep(0.3)
    server.shutdown()
    server.server_close()

    if result.get("state") != state or "code" not in result:
        sys.exit(f"Sign-in failed: {result}")

    _, _, raw = _post(f"{AUTH_BASE}/token", {
        "grant_type": "authorization_code", "code": result["code"], "redirect_uri": REDIRECT_URI,
        "client_id": client_id, "code_verifier": verifier, "resource": MCP_BASE,
    }, form=True)
    tok = json.loads(raw)
    tok["client_id"] = client_id
    save_token(tok)
    print(f"Signed in. Token saved to {TOKEN_FILE.name} (keep this file private).")


def refresh(tok: dict) -> dict:
    if not tok.get("refresh_token"):
        sys.exit("Session expired. Run: python proxy/swiggy_mcp_proxy.py login")
    _, _, raw = _post(f"{AUTH_BASE}/token", {
        "grant_type": "refresh_token", "refresh_token": tok["refresh_token"],
        "client_id": tok["client_id"], "resource": MCP_BASE,
    }, form=True)
    new = {**tok, **json.loads(raw)}
    save_token(new)
    return new


# ---------------------------------------------------------------------- MCP client
class McpSession:
    """One streamable-HTTP MCP session per Swiggy server, initialised lazily."""

    def __init__(self, server: str):
        self.url = SERVERS[server]
        self.session_id: str | None = None
        self.lock = threading.Lock()
        self._id = 0

    def _send(self, payload: dict, retry: bool = True):
        tok = load_token()
        if not tok:
            raise RuntimeError("Not signed in. Run: python proxy/swiggy_mcp_proxy.py login")
        headers = {
            "Authorization": f"Bearer {tok['access_token']}",
            "Accept": "application/json, text/event-stream",
            "MCP-Protocol-Version": PROTOCOL_VERSION,
        }
        if self.session_id:
            headers["Mcp-Session-Id"] = self.session_id
        try:
            _, res_headers, raw = _post(self.url, payload, headers)
        except urllib.error.HTTPError as err:
            if err.code == 401 and retry:
                refresh(tok)
                return self._send(payload, retry=False)
            if err.code == 404 and self.session_id and retry:  # session expired
                self.session_id = None
                self.initialize()
                return self._send(payload, retry=False)
            raise RuntimeError(f"Swiggy MCP returned {err.code}: {err.read()[:300]!r}") from err
        sid = {k.lower(): v for k, v in res_headers.items()}.get("mcp-session-id")
        if sid:
            self.session_id = sid
        return _parse_body(raw, res_headers)

    def initialize(self):
        self._id += 1
        res = self._send({"jsonrpc": "2.0", "id": self._id, "method": "initialize", "params": {
            "protocolVersion": PROTOCOL_VERSION, "capabilities": {},
            "clientInfo": {"name": "thaali-proxy", "version": "0.1.0"}}}, retry=True)
        self._send({"jsonrpc": "2.0", "method": "notifications/initialized"})
        return res

    def call(self, payload: dict):
        # Identical read-only calls are cached, and calls go out one at a time
        # with a backoff on 429, to stay well inside Swiggy's rate limits.
        key = json.dumps({k: payload.get(k) for k in ("method", "params")}, sort_keys=True)
        hit = CACHE.get(key)
        if hit and time.time() - hit[0] < CACHE_TTL_S:
            return {**hit[1], "id": payload.get("id")}
        with self.lock:
            if not self.session_id:
                self.initialize()
            for attempt in range(3):
                try:
                    res = self._send(payload)
                    break
                except RuntimeError as err:
                    if "429" not in str(err) or attempt == 2:
                        # Rate-limited: an older copy of the same search beats an error.
                        if "429" in str(err) and hit:
                            return {**hit[1], "id": payload.get("id")}
                        raise
                    time.sleep(2 * (attempt + 1))
            time.sleep(MIN_GAP_S)
        if isinstance(res, dict) and "error" not in res and not res.get("result", {}).get("isError"):
            CACHE[key] = (time.time(), res)
        return res


def _parse_body(raw: bytes, headers: dict):
    if not raw:
        return None
    ctype = {k.lower(): v for k, v in headers.items()}.get("content-type", "")
    text = raw.decode("utf-8", "replace")
    if "text/event-stream" in ctype:
        # Take the last JSON-RPC message from the SSE stream.
        messages = [line[5:].strip() for line in text.splitlines() if line.startswith("data:")]
        return json.loads(messages[-1]) if messages else None
    return json.loads(text)


CACHE: dict[str, tuple[float, dict]] = {}
CACHE_TTL_S = 600
MIN_GAP_S = 0.4

SESSIONS = {name: McpSession(name) for name in SERVERS}


# --------------------------------------------------------------------- proxy server
class ProxyHandler(http.server.BaseHTTPRequestHandler):
    def _cors(self):
        origin = self.headers.get("Origin")
        if origin and LOCAL_ORIGIN.match(origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _json(self, status: int, body):
        data = json.dumps(body).encode()
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):  # noqa: N802
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):  # noqa: N802
        if self.path == "/health":
            return self._json(200, {"ok": True, "signedIn": load_token() is not None})
        if self.path == "/ai/status":
            return self._json(200, {"available": ai_key() is not None, "model": AI_MODEL})
        self._json(404, {"error": "not found"})

    def do_POST(self):  # noqa: N802
        if self.path == "/ai/menu":
            origin = self.headers.get("Origin")
            if origin is not None and not LOCAL_ORIGIN.match(origin):
                return self._json(403, {"error": "origin not allowed"})
            body = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
            try:
                return self._json(200, {"text": ai_structure_menu(body.get("text", ""), body.get("images", []))})
            except Exception as err:
                return self._json(502, {"error": str(err)})
        parts = self.path.strip("/").split("/")
        if len(parts) != 2 or parts[0] != "mcp" or parts[1] not in SESSIONS:
            return self._json(404, {"error": "use /mcp/food, /mcp/im or /mcp/dineout"})
        origin = self.headers.get("Origin")
        if origin is not None and not LOCAL_ORIGIN.match(origin):
            return self._json(403, {"error": "origin not allowed"})
        payload = json.loads(self.rfile.read(int(self.headers.get("Content-Length", 0))) or b"{}")
        method = payload.get("method")
        # Read-only: only browsing tools pass. Carts, orders, payments, coupons
        # and address changes are blocked so a demo can never touch the account.
        tool = payload.get("params", {}).get("name", "")
        if method == "tools/call" and tool not in READ_ONLY_TOOLS:
            return self._json(403, {"jsonrpc": "2.0", "id": payload.get("id"),
                                    "error": {"code": -32001, "message": f"Tool '{tool}' is blocked by the proxy (read-only)."}})
        if method not in ("tools/call", "tools/list"):
            return self._json(403, {"jsonrpc": "2.0", "id": payload.get("id"),
                                    "error": {"code": -32001, "message": f"Method '{method}' is not forwarded."}})
        if parts[1] == "im" and tool == "search_products":
            try:
                return self._json(200, instamart_search(payload))
            except Exception as err:
                return self._json(502, {"jsonrpc": "2.0", "id": payload.get("id"), "error": {"code": -32000, "message": f"Instamart search failed: {err}"}})
        try:
            self._json(200, SESSIONS[parts[1]].call(payload))
        except Exception as err:  # surface errors to the app, which falls back to sample data
            self._json(502, {"jsonrpc": "2.0", "id": payload.get("id"), "error": {"code": -32000, "message": str(err)}})

    def log_message(self, fmt, *args):
        sys.stderr.write("[proxy] " + fmt % args + "\n")


# Browsing tools only (names from Swiggy Food's and Instamart's live tools/list, Dec 2026).
READ_ONLY_TOOLS = {"search_restaurants", "search_menu", "get_restaurant_menu", "search_products"}

# Instamart search needs a saved address id when signed in. The user allowed the
# proxy to read their saved addresses: we keep only the ids, in memory, and never
# send an address to the app. The default address is tried first; if Instamart has
# nothing there (it may not serve the campus), the next saved address that it serves is used.
_IM = {"ids": None, "chosen": None, "fallback": False}
_IM_LOCK = threading.Lock()


def _im_call(name: str, args: dict) -> dict:
    res = SESSIONS["im"].call({"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": name, "arguments": args}})
    return res or {}


def instamart_search(payload: dict) -> dict:
    args = payload.setdefault("params", {}).setdefault("arguments", {})
    for k in ("latitude", "longitude", "addressId"):
        args.pop(k, None)
    with _IM_LOCK:
        if _IM["ids"] is None:
            sc = _im_call("get_addresses", {}).get("result", {}).get("structuredContent") or {}
            ids = [a["id"] for a in sc.get("addresses", []) if a.get("id")]
            default = (sc.get("resolution") or {}).get("defaultAddressId")
            _IM["ids"] = ([default] if default in ids else []) + [i for i in ids if i != default]
        order = [_IM["chosen"]] if _IM["chosen"] else _IM["ids"]
        res = {}
        for n, aid in enumerate(order):
            if n:
                time.sleep(1.5)  # gentle: Swiggy rate-limits bursts
            res = SESSIONS["im"].call({**payload, "params": {**payload["params"], "arguments": {**args, "addressId": aid}}})
            sc = (res or {}).get("result", {}).get("structuredContent") or {}
            if sc.get("products"):
                _IM["chosen"], _IM["fallback"] = aid, n > 0 or aid != _IM["ids"][0]
                break
        sc = (res or {}).get("result", {}).get("structuredContent")
        if isinstance(sc, dict):
            sc["addressNote"] = "other-saved-address" if _IM["fallback"] else "default-address"
        return res


# ------------------------------------------------------------- AI menu reader
# Optional. Put a Google AI Studio key (works for Gemma) in proxy/.ai_key or the
# GEMINI_API_KEY environment variable. The key stays here; the browser never sees it.
AI_KEY_FILE = Path(__file__).with_name(".ai_key")  # git-ignored
AI_MODEL = __import__("os").environ.get("AI_MODEL", "gemma-4-31b-it")
# Tried in order; duplicates removed. Override the first with AI_MODEL.
AI_TIMEOUT_S = 90  # big models "think" before answering
AI_MODELS = list(dict.fromkeys([AI_MODEL, "gemma-4-31b-it", "gemma-4-26b-a4b-it", "gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-flash-lite-latest"]))
AI_PROMPT = """You read Indian hostel mess menus. Convert the menu below (text and/or page images) into EXACTLY this plain-text format, nothing else:

Monday
Breakfast: item, item
Lunch: item, item
Snacks: item, item
Dinner: item, item
Tuesday
...

Rules: one day heading per day (Monday..Sunday), meal lines only for meals present, items comma-separated in Title Case, keep dish names as written, drop prices/timings/notes, no markdown, no commentary.

Put the final menu, and only the menu, between a line saying BEGIN_MENU and a line saying END_MENU."""


def _final_menu(data: dict) -> str:
    """Keep only the answer: drop 'thought' parts, then take the last
    BEGIN_MENU..END_MENU block if the model wrote one."""
    parts = data["candidates"][0]["content"]["parts"]
    text = "".join(p.get("text", "") for p in parts if not p.get("thought"))
    blocks = re.findall(r"BEGIN_MENU\s*(.*?)\s*END_MENU", text, flags=re.S)
    if blocks:
        text = blocks[-1]
    lines = [re.sub(r"^[\s*•\-]+", "", line).strip() for line in text.replace("```", "").splitlines()]
    return "\n".join(line for line in lines if line)


def ai_key() -> str | None:
    env = __import__("os").environ.get("GEMINI_API_KEY")
    if env:
        return env.strip()
    return AI_KEY_FILE.read_text().strip() if AI_KEY_FILE.exists() else None


def ai_structure_menu(text: str, images: list[str]) -> str:
    key = ai_key()
    if not key:
        raise RuntimeError("No AI key set. Put it in proxy/.ai_key (see docs/MCP.md).")
    parts = [{"text": AI_PROMPT + ("\n\nExtracted text:\n" + text[:20000] if text else "")}]
    for img in images[:3]:  # data URLs from the browser: data:image/png;base64,...
        mime, _, b64 = img.partition(";base64,")
        parts.append({"inline_data": {"mime_type": mime.removeprefix("data:") or "image/png", "data": b64}})
    body = {"contents": [{"role": "user", "parts": parts}], "generationConfig": {"temperature": 0}}
    errors = []
    # Gemma first; if a model is busy (503/429) or missing (404), retry once,
    # then fall back to the next model on the same key.
    for model in AI_MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        for attempt in range(2):
            try:
                _, _, raw = _post(url, body, {"x-goog-api-key": key}, timeout=AI_TIMEOUT_S)
                out = _final_menu(json.loads(raw))
                if not out:
                    raise ValueError("empty")
                sys.stderr.write(f"[ai] menu read with {model}\n")
                return out
            except urllib.error.HTTPError as err:
                errors.append(f"{model}: {err.code}")
                if err.code in (429, 500, 503) and attempt == 0:
                    time.sleep(2)
                    continue
                break
            except (KeyError, IndexError, ValueError):
                errors.append(f"{model}: empty reply")
                break
            except TimeoutError:
                errors.append(f"{model}: timed out")
                break
    raise RuntimeError("AI models unavailable right now (" + ", ".join(errors) + "). Try again in a minute.")


def serve():
    if not load_token():
        print("Not signed in yet. Run: python proxy/swiggy_mcp_proxy.py login")
    print(f"Swiggy MCP proxy on http://localhost:{PROXY_PORT}/mcp/food  (read-only: {', '.join(sorted(READ_ONLY_TOOLS))})")
    http.server.ThreadingHTTPServer(("127.0.0.1", PROXY_PORT), ProxyHandler).serve_forever()


def print_tools(server: str = "food"):
    res = SESSIONS[server].call({"jsonrpc": "2.0", "id": 99, "method": "tools/list"})
    for tool in (res or {}).get("result", {}).get("tools", []):
        props = list((tool.get("inputSchema") or {}).get("properties", {}).keys())
        print(f"- {tool['name']}({', '.join(props)}): {(tool.get('description') or '').strip()[:160]}")


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "serve"
    if cmd == "login":
        login()
    elif cmd == "tools":
        print_tools(sys.argv[2] if len(sys.argv) > 2 else "food")
    elif cmd == "serve":
        serve()
    else:
        sys.exit(__doc__)
