# Testing the prototype locally

Everything here is mock data on your own machine. Nothing is sent anywhere, and no real order or booking is made.

## Run it

From the repository root (the folder that contains `serve.py`):

```powershell
python serve.py
```

Open http://localhost:5173. On a desktop screen you get the desktop layout. The phone button in the top bar (or the Desktop / Phone switch at the bottom left) shows the same app inside an iPhone frame, and the moon button switches light and dark. Food and restaurant photos are loaded from Unsplash, so you need internet; without it you see coloured blocks instead. (The console shows a few "connection refused" lines: that is the optional Swiggy MCP proxy on port 8787, which is not running. The app falls back to sample restaurants.)

Domain tests: http://localhost:5173/tests/index.html (earlier work) and http://localhost:5173/tests/plans.html (events and pools).

## Test 1: plan an outing with friends (needs two tabs)

1. Tab A (you, the host): Plans, then New event. Leave the defaults and tap Create and get link.
2. Tab B: open the link shown (it ends in `?as=guest#/join/<id>`). This is what a friend sees: no login, no app chrome. Type a name, tap the blocks you are free, send.
3. Tab A: the friend appears under "Who is free?". Use "Add 4 demo replies" if you want a bigger group, then See the best times and pick one.
4. Choose Dine out (sample Dineout data) or Order in.
5. Tab B: tap "I'm in". Tab A: wait for enough confirmations (or use "Simulate 3 confirmations"), then book. Check the Money section, then "The event happened" for the memory note.

Watch for friction: the friction meter at the bottom of the event page shows taps and seconds for creating the event and for each friend's reply. Compare with how long the same plan takes in your group chat.

## Test 2: gate pool

1. Pools tab: pick a drop, order for it, and watch the fee. "3 more students join" lowers it; "Students drop out" does not raise your fee.
2. "Jump: past cutoff" with too few students shows the three underfill choices.
3. The dark "Swiggy view" panel shows what the guarantee costs.

## Test 3: learned mess days and exam nights

1. Mess Meter (Home banner or Pools): weak meals are learned from generated order history. After ordering from a pool, tap a reason chip and the live data is added.
2. Profile, Demo clock: "Next Thu 5:30 PM", then "+15 min" twice. A weak-dinner alert appears in Alerts.
3. Profile, Next exam: set the date to tomorrow, then jump the demo clock to 9 PM for the night-kit alert.

## Things that are simulated

- Other students in pools, friend replies marked "demo", payments, bookings, QR code, short links.
- Dineout places, deals and slot availability (shaped like the Swiggy Dineout MCP, not live).
- Pool fee, trip cost, cutoff and minimum size are assumptions (see docs/ideation/POOL-MODULE.md).

Profile, "Reset demo" clears everything. "Clear events and pools" keeps your profile.
