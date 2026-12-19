# Saath (working name) · Swiggy Food for Thought 2.0 prototype

> **Private. Do not share or publish.** The competition rules say the prototype and materials must not go public without Swiggy's approval.
>
> **Status (19 Dec 2026):** the prototype is built and being tested. The **deck and the demo video come later**, once testing is done and the survey numbers are in. The older deck and video under `pitch/` belong to the earlier Mess Top-Up concept and will be redone for the combined idea.

A prototype of what Swiggy could build next for college students. Demo campus: **IIT Patna** (hostels, blocks and the two campus gates as described by the team). All data is mock, nothing real is booked, paid or ordered, and the name and logo mark are our own working versions.

## The idea in one line

**Share one link, let the numbers do the work.** Friends tap their free times from one link (no login) and the app finds the best time and place. Students at the same gate pool their deliveries into one batch so everyone's fee falls as more join. What Swiggy learns from those orders feeds back into alerts for busy mess days and exam nights.

## What the prototype does

| Module | What it does |
|---|---|
| **Plans** (the hero) | One-tap event, share link or QR (WhatsApp ready), friends reply in about five taps, best three times ranked, host can choose their own time, **Plan it for me** in one tap and go back at any step, dine out (Dineout-shaped data) or order in, "I'm in" and quorum, split the bill, text-only memories, delete or cancel. Co-hosts join by invite link or QR. |
| **Order in for an event** | Shared batch or order now, everyone orders from their phone or the host orders for everyone, and the host decides what to cover (own, up to a limit, or everything) at any time. |
| **Batch orders** | Students at the same gate order for the same time, one rider takes the batch, the fee falls as more join (never rises for you), avatars show who is in, underfill choices, alert me when N students are in, a Swiggy-side cost view. |
| **Batch insights and alerts** | Learns busy mess days from order patterns only (no menu upload), alerts like "Thursday dinner batch is filling up", plus an exam-week night kit before the gates close. |
| **Mess Top-Up** (balanced plate) | Reads the mess menu (PDF, photo or paste) and compares each day with ICMR-NIN's "My Plate for the Day": protein, vegetables, fruit, milk & curd, nuts & seeds. It asks only about the biggest missing group ("No fruit in today's mess. Want a fruit top-up?") with small Swiggy items, fresh fruit ranked above juice. The top-up rides the gate batch before the mess opens, and yes / not-today answers teach it what each student takes. |
| **Look** | Swiggy-style design (flat orange, green for savings), desktop layout by default, optional iPhone frame, light and dark. |

IIT Patna specifics in the app: six hostels (CV Raman, Aryabhatta, Kalam, Asima, Visvesvaraya, Married), blocks A to D, Gate 1 and Gate 2, riders deliver to outside the hostel until 10 PM, then the campus gates close for exits and outsiders. Standard delivery is assumed at about ₹35 and 30 to 45 minutes.

## Why the group plan leads the pitch

1. **It is the least crowded idea.** Our competitor scan (`docs/ideation`) found almost no repos for event time-voting or exam-week help, while pooling deliveries to the gate is the most copied theme. Leading with batches would make us look like everyone else.
2. **A judge understands it in one line.** "Send one link, friends tap when they are free, it books the table" needs no explanation. Batch pricing needs a diagram.
3. **It creates the demand for everything else.** A plan brings Dineout bookings, order-in batches (the pool gets its students from events) and order patterns that the mess insights learn from. The planner is the front door, batches and learning are the engine behind it.
4. **It fits what Swiggy can ship first.** Plans plus Dineout need no new Swiggy capability. Group carts, pooled payments and scheduled orders do not exist yet, so those come in a later stage.
5. **Students feel the pain.** Group plans stall in chats for days; the friction meter in the app measures the difference in taps and seconds.

## Run it

Needs Python 3. From this folder:

```powershell
python serve.py
```

Open http://localhost:5173. Photos load from Unsplash, so internet is needed. The console may show "connection refused" lines for the optional Swiggy proxy on port 8787; the app falls back to sample restaurants.

- **Step-by-step test guide:** [app/TESTING.md](app/TESTING.md)
- **Domain tests:** http://localhost:5173/tests/index.html (43 tests, mess top-up and plate) and http://localhost:5173/tests/plans.html (26 tests, plans and batches)
- **Live Swiggy data (optional):** `python proxy/swiggy_mcp_proxy.py serve` after a one-time `login`, see [docs/MCP.md](docs/MCP.md)

## Earlier work in this repo

The **Mess Top-Up** started as a protein-only idea and is now a balanced-plate top-up (`app/src/domain/plate.js`). Its deck, business case, survey and video are in `pitch/`, and the product notes are in `docs/`. They are kept as they were until we rebuild the pitch for the combined idea.

## Project layout

```
app/
  index.html, styles/        app shell; design tokens live in tokens.css
  src/
    config.js                catalog provider switch (mock | mcp) and MCP mapping
    core/                    clock (demo-aware), store (persisted), router (hash)
    domain/                  pure business logic; no DOM, fully unit-tested
      nutrition.js           dish → protein estimate
      messMenu.js            pasted menu text → weekly structure
      proteinGap.js          meal protein target, gap, mess score
      plate.js               ICMR-NIN food groups: what a day is missing, one question per meal, learned preferences
      suggest.js             cheapest top-up that closes the gap
      delivery.js            curfew deadlines, batch slots, shared fees
      nudges.js              what to nudge today and when
      event.js, slots.js     events, best times, who covers what
      pool.js, poolSpec.js   batch orders, fee ladder, alerts at N students
      learn.js               busy mess days learned from order patterns
    data/                    IIT Patna hostels and gates, sample menu, mock restaurants, photos, Dineout-shaped places
    services/
      catalog/               mock provider, Swiggy MCP provider, fallback wrapper
      notifier.js            fires due nudges → inbox, toast, browser notification
    ui/                      DOM helper, shared components, one file per screen
      screens/               home, restaurant, cart, plans, event, join (friend page), cohost, pools (batches), profile ...
  tests/                     zero-dependency browser test runner
docs/                        architecture, MCP integration, pitch
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it fits together and the path to production, and [docs/MCP.md](docs/MCP.md) for connecting live Swiggy data.
