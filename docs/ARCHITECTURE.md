# Architecture

## Layers

| Layer | Folder | Rule |
|---|---|---|
| Domain | `src/domain` | Pure functions. No DOM, no storage, no network, no `Date.now()`. Everything time-based takes "minutes since midnight". Easy to test and to move to a server. |
| Services | `src/services` | Talk to the outside world: catalog (mock or Swiggy MCP) and notifications. Swappable behind small interfaces. |
| Core | `src/core` | App plumbing: a persisted store, a demo-aware clock and a hash router. |
| UI | `src/ui` | Screens are functions `ctx → DOM`. They read state from `ctx` and change it only through `actions` in `state.js`. |

Data flow: **store / clock / route change → `render()` builds `ctx` → screen renders**. The notifier runs every 15 seconds and on every clock change. It asks `planNudges()` what is due and writes fired nudges to the store.

## Key decisions

- **No build step.** Native ES modules run in every current browser and deploy to any static host. Node isn't installed on the dev machine. Moving to Vite + TypeScript later is mechanical: the domain files become `.ts` with the same exports.
- **Nudge planning is pure, delivery is a service.** In production, `planNudges` runs in a backend job per hostel and per day, and push notifications go through Swiggy's notification service. The same function and tests carry over.
- **Plate numbers are labelled estimates.** `nutrition.js` (protein) and `plate.js` (ICMR-NIN food groups) read dish names with conservative keyword rules and mark unknown dishes as guesses. They work at food-group level on purpose: a dish name can show that fruit is missing, not how much iron there is. A production version would use a nutrition API or restaurant-declared values.
- **Batch slots come from hostel config.** Each slot's drop time is 10 minutes before the mess meal (never after curfew), and orders close 40 minutes before the drop. The trip fee is split across everyone in the slot, with a ₹5 floor.

## Path to production

1. **Backend:** a hostel/campus service (mess timings, curfews, menus), a nudge scheduler job, an orders API and push notifications.
2. **Menu ingestion:** photo OCR of the mess notice board, plus crowd-corrections from students in that hostel.
3. **Catalog:** live Swiggy MCP for restaurants and menus (see MCP.md); a protein field on top-up SKUs agreed with partner restaurants.
4. **Auth:** student verification by college email.
5. **Experimentation:** A/B test nudge timing and lead time; measure top-up conversion, slot fill rate and cost per batched delivery.
6. **Tooling:** TypeScript, Vite, Vitest (the domain tests port directly), Playwright for the demo script, CI.
