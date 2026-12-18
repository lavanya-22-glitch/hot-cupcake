# Pool module: spec v1 (18 Dec 2026)

Status tags used below: **[Decided]** agreed in discussion, **[Proposed]** my suggestion, not yet agreed, **[Assumption]** a number we made up and must test, **[Test]** needs campus evidence before we claim it.
Nothing here is validated on campus yet. Every number is an assumption unless a source is named.

---

## 1. One-line idea
Students pool their food orders into one shared delivery to the campus gate. Pools open automatically at habitual meal times, anyone can start one, and any pool can be shared as a short link that a friend taps to join with their own cart and their own payment.

## 2. Problem it solves
- Small orders are expensive to deliver one by one, so students pay high delivery fees or skip ordering. [Test]
- Riders are not allowed up to the hostel rooms; they stop at the hostel area or gate, so students already collect at one point. [Decided, from the team's own campus]
- Students already pool by hand ("anyone ordering?" messages in hostel groups). [Test: check whether this is common]
- Mess food is prepaid, so outside orders cluster on days the mess is weak. [Test]

## 3. Design principles
1. **No volunteer work.** Nobody uploads menus, runs orders to rooms, or chases money. A person who starts a pool has no duties and no special rights. [Decided]
2. **No menu upload required.** The weak-mess signal is learned from order patterns. An optional menu photo may add accuracy. [Decided]
3. **Separate carts, separate payments.** Only dispatch is shared. There is no host who fronts money. [Decided]
4. **Honest numbers.** Counters, fees and times are real, never inflated. Swiggy's MCP rules forbid misrepresenting prices or delivery times and forbid dark patterns. [Decided]
5. **Privacy first.** Anonymous counts only; no names or live locations. [Proposed]
6. **Swiggy-only advantage.** The learning uses Swiggy's own order and rider data, which a start-up cannot copy. [Proposed pitch claim]

## 4. Words used
| Term | Meaning |
|---|---|
| Pool | A shared delivery: one drop point, one drop time, many separate orders |
| Drop point | The place riders actually stop (usually a campus or hostel gate) |
| Drop time (T) | When the rider reaches the drop point |
| Cutoff | Last moment to join; T minus 25 minutes [Assumption] |
| Pool fee | Delivery fee each member pays; falls as more join |
| Guarantee | Swiggy's promise that a member never pays more than the fee shown when they joined |
| Hungry signal | A non-binding tap saying "I might order at the next drop" |

## 5. Lifecycle of a pool
States: **Forming** -> **Open** -> **Locked** (cutoff passed) -> **Dispatched** -> **Delivered**. Side exits: **Expired** (no members) and **Rolled over** (merged into the next pool).

Example, all times [Assumption]:
| Time | What happens |
|---|---|
| 6:00 pm | "Gate 2, 8:15 drop" pool forms automatically |
| 6:00 to 7:50 | Students join; hungry counter and pool fee update live |
| 7:50 pm | Cutoff. Orders go to restaurants together; pool locks |
| 8:00 pm | One rider collects from restaurants in the same market |
| 8:10 pm | Members get "5 minutes away" |
| 8:15 pm | Rider at the gate; students collect; target wait under 10 minutes |

If the drop time falls after the hostel's curfew, the pool is not offered to that hostel's students.

## 6. Three ways a pool starts
1. **Automatic.** The app opens pools at habitual times learned per campus (for example 1:00, 8:15, 9:30, 10:45 pm). [Proposed]
2. **A person starts one.** They choose a gate and one of the suggested drop times, then get a short link. They get no extra duties. [Decided]
3. **Hungry signal.** Tap "I might order" and you are added to an anonymous counter for the next drop: "7 hungry, 3 ordered". It is non-binding and expires at cutoff. [Decided, from the 30-minute idea]

All three produce the same kind of pool, so the rest of the system has one path.

## 7. The shareable link [Decided]
**What it is.** A short link to one pool. It works from any chat group.

**What a person sees on tapping it**
- Inside the Swiggy app: the pool card, then restaurants. Without the app: a web page with the same card and an install step. This turns a shared link into a new-user route. [Proposed]
- The card shows: gate name, drop time, minutes to cutoff, number joined (a count only), current pool fee.
- No names, rooms or locations of other members.

**Chat preview.** The link preview shows "Gate 2 pool, closes 7:50, 6 joined, fee ₹9". The numbers are live and true.

**Who can join (guards)** [Proposed]
- Default scope: verified students of that campus. Verification comes from Student Rewards (college email) or from a delivery address inside the campus zone.
- Delivery address is locked to the pool's drop point.
- Outsiders can open the card but cannot order.
- Optional narrower scope: "friends only" with an invite list.
- Link expires at cutoff. Rate limits stop spam pools; one person can start a limited number of pools per day.

**Why this beats group ordering.** Group ordering is one cart and one payer. Here each person picks their own food from any restaurant, pays for themselves, and joins until cutoff.

## 8. Joining flows
1. **Via link:** tap -> pool card -> choose restaurant -> build own cart -> pay -> see "You're in, fee ₹9, can only go down".
2. **Via nudge:** "Thursday dinner looks weak in your hostel. The 8:15 pool is open, 5 joined." -> tap -> same as above.
3. **At normal checkout:** two choices, "Now, ₹35 delivery" or "Next drop 8:15, ₹9, 5 joined". [Decided]
4. **Leaving:** free until cutoff. After cutoff the order is already with the restaurant; no cancel, normal refund rules apply. [Proposed]

## 9. Grouping rules
| Rule | Value |
|---|---|
| Pool unit | Drop point plus drop time. Not hostel, not restaurant. [Decided] |
| Restaurants | Any, but pickups must sit in one market cluster, about 1.5 km [Assumption] |
| Pickups per trip | At most 3 [Assumption] |
| Minimum size | 4 orders [Assumption] |
| Maximum per rider | 12 orders; above that a second rider is added [Assumption] |
| Cutoff | T minus 25 minutes [Assumption] |

**Why gate, not hostel.** At 5,000 hostellers, about 3 orders per 30 minutes reach one hostel but about 30 reach the gate (assumes 6% order on an evening, 80% of those between 7 and 11 pm). Small hostels would never fill a pool.

| Hostellers | Orders in 7 to 11 pm | Per 30 min at the gate | Per 30 min at one hostel |
|---|---|---|---|
| 2,000 | 96 | 12 | about 1.5 (8 hostels) |
| 5,000 | 240 | 30 | 3 (10 hostels) |
| 10,000 | 480 | 60 | 3 (20 hostels) |

## 10. Pricing and the guarantee [Proposed]
- Trip cost to Swiggy: ₹35 per trip [Assumption].
- Pool fee = trip cost divided by members, never below ₹5 [Assumption]: 2 members ₹17.5, 4 members ₹8.75, 6 members ₹5.8, 7 or more ₹5.
- **Rule: the fee a member sees when joining can only go down.** If someone leaves and the fee would rise, Swiggy absorbs the difference.
- **If the pool is under the minimum at cutoff**, the member picks one: (a) get it anyway at the minimum-size fee, Swiggy covers the gap, limited per student per week; (b) cancel free; (c) move to the next pool.
- Example cost of (a): a pool of 2 at a ₹8.75 promise costs Swiggy 35 minus 17.5 = ₹17.5. Count this in the pilot budget.
- Delivery fee is the only price we change. Restaurant prices stay as listed.

## 11. What the app learns, and how
**Weak-mess days** [Proposed, Test]
- Input: per hostel cluster, order counts by weekday and meal time, over the last 4 weeks. Mess menus repeat weekly, so a spike every Thursday dinner is a weak Thursday.
- One-tap reason after each order: "mess was bad / craving / late / other". This separates real weak days from exams, paydays and events.
- Guard against circularity: only count orders that were not triggered by our nudges; keep a small group with no nudges as a baseline.
- Cold start for a new campus: use the first two weeks of orders and the reason taps; until then, pools run only at habitual times, not "weak mess" nudges.
- Show a hostel's pattern only when at least 10 orders back it, so nobody can be identified.
- Optional: a menu photo adds a known menu, but nothing breaks without it.

**Curfew** [Decided]
- Ask once: "When does your hostel gate close?" at the first order after 9 pm, or after a late or failed gate delivery. Take the middle answer per hostel.

**Drop point** [Proposed]
- Rider "delivered" coordinates cluster at the real stopping place, so Swiggy learns the gate without anyone telling it.

**Habitual windows** [Proposed]
- Learned from when orders to the same gate cluster; the app suggests 3 to 4 drop times per evening.

**Mess Meter (optional feature)** [Proposed, risk]
- A daily view such as "Thursday dinner: 78% of orders from your hostel last 4 Thursdays". Drives daily app opens. Wording must describe order patterns, not judge the mess, to avoid conflict with wardens and mess contractors.

## 12. Personalisation
- Dishes and cuisines the student orders when the mess is weak.
- Preferred drop times and how long they usually wait.
- Their budget band, so suggestions fit.
- Their hostel's curfew and gate.
- Nudges only on days the student's own pattern is weak, not every day.

## 13. Who benefits
| Who | Gain |
|---|---|
| Student | Lower fee, arrival before curfew, friends in the same drop |
| Restaurant | Orders arrive together at a known time, prepared in one go |
| Rider | One trip, several orders, less waiting at the gate |
| Swiggy | Cheaper small orders, more frequent users, forward demand per gate, new users through links |

## 14. Safety, privacy and integrity
- Anonymous counts; no names, rooms or live locations. Hostel-level zones only. [Proposed]
- Women's hostels: counts only, opt-in, and the "friends only" scope available. [Proposed]
- Learned hostel patterns are aggregates with a minimum of 10 orders. [Proposed]
- No fake counters. In the demo, simulated members are labelled as demo data. [Decided]
- No pressure patterns: no countdown tricks beyond the true cutoff, no streak penalties.
- Fraud: pools are tied to verified students and a drop point; limits per person per day.

## 15. Edge cases
| Case | Rule |
|---|---|
| Joins after cutoff | Rolled into the next pool |
| Restaurant closes or rejects | Member is refunded or switched, pool continues |
| Rider shortage | Pool moves 15 minutes; members notified; cancel free |
| Gate closed or student absent | Normal Swiggy policy |
| Very large order (a party) | Not allowed in a pool; goes the normal way |
| Pool of one | Offer the next pool or solo order |
| Link forwarded off campus | Outsiders can view only |
| Several gates | One pool per gate; show the nearest to the student's hostel |
| Hostel curfew before drop time | Pool not offered to that hostel |

## 16. Measures of success [Assumption]
- Pools reaching the minimum size: at least 80%.
- Orders per drop: at least 5.
- Link taps that become orders: at least 15%.
- Share of link joiners new to Swiggy: tracked, target 10 to 20%.
- Gate wait under 10 minutes.
- Guarantee cost per pooled order: under ₹3.
- Students who join a second pool within 14 days: at least 40%.

## 17. Prototype scope
**Real, through Swiggy MCP (read only, as in Lavanya's proxy):** `search_restaurants`, `search_menu`, `get_restaurant_menu` (needs a saved address id, so the earlier workaround stays).
**Simulated:** other members, pool state, link join, fee changes, cutoff, dispatch, cart, payment. No real order is placed.
**Link demo:** two browser windows. Window A starts a pool and copies the link. Window B opens it, sees the card, joins, and the count and fee update in A.
**Reuse from the teammate's repo** (per its README): the hostel and curfew data, batch drop and shared-fee logic, nudge and notifier code, the MCP proxy, the deck and video pipeline. **Change:** nudges trigger from learned weak days and open pools, not from protein gaps; add pool card, link page and join flow.

## 18. How this differs from what exists
- Swiggy group ordering: one cart and one payer, no dispatch pooling.
- Public student repos found (gate drops, scheduled hostel batches, group drops with falling prices, meal passes): mostly organiser-led or menu-led. Ours: no organiser, no menu upload, learned signals, a shareable pool, and a never-rises fee rule.
- Honest weakness: the core "batch to a gate" idea is close to several public prototypes, so our evidence and the learned-signal and link design have to carry the difference.

## 19. What to test before 22 Dec
1. Survey: how often do you skip the mess; how often do you ask "anyone ordering?"; how long would you wait for a cheaper delivery (15, 30, 45 minutes); would you tap a shared pool link from a friend.
2. Count gate arrivals per evening and the time between them (this gives real density and wait numbers).
3. Screenshot, with names removed and permission, of a real "anyone ordering?" message.
4. Ask 5 students what they do today to save delivery fees.

## 20. Open decisions
1. Pool minimum and cutoff values (4 and 25 minutes are guesses).
2. Whether the pool starter gets any reward. Leaning no, to avoid gaming.
3. Whether to show the Mess Meter publicly or only use it internally.
4. Whether links are campus-wide or friends-only by default (leaning campus-wide with verification).
5. How the pitch frames the pool: a core product or the engine behind the party and exam-week modules.
