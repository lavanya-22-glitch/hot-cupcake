# Live Swiggy data (Swiggy Food MCP)

The app reads live restaurants and dishes from `https://mcp.swiggy.com/food` through a small local proxy. The proxy handles Swiggy's OAuth sign-in, so the web app never sees your token.

## Run it

Use two terminals, both started in the project folder.

```powershell
python proxy/swiggy_mcp_proxy.py login    # first time only: sign in with your phone + OTP in the browser
python proxy/swiggy_mcp_proxy.py serve    # keep running while you use the app
```

```powershell
python -m http.server 5173 --directory app
```

Then open http://localhost:5173. **Profile → Data source** shows `Swiggy MCP (live)`. If it shows sample data instead, the proxy isn't running or your sign-in has expired; run `login` again.

## What's live

| App feature | Swiggy MCP tool |
|---|---|
| Restaurants near campus (home, search) | `search_restaurants(latitude, longitude, query)` |
| A restaurant's dishes | `search_menu(..., restaurantIdOfAddedItem)`, a few searches scoped to that restaurant |
| Protein Top-Up suggestions | `search_menu(latitude, longitude, query)` for boiled egg, egg bhurji, paneer bhurji, paneer tikka, chicken tikka and sprouts |

- **Campus location:** set your college gate's latitude and longitude in `app/src/config.js` → `mcp.location`.
- **Protein numbers:** live dishes don't carry nutrition data. Their protein comes from `domain/dishProtein.js` (per-portion estimates from the dish name, shown with a `~`).

## Safety rules in the proxy

- **Read-only.** Only `search_restaurants`, `search_menu` and `get_restaurant_menu` are forwarded. Carts, orders, payments, coupons and address changes are blocked, so the demo can't touch your Swiggy account. The app's cart and checkout are simulated.
- **No saved addresses.** Everything uses map coordinates; `get_addresses` isn't called.
- **Gentle on Swiggy's servers.** Identical calls are cached for 10 minutes, calls go out one at a time, and `429 Too Many Requests` is retried with backoff.
- **Local only.** Requests are accepted only from `localhost` pages. Your sign-in is saved in `proxy/.swiggy_token.json`, which is excluded from git; never share or commit it.

## Not wired (by design)

`get_restaurant_menu` needs a saved-address id, so full menus are approximated with scoped searches instead. Real cart and order placement (`update_food_cart`, `place_food_order`) are left out: a demo shouldn't place real orders.

## Optional: AI menu reader (Gemma)

The mess-menu upload reads typed PDFs directly and runs OCR on scans and photos in the browser; neither needs a key. To let Gemma tidy messy tables into the menu format:

1. Get a free key from Google AI Studio (it works for Gemma models).
2. Save it in `proxy/.ai_key`, a single line with just the key. This file is git-ignored; never commit or share it. Alternatively, set the `GEMINI_API_KEY` environment variable before starting the proxy.
3. Restart `python proxy/swiggy_mcp_proxy.py serve`. The upload screen then shows "Tidy messy tables with AI (Gemma)".

The key is only read by the proxy; the browser app never sees it. Models are tried in order: Gemma 4 31B, Gemma 4 26B, Gemini 3.5 Flash-Lite, Gemini 3.8 Flash, Gemini Flash-Lite (latest). A busy model is retried once, then the next one is used. To put another model first, set the `AI_MODEL` environment variable.
