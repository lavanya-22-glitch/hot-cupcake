# Event module (party planner): draft spec v0.1 (18 Dec 2026)

Tags: **[Team]** your design, **[My call]** my proposal, you can overrule, **[Assumption]** a guess to test, **[Test]** needs campus evidence.
Nothing here is validated on campus. The "when is the pain" finding is one student's experience.

---

## 1. One-line idea
Create an event once. Friends tap a link to say when they can come. The app finds the best three slots, proposes places or an order-in, collects "I'm in" confirmations, books it, splits the cost between co-hosts, and keeps a small memory of the night. One flow, one shared event, nothing re-entered. [Team]

## 2. Why this, and why it is not just a bundle
- The pain is **when**: friends in different branches, different timetables, different free days, so plans slip. "Where" then settles on a few usual places because few good places are near campus. [Team, Test]
- Every piece exists separately: polls in chat groups, Dineout, group ordering, bill splitting (District Splitpay; Dineout split option reported). The bundle's value is **fewer steps and no re-entering**: one event object carries the people, the time, the place, the money and the memory from the first tap to the last.
- So the claim to prove is about **friction**, not capability: idea-to-confirmed-plan takes minutes of effort and a handful of messages, not days. [My call]

## 3. Principles
1. **Guests never need an account to answer.** The link opens a web page: name, availability, preference. Only ordering or paying needs Swiggy login. [My call]
2. **Availability is soft, confirmation is firm.** Tapping free slots commits nobody. A second "I'm in" tap, after seeing place, time and cost, does. [My call]
3. **Book only after quorum.** The Dineout tools have no cancel or modify tool, so we book after confirmations. [My call, from the docs]
4. **No volunteer work.** The host does what a host does anyway; the app does the chasing, the maths and the booking. [Team]
5. **Hosts see names; guests see counts.** [My call]
6. **Honest numbers.** Counts and costs are real; demo data is labelled. [Team]

## 4. The flow
| Step | What happens | Who |
|---|---|---|
| 1. Create | Title, occasion, date range (up to 7 days), response deadline (default 24 hours), lunch or dinner or any, who the co-hosts are | Host |
| 2. Share | Short link and QR for chat groups and hostel corridors | Host |
| 3. Collect | Each friend marks free windows, picks lunch or dinner, and sees only the running count | Guests, no login |
| 4. Shortlist | At the deadline, or earlier if enough replied, the app shows the top 3 slots: "9 of 12 can make it" | System |
| 5. Place | For the chosen slot, 3 options: a Dineout table, or an order-in (pooled drop to a campus spot) | Hosts pick |
| 6. Confirm | Guests see place, time, cost, and tap "I'm in" or "Can't" | Guests |
| 7. Book | If quorum met, the table is booked, or order-in opens | System |
| 8. Pay | Hosts split what they cover; see section 7 | Hosts |
| 9. Memory | After the event, each person can leave a one-line note | Everyone |

Early close: the host can close step 3 once enough people have replied. One reminder goes out through a "nudge the group" button that re-shares the link. [My call]

## 5. Scheduling logic [Team idea, my detail]
- Time cells: one hour each across the date range. Friends tap ranges, so it feels like windows.
- Any slot where a co-host is busy is dropped.
- Score = people who can come, plus a bonus for matching the lunch or dinner preference, plus a bonus if everyone from a hostel can be back before their curfew, minus a penalty if travel plus dining exceeds the window.
- Show the top 3 with the count and who cannot come (names to hosts only).
- Ties go to the earlier weekend or evening slot, host can override.
- Upgrade later: timetable screenshot import to fill availability automatically. Not needed for v1. [My call]

## 6. Format: dine out or order in
**Dine out.** Search nearby places by cuisine and budget. Show cost-for-two based total as a rough estimate. Slots from the 7-day availability call. Booking for 1 to 20 guests. Few good places are near campus, so the list stays short and may be limited to partner venues with student per-head packages. [Team, My call]

**Order in.** Used when the free window is short (about 60 to 90 minutes) or no good place is near. Each guest orders their own food. Hosts set an optional **per-person cap** that they cover; a guest can top up above it. Orders ride one pooled drop to a campus spot, using the pool module. [Team]

Rule of thumb: window of about 3 hours or more including travel and the walk back before curfew suggests dine out; a short window suggests order in. [My call]

