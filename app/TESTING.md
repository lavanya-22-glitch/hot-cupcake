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

1. Home on desktop: orange hero with an "IIT Patna" chip, a big headline, white search bar, three white tiles (Plans, Batch orders, Exam week) overlapping the hero, round food categories, "Batch orders today" cards, "Top picks near campus" lane, restaurant grid.
2. Photos: every restaurant, category and tile shows a real photo. If one is a plain block, note which one.
3. Colours: orange for the brand and main buttons. Green for savings, "Open", ratings, progress bars, the fee step you are on, switches, and confirm buttons (Place order, Join the drop, I'm in, Book).
4. Switch to Phone: iPhone frame on a dark background, bottom tab bar (Home, Plans, Batches, Alerts, Profile), status bar showing the demo clock time.
5. Switch to dark mode in both desktop and phone. Nothing should be unreadable.
6. Make the browser window narrow (under 560 px): the frame switch disappears and you get the plain mobile layout.

## 2. Ordering like normal Swiggy

0. The top bar shows your campus: "IIT Patna" with the hostel under it (CV Raman Hostel, Block B is just the default; in Profile, My hostel and gate you can pick any of the six IIT Patna hostels, the block, and Gate 1 or Gate 2).
1. Home, tap a restaurant (for example Dosa Plaza Express). You see a cover photo, rating, price for two, delivery time, an offer and "Arrives before your gate closes".
2. Tap ADD on a dish, then use the stepper (minus, plus). A green "View cart" bar appears.
3. Open the cart. Under Delivery you have "Batch order" and "Standard delivery". The bill changes with the choice, and the batch shows "You save vs standard".
4. Place the order with the batch option (green button). You land on that batch's page with your order inside. Standard delivery goes to Orders instead.
5. Search for "dosa" on Home: results filter. Try the filter chips (Rating 4.0+, Pure veg and so on).

## 3. Batch orders (the pooled delivery)

1. Home shows "Batch orders today". The **Batches** tab shows "Open now" and "Earlier today". Each batch card has the time, how many students are in (small avatars plus the number), the delivery fee, "1 more student brings it to ₹9" and a progress bar. On days your hostel usually orders more you also see an orange "Mess day" line.
2. Open the Dinner batch. The orange header shows the students in with avatars, the fee, and a white pill "N more students and everyone pays ₹X". "How the fee drops" lists ₹18, ₹9, ₹6, ₹5 with your current step in green.
3. Under Prototype controls tap **3 more students join**: the fee falls. Tap **Students drop out**: a fee you already locked does not rise. That is the "fee can only go down" promise.
4. Tap **I'm hungry then**. The anonymous counter goes up and the button says Counted. Nobody is committed.
5. Join: **Order for this batch**, pick a restaurant, add items, green **Join the batch**. Check "You pay" and "Gate delivery (locked at ₹…)".
6. After joining, tap one reason chip ("Skipping the mess", "Craving" and so on). This is the learning signal.
7. On a batch with few students tap **30 min to cutoff**, then **Past cutoff**. "Not enough students in this batch" appears with three choices: Guarantee, Roll to the next batch, Cancel free. Try each on a fresh batch (Profile, Clear events and pools resets).
8. The dark "Swiggy view" panel: orders, rider trips, fees collected, trip cost, what Swiggy covers, cost of the promise.
9. The header says "Main gate · riders stop at the gate": riders never go to rooms.
10. **Start a batch for another time** opens a batch at a later half hour.
11. **Alert at N students:** on an open batch find "Alert me about this batch" and pick a number above the current count (for example 5 students). The card says "We will alert you when 5 or more students are in". Tap **3 more students join** (twice if needed): a toast "N students are in the 7:20 PM batch" slides in and the same message lands in Alerts. The Batches list shows "Alert at 5 students" on that batch. **Turn off the alert** removes it.

## 4. Learning busy mess days from orders (Batch insights) and the mess idea

1. Profile, then **Batch insights** (also at the bottom of the Batches page). A day by meal heat map shows "Busy meals in the last 4 weeks". Cells with too few orders stay hidden. Nobody uploads a menu.
2. Profile, Prototype tools, tap **Next Thu 5:30 PM**. Open **Alerts**: "Thursday dinner batch is filling up", with the student count, the cheaper fee and "See the batch". This is how the mess idea reaches a student: the app learns the weak mess days from orders and offers a cheaper shared delivery.
3. Batches tab, on a busy day, the matching batch card shows the "Mess day" line.
4. Your teammate's original idea, **Mess Top-Up** (protein add-ons for light mess meals), is still in the app: Profile, Mess Top-Up, and as a card at the bottom of the Batches page. Its settings (protein target, menu upload) are under Profile, "Mess Top-Up settings".
5. Profile, Notifications: switch "Batch order alerts" off, tap "Clear alerts" in Prototype tools, jump the clock again. No alert should appear. Switch it back on.

## 5. Exam-week night kit

1. Profile, Next exam: set the date to tomorrow.
2. Prototype tools: tap **9:00 PM**. Alerts shows "… exam soon: night kit before curfew".
3. Tap its button. You land on the join flow for the night kit (noodles, chai, peanuts, fruit, water) in the evening batch.
4. Home, the "Exam week" tile opens the same kit.
5. Profile, My hostel and gate: set the curfew early (for example 8 PM) and look at Home with "Beats curfew" selected. Slow restaurants get a warning and the cart will not let you place a standard order that cannot arrive in time.

## 6. Plan a get-together (host, friend and co-host, needs three tabs)

Tab A is you (host), Tab B a friend, Tab C a co-host. Keep them open. For Tab B and C open the links with `?as=guest` as shown (each tab is a different person).

1. Tab A: Plans, **Start a plan**. Birthday, Next 7 days, Dinner, then **Create and get link**. One tap. Co-hosts are not picked here: there is only a note that you invite them afterwards.
2. Tab A, event page: the progress bar on top shows Replies, Time, Place, Confirm, Booked. The friend link has Copy link, **WhatsApp**, and a real QR code (scan it with your phone camera to check it reads as the link).
3. **Co-host by link.** In the Co-hosts box tap **Invite a co-host**. You get a link, a QR, WhatsApp and Copy. Tap **Open invite as the co-host** (Tab C). It asks for a name and shows **Accept and co-host**. Accept. Tab A now lists the co-host next to you under "Hosts" and in the Co-hosts box. The co-host page shows where the plan stands, their share of the bill and the friend link to forward. Use the small x next to a co-host to remove them. The limit is 3. (**Add Riya (demo)** adds a co-host without a second tab.)
4. Tab B: open the friend link, type a name, tap the blocks you are free, send. The page says how many taps it took.
5. Tab A: **Add 4 demo replies** for a bigger group.
6. **One tap:** **Plan it for me**. It picks the best time, the right format and a table that fits (or an order-in batch) and jumps to Confirm. Nothing is booked yet. **Go back:** tap any finished step in the progress bar (Replies, Time, Place), or use "Change the time" / "Change the place" on the Confirm page. Going back clears the confirmations, because the plan changed. Compare with the long way below.
7. **The long way, with your own time:** tap **See the best times** or **Set the time myself**. "Suggested times" are ranked with a Best tag. Below them is **Choose your own time**: pick a day, a start hour and 2, 3 or 4 hours. It shows how many look free and who may not make it. **Use this time** asks everyone who replied, even those who were busy then.
8. Dine out: places with photos, budget row, free table booking and prepaid student packs. Choose one.
9. Tab B: refresh the friend page, tap the green **I'm in**. In Tab A the others show "waiting".
10. Tab A: **Simulate 3 confirmations**, then the green **Book the table (simulated)** unlocks.
11. Booked: reference number, Money with **Co-hosts split**, **Everyone splits**, **I pay all**. With a co-host the co-host split is between you two. "Pay (demo)" marks a person paid. Then **The event happened: add memories**.
12. Count the taps and pages from idea to booked and compare with the first version: replies, then one tap to plan, then confirmations, then book.

## 7. Order in: cover, timing and who orders (all changeable later)

1. On an event with a picked time choose **Order in to the gate**.
2. **When should it arrive?** Shared batch at the event time (cheaper, orders close early) or **Order right now** (normal delivery, ₹35 each, no waiting).
3. **Who places the orders?** Everyone from their phone, or **I order for everyone**.
4. **Who pays for friends' orders?** Everyone pays their own, **I cover up to a limit** (₹150 / 250 / 350 / 500 or type any amount), or **I cover everything** (friends can order anything). Change it at any moment, even after friends ordered: the Money section and the friend's bill update.
5. **Continue**, then the confirm step, then **Start ordering**. The booked page now has **Order my food**, **See the batch**, and a folded "Change how ordering works" to switch timing or who orders after the fact.
6. If you chose "I order for everyone", the booked page has **Build the group order**. Pick a restaurant and items, **Place the group order**. The hosts owe the whole amount, split among co-hosts. Friends see "The hosts are ordering for everyone" (and can still add their own order).
7. Tab B as a friend: **Choose my food** (or **Order my food** for order-now). The note shows what the hosts cover for you ("The hosts pay for your items. You pay only the delivery").

## 8. Delete an event, and "why are there two events?"

1. On any event page, bottom right box "Manage": **Delete this event**, tap again to confirm ("Tap again to delete for good"). The event and its batch disappear for everyone, and you land on Plans. A friend opening the old link sees it is gone.
2. If you see two events in Plans, they come from earlier test runs: events are saved in your browser until you delete them or press Reset everything. The Create button now ignores a second tap, so one tap makes exactly one event.

## 8b. Settings are switches (the open decisions)

1. New event, **More options (all have defaults)**: event name, and switches or selects for friends needing a login, reply deadline, closing early, "I'm in" confirmation, book after enough confirm, format, who pays, who sees names, memories and how long to keep them. The order-in cover is no longer here: you set it on the event, any time.
2. Profile, **Event defaults**: the same list.
3. Flip any switch in Profile (Notifications): it slides and is green when on.

## 9. Alerts and orders

1. Alerts tab: the batch and kit alerts from sections 4 and 5, newest first, with a button on each. Open one and check the button goes to the right page.
2. A toast slides in when an alert fires (desktop: top right, phone: inside the frame).
3. Profile, Orders: placed standard orders and batch orders.

## 10. Do not break it (quick sanity)

1. Reload the page in the middle of an event: it keeps its state.
2. Open two tabs as the same user and change something in one: the other updates within a couple of seconds.
3. Profile, Prototype tools: **Clear events and pools** removes events and pools but keeps your profile. **Reset everything** wipes all.
4. Test pages: http://localhost:5173/tests/index.html should say 32/32 passed, http://localhost:5173/tests/plans.html should say 26/26 passed.

## Things that are simulated (say so in the video or deck)

- Other students in batches, friend replies marked demo, payments, bookings, the QR code and short links.
- Dineout places, deals and slot availability are shaped like the Swiggy Dineout tools but are not live.
- Fee, trip cost, cutoff and minimum size are assumptions (see docs/ideation/POOL-MODULE.md).
- The order history behind Batch insights is generated. Which hostel and block you are in is a demo default, and the mess timings are placeholders.
- Real Swiggy has no group cart, scheduled order, pooled payment or sandbox, so those parts would need Swiggy to build them.

## Tips for recording the demo video later

- Use Phone view and one theme throughout. Keep browser zoom at 100 percent and the window about 900 px tall.
- Reset everything, then run sections 6, 7, 3 and 4 in that order: plan, order in, batch, learn.
- Use two browser windows side by side for host and friend. The demo clock buttons in Profile make the alerts fire on cue.
