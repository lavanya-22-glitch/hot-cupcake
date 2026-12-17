# Swiggy Top-Up: the mess is the base, Swiggy adds the protein

**Problem.** Hostel students eat at the mess because they've already paid for it. But a typical mess plate has under 15g of protein. Students patch the gap themselves: eggs boiled in a kettle, whey tubs split between roommates, an omelette from the canteen. One student guide puts that spend at ₹700–900 a week on top of mess fees. None of it goes through Swiggy.

**Insight.** Almost every other team treats Swiggy as a *replacement* for the mess, with meal passes, mess-skip modes and group orders. Students don't want to replace a meal they've already paid for. They want to fix what's missing from it.

**Solution.** Top-Up, a small add-on that arrives with the mess meal:
1. The student picks their hostel. Today's mess menu is loaded (crowdsourced or uploaded).
2. The app estimates the protein gap: "Tonight is aloo-matar, about 9g. You're about 20g short."
3. It suggests protein portions for ₹40–70 from nearby kitchens through Swiggy MCP: 4 boiled eggs, 100g paneer bhurji, a chicken tikka portion. Each is labelled with grams of protein.
4. All Top-Up orders for a hostel go out in one batched delivery, timed to the mess lunch and dinner windows, so small orders are still worth delivering.
5. Optional **Protein Pass**: a weekly subscription that tops up automatically based on the mess menu.

**Why Swiggy.**
- **Frequency:** it turns weekend-only users into daily users.
- **Economics:** small orders work because they're batched per hostel and per time slot.
- **Revenue:** subscriptions give predictable income.
- **Restaurants:** they sell standard portions prepped in quiet hours.
- **Instamart:** students also buy shelf-stable staples like roasted chana, peanut butter and curd.

**Demo.** Pick a hostel → load the mess menu → see the protein gap → live dishes from Swiggy MCP → add to the batched slot → subscribe to the Protein Pass.

**Validation (by the 22nd).**
- A survey of hostel students and gym-goers: "Do you add protein to mess meals? How? How much a week?"
- Photograph and estimate 5 mess plates.
- Count how many eggs and omelettes the canteen sells per evening.

**Risks and how we handle them.**
- **Small orders:** batching per hostel and time slot.
- **Rough nutrition numbers:** clearly labelled as estimates.
- **Other "nutrition" entries exist:** ours is the only one built on top of the mess meal, not instead of it (see below).

**Competition check (18 Dec).** I read through roughly 100 public repos for this competition on GitHub. None does a protein add-on to the mess meal.
- **Closest:** Savor (Avaneesh-Chopdekar/savor-swiggy) plans whole meals from Swiggy against budget and protein goals. NutriCircle (Niranjan-js/Swiggy-students-prototype) mixes nutrition AI with group ordering.
- **Replacing the mess, not adding to it:** Meal Pass (shash1110) and Mess Mode + Gate Drops (adityamengar).
- **Limit:** private repos can't be seen, so this only covers teams that made their work public.

**Pitch line: we don't replace the mess. We fix it.**
