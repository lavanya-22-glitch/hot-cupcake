# Testing the prototype, step by step

Everything here is mock data on your own machine. Nothing is sent anywhere, and no real order, booking or payment is made. Use this list to check that every idea we discussed is in the app and works. Tick each line as you go. If something fails, note the section and step number and what you saw.

## 0. Start it

From the repository root (the folder that contains `serve.py`):

```powershell
python serve.py
```

Open http://localhost:5173 in Chrome or Edge. You need internet, because food photos load from Unsplash (offline you see plain colour blocks). The console may show "connection refused" lines for port 8787: that is the optional live Swiggy proxy, which is not running, and the app falls back to sample restaurants.

Controls you will use all the time:

- Phone icon in the top bar, or the Desktop / Phone switch at the bottom left: the same app inside an iPhone frame.
- Moon icon: light and dark.
- Profile, then Prototype tools: the demo clock, "Clear events and pools" and "Reset everything".

Before each full run, do Profile, Prototype tools, **Reset everything**, so old data does not confuse you.

## 1. Look and feel (do this first, it is what the video will show)

1. Home on desktop: orange hero with a big headline, white search bar, three white tiles (Plans, Gate drops, Exam week) overlapping the hero, round food categories, "Gate drops today" cards, "Top picks near campus" lane, restaurant grid.
2. Photos: every restaurant, category and tile shows a real photo. If one is a plain block, note which one.
3. Colours: orange for the brand and main buttons. Green for savings, "Open", ratings, progress bars, the fee step you are on, switches, and confirm buttons (Place order, Join the drop, I'm in, Book).
4. Switch to Phone: iPhone frame on a dark background, bottom tab bar (Home, Plans, Gate drops, Alerts, Profile), status bar showing the demo clock time.
5. Switch to dark mode in both desktop and phone. Nothing should be unreadable.
6. Make the browser window narrow (under 560 px): the frame switch disappears and you get the plain mobile layout.

## 2. Ordering like normal Swiggy

1. Home, tap a restaurant (for example Dosa Plaza Express). You see a cover photo, rating, price for two, delivery time, an offer and "Arrives before your gate closes".
2. Tap ADD on a dish, then use the stepper (minus, plus). A green "View cart" bar appears.
3. Open the cart. Under Delivery you have "Gate drop" and "Standard delivery". The bill changes with the choice, and the gate drop shows "You save vs standard".
4. Place the order with Gate drop (green button). You land on that drop's page with your order inside. Standard delivery goes to Orders instead.
5. Search for "dosa" on Home: results filter. Try the filter chips (Rating 4.0+, Pure veg and so on).

## 3. Gate drops (the pooled delivery)

1. Gate drops tab: orange header, then Lunch, Dinner and Late evening drops with student counts, fee and cutoff time. A past drop shows Closed.
2. Open the Dinner drop. The header shows students in and the fee, for example ₹18 instead of ₹35. "How the fee drops" shows ₹18, ₹9, ₹6, ₹5, with your current step in green.
3. Under Prototype controls tap **3 more students join**: the fee falls. Tap **Students drop out**: the fee you locked does not rise. That is the "fee can only go down" promise.
4. Tap **I'm hungry then**. The anonymous counter goes up and the button says Counted. Nobody is committed.
5. Join the drop: Order for this drop, pick a restaurant, add items, then the green "Join the drop" button. Check "You pay" and the line "Gate delivery (locked at ₹…)".
6. After joining, tap one reason chip ("Skipping the mess", "Craving" and so on). This is the learning signal. You see a thank-you line.
7. On a drop with few students tap **30 min to cutoff**, then **Past cutoff**. The "Not enough students joined" box appears with three choices: Guarantee (go ahead at the minimum fee), Roll to the next drop, Cancel free. Try each one on a fresh drop (Clear events and pools in Profile resets them).
8. Look at the dark "Swiggy view" panel: orders, rider trips, fees collected, trip cost, what Swiggy covers, and the cost of the "fee only goes down" promise.
9. The header says "Main gate · riders stop at the gate": riders never go to rooms.

## 4. Learning busy mess days from orders (Gate insights)

1. Profile, then Gate insights (also on the Gate drops page). You see a day by meal heat map, "Busy meals in the last 4 weeks".
2. Cells with too few orders show a dot and stay hidden. The page says nobody uploads a menu.
3. Profile, Prototype tools, tap **Next Thu 5:30 PM** (the demo clock jumps). Open **Alerts**. You get "Thursday dinner drop is filling up" with the student count and the cheaper fee, and a button "See the drop".
4. Profile, Notifications: switch "Gate drop alerts" off, tap "Clear alerts" in Prototype tools, jump the clock again. No alert should appear. Switch it back on.

## 5. Exam-week night kit

1. Profile, Next exam: set the date to tomorrow.
2. Prototype tools: tap **9:00 PM**. Alerts shows "… exam soon: night kit before curfew".
3. Tap its button. You land on the join flow for the night kit (noodles, chai, peanuts, fruit, water) in the evening drop.
4. Home, the "Exam week" tile opens the same kit.
5. Profile, My hostel and gate: set the curfew early (for example 8 PM) and look at Home with "Beats curfew" selected. Slow restaurants get a warning ("Won't arrive before your … curfew") and the cart will not let you place a standard order that cannot arrive in time.

## 6. Plan a get-together (needs two tabs)

Tab A is you (host), Tab B is a friend. Keep both open.

1. Tab A: Plans, **Start a plan**. Pick an occasion (Birthday), days (Next 7 days), Dinner. Leave the rest and tap **Create and get link**. This is about one tap and a few seconds: the friction meter on the event page records it.
2. Tab A: the event page shows the friend link with Copy link and "Open friend view". Open that link in Tab B (it ends in `?as=guest#/join/<id>`). You see the friend page: no login, no app navigation.
3. Tab B: type a name, tap the day blocks you are free (Morning, Lunch, Evening, Dinner; "Free all day" and "Hours" exist), then send. The page tells you how many taps it took.
4. Tab A: wait a couple of seconds. The friend appears under "Who is free?". Tap **Add 4 demo replies** for a bigger group.
5. Tab A: **See the best times**. You get ranked slots: "5 of 6 can make it", who cannot, and a "Best" tag. The top slot has the orange button, the others plain buttons.
6. Pick a time. Choose **Dine out**: places with photos, a budget row (₹250 / ₹400 / ₹600), "Free table booking" and prepaid student pack options. Choose one.
7. Tab B: refresh the friend page. It shows the chosen plan and a green **I'm in** button. Tap it. In Tab A the others show as "waiting" and your real friend as "in".
8. Tab A: **Simulate 3 confirmations**. The green **Book the table (simulated)** button only unlocks once enough people confirmed ("We book only after enough friends confirm").
9. Tap Book. You get a booked banner with a reference number. Under Money try **Co-hosts split**, **Everyone splits**, **I pay all**: the amounts per person change. "Pay (demo)" marks a person paid.
10. Tap **The event happened: add memories**. A text-only memory note appears (no photos).
11. Friction meter (side panel): creating took about 1 tap and a few seconds, the friend's reply about 5 taps and about 8 seconds, idea to booked a few minutes. Compare with how long the same plan takes in your group chat.

## 7. Plan with order-in and a host cap

1. On an event with a picked time, choose **Order in to the gate** instead of Dine out. (The app also suggests order-in by itself when everyone's shared free window is short.)
2. Set the cap: "You cover each friend up to ₹150 / ₹250 / ₹350 / No cap".
3. **Set up order-in** opens a gate drop tied to the event. In Tab B tap **Choose my food**, pick a restaurant and items, join. The gate fee drops as more friends order. The hosts' cap shows as "Covered by hosts" in the friend's bill.
4. The Money section says "Nothing owed yet. It grows as friends order."

## 8. Settings are switches (the open decisions)

1. New event, **More options (all have defaults)**: event name, co-hosts (tap chips), and switches or selects for friends needing a login, reply deadline, closing early, "I'm in" confirmation, book after enough confirm, format, who pays, cap, who sees names, memories and how long to keep them.
2. Profile, **Event defaults**: the same list. Changes apply to every new event.
3. Flip any switch in Profile (Notifications): it slides and is green when on.

## 9. Alerts and orders

1. Alerts tab: the drop and kit alerts from sections 4 and 5, newest first, with a button on each. Open one and check the button goes to the right page.
2. A toast slides in when an alert fires (desktop: top right, phone: inside the frame).
3. Profile, Orders: placed standard orders and gate drop orders.

## 10. Do not break it (quick sanity)

1. Reload the page in the middle of an event: it keeps its state.
2. Open two tabs as the same user and change something in one: the other updates within a couple of seconds.
3. Profile, Prototype tools: **Clear events and pools** removes events and pools but keeps your profile. **Reset everything** wipes all.
4. Test pages: http://localhost:5173/tests/index.html should say 32/32 passed, http://localhost:5173/tests/plans.html should say 20/20 passed.

## Things that are simulated (say so in the video or deck)

- Other students in drops, friend replies marked demo, payments, bookings, the QR code and short links.
- Dineout places, deals and slot availability are shaped like the Swiggy Dineout tools but are not live.
- Fee, trip cost, cutoff and minimum size are assumptions (see docs/ideation/POOL-MODULE.md).
- The order history behind Gate insights is generated.
- Real Swiggy has no group cart, scheduled order, pooled payment or sandbox, so those parts would need Swiggy to build them.

## Tips for recording the demo video later

- Use Phone view and one theme throughout. Keep browser zoom at 100 percent and the window about 900 px tall.
- Reset everything, then run sections 6, 3 and 4 in that order: plan, order in, learn.
- Use two browser windows side by side for host and friend. The demo clock buttons in Profile make the alerts fire on cue.