## 7. Money
Modes:
1. **Co-hosts split** (default). Equal shares, with a custom override for unequal shares. A pay request goes to each co-host. [Team]
2. **Everyone splits.** Each guest pays their own share after confirming. [My call]
3. **One host pays.** [My call]

For order-in, the cap is what the hosts cover per guest; hosts approve a hold of cap times confirmed guests, charged only for what is ordered. [My call, simulated in the prototype]
For dine out, the table is booked with the main host's account; the final bill is split among co-hosts after the meal. The Dineout tools take one payer, so the multi-person split is our own layer; the real product would use Swiggy's own split option if it exists. [Assumption]
The payment rails (holds, pay requests) are simulated in the prototype.

## 8. Memories [Team, my detail]
- After the event each member can add one short line. The event card shows the date, place, headcount and the notes.
- **No photos stored** (trust and storage). Text only. [Team]
- "Local only" cannot work for notes shared across people, so notes are stored by the app, visible only to event members, deletable by the author, and auto-deleted after a year unless saved. [My call]
- Yearly reminder to the host: "Last year on this day..." is the retention hook. [My call]
- Keep this small in the pitch: one line, not a slide.

## 9. Proving the friction claim
- Baseline: plan a real outing in the usual way and count messages and days from first message to a settled plan.
- Test: plan a real outing with a hand-run version (a form for availability, we compute slots) and count the same.
- Report the difference and the reply rate. This also counts as the small experiment for validation. [My call]

## 10. Safety and privacy
- Guests give only a name and free windows; no phone numbers or subjects.
- Hosts see who replied; guests see counts.
- Links expire at the event date; hosts can delete the event.
- Notes visible only to members; reportable; no photos.
- Women-only or closed groups: link scope limited to people invited. [My call]

## 11. Edge cases
| Case | Rule |
|---|---|
| Nobody overlaps | Show best near-misses and suggest extending the date range |
| Fewer than quorum confirm | Event cancels free; nothing was booked |
| More than 20 guests | Beyond the booking limit: split across tables or go order-in; flag it |
| Co-host drops out | Remaining co-hosts re-split |
| Guest cancels after booking | No change to booking; hosts see the new count |
| Host account has no Swiggy login | Needed to book; guests still need none to reply |
| Venue shows no free slot | Next slot or next venue; never invent availability |

## 12. Swiggy MCP use and prototype scope
**Real (read only):** `search_restaurants_dineout`, `get_restaurant_details` (ratings, cost for two, deals, menu images), `get_available_slots` (up to 7 days); food `search_restaurants` and `search_menu` for the order-in path.
**Simulated:** availability replies, scheduling result, confirmations, co-host split, holds, pooled drop, memory notes. No real booking or order is placed.
**Demo:** two browser windows. Host creates an event, copies the link; a guest window answers without login; the host window shows top 3 slots, then place options from real Dineout data, then the split screen.
**Reuse from Lavanya's repo:** MCP proxy, nudges and notifier, the deck and video pipeline, the hostel and curfew data.

## 13. Business case
- New users: every guest who orders or pays through the link signs up. [Assumption]
- Dineout bookings and food orders from groups, which are larger orders.
- Student Rewards 20% off Dineout bills above ₹799 gives a group a reason to pay through Swiggy (2025 coverage, verify). [Test]
- Supply: a 3 to 5 venue per campus student package programme, which fills dead hours for restaurants. [My call]
- Retention: the yearly memory reminder.

Metrics [Assumption]: replies per invited friend at least 60%; time from event creation to confirmed plan under 36 hours; events that reach a booking or order at least 50%; guests new to Swiggy 10 to 20%; repeat host within 60 days at least 30%.

## 14. Honest weaknesses
- Chat polls are good enough for many groups; our response rate with no login must be high.
- Good places near campus are few, so choice may add little; the real gain is the time-finding.
- The bundle is easy to describe as "features that exist"; we win only if the friction numbers are real.
- Dineout has no cancel or modify tool and menus come as images, so estimates are rough.
- Other student entries include social dining ideas; we have not read them.

## 15. Open decisions
1. Confirm the five calls above: no-login guests, two-step commit, book after quorum, text-only server-stored notes, names to hosts only.
2. Default date range and deadline (7 days and 24 hours are guesses).
3. Whether the shortlist step needs a vote on the place or hosts decide. Leaning hosts decide.
4. How much of this fits the five slides and the video before 22 Dec.
