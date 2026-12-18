# Swiggy Food for Thought 2.0: combined idea (draft, 18 Dec 2026)

For the whole team. Private: the competition rules say not to share the prototype or materials publicly without Swiggy's approval.
Tags: **[Decided]** agreed, **[Proposed]** suggestion, **[Assumption]** a guess to test, **[Test]** needs campus evidence.
Nothing here is validated on campus yet.

---

## 1. The idea in one line
**A college week runs on a calendar and a crowd, so Swiggy should plan it with students instead of waiting for hunger.** Two things: a pool that turns small orders into one shared gate delivery, and an event planner that turns "we should meet" into a booked plan.

## 2. The insight
Students already coordinate by hand: "anyone ordering?" messages to share delivery fees, and long chat threads to find a day for a party. Both break on the same things: different timetables, curfews, riders who only reach the gate, and few good places near campus. [Test]

## 3. What we build
| Module | What it does | Payoff for Swiggy |
|---|---|---|
| **Pool** | Orders to one gate at one time ride one delivery. Pools open on their own at habitual times, anyone can start one, a short link lets friends join with their own cart. | Cheaper small orders, more frequent users, new users through links |
| **Event** | Create an event, friends tap free times via a link, top 3 slots, place or order-in, co-hosts split, small memory afterwards. | Dineout bookings, group orders, new users through links, venue packages |
| **Exam-week mode** (thin extension) | The exam timetable becomes another trigger for the pool. A night kit lands before curfew, so no late rider is needed. | Frequency in a stressful week; evidence is small studies only |

They connect: the event's "order-in" format uses a pool drop, both use short links, and both use the curfew the app learns.
Details: [POOL-MODULE.md](POOL-MODULE.md), [EVENT-MODULE.md](EVENT-MODULE.md).

## 4. Why the original mess add-on needs a reshape (short, friendly)
Lavanya's Mess Top-Up is the foundation: the hostel and curfew logic, batch drops, nudges, the MCP proxy, the survey kit, the deck and video pipeline. These are the parts that would slow its pitch down, and how we fix each:

| Resistance | Why it matters | Our fix |
|---|---|---|
| Someone must upload the mess menu every week | That is volunteer work, and nudges stop if nobody does it | Learn weak-mess days from order patterns plus a one-tap "why did you order" reason; menu photo only optional |
| Protein is a narrow need | Mostly gym-goers; the deck's figures come from fitness blogs, not campus | Reframe as "pooled mess-day delivery"; protein becomes one filter, not the headline |
| ₹40 to 70 top-up price is unproven | Real Swiggy dish prices plus fees may be much higher | Check live MCP results first; if prices do not fit, say so and aim at what does |
| Campus numbers are still blanks in the deck | Primary research is mandatory | Run the survey, gate count and interviews by 20 Dec |
| Small inconsistencies | ₹6 vs ₹9 delivery fee; "one pickup" with 6 to 8 restaurants | Pick one fee model; pool by drop point, allow up to 3 pickups in one market |
| Batching and gate drops are crowded in public repos | Several teams pitch similar ideas | Our edge is no organiser, learned signals, shareable pool link, and a fee that can only go down |
| Curfew applies mainly to some hostels | A single assumed curfew would be wrong | Ask each hostel once; learn from late deliveries |

## 5. Event creation stays tiny; everything else is a toggle
**Quick create takes three inputs:** (1) occasion (chips, title fills itself, for example "Riya's birthday"), (2) date range (default next 7 days), (3) share the link. Everything below has a default and lives under "More options". [Proposed]
Target: create and share in under 30 seconds, tested with a stopwatch. [Assumption]

