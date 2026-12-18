# Thaali · Mess Top-Up

A food-delivery app prototype for **Swiggy Food for Thought 2.0** that adds three features for hostel students:

1. **Mess menu → what the plate is missing.** Students drop their mess menu as a PDF or photo (read with PDF text extraction, OCR, or optional Gemma AI) or paste it. The app compares each day with ICMR-NIN's "My Plate for the Day" (protein, vegetables, fruit, milk & curd, nuts & seeds) and asks about the biggest missing group only: "No fruit in today's mess. Want a fruit top-up?" Answers teach it what each student actually takes.
2. **Timed top-up nudges with hostel batch drops.** About 90 minutes before a light meal, the student gets a nudge such as "Dinner is light on protein. Add paneer bhurji (+18g) for ₹70?" The same nudge works for fruit, veg, curd or nuts; fresh fruit ranks above pressed juice, as ICMR-NIN advises. Every top-up for a hostel arrives in one shared delivery just before the mess opens, so each student pays only part of one delivery trip.
3. **Curfew-aware ordering.** The app knows each hostel's closing time. If tonight's mess looks weak, it sends "order by 7:15 to beat your 8:00 PM curfew" an hour before the last safe order time, and marks restaurants that can't deliver in time.

The look and name are our own. This is a feature concept to pitch to Swiggy, not a copy of Swiggy's app.

## Run it

Needs Python 3 (already on this PC). From this folder:

```powershell
python -m http.server 5173 --directory app
```

Then open http://localhost:5173. Set your hostel's map pin, curfew and mess timings in **Profile → Hostel → Edit**. The domain tests are at http://localhost:5173/tests/index.html (43 tests).

**Live Swiggy data:** in a second terminal run `python proxy/swiggy_mcp_proxy.py serve` (run `... login` first, once). Restaurants, dishes and top-ups then come from Swiggy Food MCP, read-only. Without the proxy, the app quietly uses sample data. See [docs/MCP.md](docs/MCP.md).

## Demo script (about 2 minutes)

1. **Home:** Kaveri Hostel (women's hostel, 8 PM curfew). You'll see the curfew banner and today's meal card with what it's missing.
2. **Mess Top-Up tab:** today's meals, the plate for today, the week grid showing each meal's missing group, and the scheduled nudges. **Edit menu → Use sample** shows the menu parser.
3. **Profile → Demo clock → 6:00 PM:** the dinner top-up nudge drops in like a push notification.
4. **Add top-up** opens the dinner breakdown and suggestions. Tap **Add** to go to the cart, where **Hostel drop** is preselected at ₹9 instead of ₹35. Place the order and watch the order tracker.
5. **Profile:** add "Aloo" to *Mess dishes I avoid*, then set the clock to **6:20 PM**. The curfew alert fires ("Dinner looks weak tonight… order by 7:15 PM").
6. **Home → Only in time** filters out restaurants that can't beat the curfew.

**Reset demo** in Profile clears everything.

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
    data/                    demo hostels, sample menu, mock restaurant catalog
    services/
      catalog/               mock provider, Swiggy MCP provider, fallback wrapper
      notifier.js            fires due nudges → inbox, toast, browser notification
    ui/                      DOM helper, shared components, one file per screen
  tests/                     zero-dependency browser test runner
docs/                        architecture, MCP integration, pitch
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for how it fits together and the path to production, and [docs/MCP.md](docs/MCP.md) for connecting live Swiggy data.