| Setting | Default | Options |
|---|---|---|
| Guests need a Swiggy login to reply | Off | On |
| Reply deadline | 24 hours | 6 h, 48 h, host closes early |
| Close early when replies reach | 80% | off |
| Second "I'm in" confirmation | On | Off |
| Book only after enough people confirm | On | Off |
| Who picks the place | Hosts | Group vote |
| Who pays | Co-hosts split equally | Unequal split, everyone splits, one host |
| Per-person cap (order-in) | Off | Amount |
| Format | Auto by free window | Dine out, order in |
| Show names of repliers | Hosts only | Everyone |
| Link scope | Verified students of the campus | Friends only |
| Memory notes | On | Off |
| Notes kept for | 1 year | 30 days, forever |

Pool settings the student sees: nudges on or off, "hungry" signal on or off, hostel pattern used for suggestions (aggregate only). Pool minimum size, cutoff and fee floor are internal settings for Swiggy, not toggles.

## 6. Prototype and the 2-minute video
One continuous journey, two windows on screen.
1. 0:00 Problem: plans slip on "when"; weak-mess evenings and a gate that closes.
2. Create an event in three taps; copy the link.
3. A friend's window opens it with no login, marks free times.
4. Host sees top 3 slots ("9 of 12 can make it").
5. Place options from **real Dineout data** through Swiggy MCP; or order-in.
6. The pool card: gate, drop time, joined count, fee that only goes down.
7. Co-host split screen (simulated) and the event memory card.
8. Close: what is real (MCP search, slots) and what is simulated; what a one-campus pilot proves.

**Real (read only):** restaurant and dish search, Dineout search, details and slots. **Simulated:** other people, scheduling result, pool, money, memory. No real booking or order is placed. MCP rules: tools are live; no misleading prices or dark patterns; label demo data.

## 7. The five slides
| Slide | Content | Evidence to fill |
|---|---|---|
| 1 Campus insight | Hand-pooling and plan-slipping; survey, gate count, interviews | N, % who ask "anyone ordering?", % of plans postponed on timing, gate arrivals per evening |
| 2 Solution | Pool plus Event, one calendar and link layer | one diagram |
| 3 Journey | The 8-step demo, per role: student, host, restaurant, rider, Swiggy | screenshots |
| 4 Business impact | Orders = hostellers x adoption x orders per week; pooled cost per order; Dineout bookings; new users via links | recompute her model with our inputs |
| 5 Execution | One campus, 4 weeks; cost, risks, metrics | pilot targets from POOL-MODULE and EVENT-MODULE |

Rule: every number is labelled measured, sourced or assumed; the same figure appears everywhere.

## 8. Evidence to collect by 20 Dec
1. Survey, 50+ answers: how often you skip the mess; how often you ask "anyone ordering?"; how long you would wait for a cheaper delivery; last group outing and what delayed it; would you tap a friend's pool or event link; can you screenshot a timetable.
2. Gate count one evening: arrivals and wait times.
3. One hand-run event (form for availability) versus the usual chat method: messages and days.
4. 5 interviews, including one hostel with an early curfew.
Lavanya's survey kit (`pitch/survey`) is the starting point; add the new questions.

## 9. Plan to 22 Dec (proposed)
| Day | Do |
|---|---|
| 18 | Agree this plan; send the survey; pick the base repo |
| 19 | Gate count in the evening; build pool card, link join, event create and reply pages |
| 20 | Survey closes; interviews; hand-run event test; build slot logic and Dineout view |
| 21 | Fill numbers; fix consistency; record the video; test the unlisted link |
| 22 | Submit early; keep everything private |
Who does what depends on team size; suggestion: one person on research, one on the prototype, one on the deck and video.

## 10. Risks
- Chat polls may be good enough for many groups, so reply rate with no login must be high.
- Density: pools fill only at the gate level; small campuses may need fixed slots.
- Guarantee cost when a pool underfills.
- Learned mess signals need order history; a new campus starts without it.
- Our "bundle" can read as features that exist; we win only if the friction numbers are real.
- Two modules in five slides and two minutes: keep one journey and one idea.

## 11. Files
In this folder: POOL-MODULE.md (pool spec) and EVENT-MODULE.md (event spec). The existing prototype, deck and survey kit are in this repo (`app/`, `pitch/`, `docs/`).
