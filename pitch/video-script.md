# Prototype video: 2-minute script

**Goal:** show the four things judges score: **problem-solution fit, core user journey, Swiggy MCP usage, feasibility**. One continuous screen recording plus voice-over. Aim for 2:00–2:15.

---

## Before you hit record (10 minutes)

1. **Start both servers** (two terminals, in the project folder):
   ```powershell
   python proxy/swiggy_mcp_proxy.py serve
   ```
   ```powershell
   python -m http.server 5173 --directory app
   ```
2. Open **http://localhost:5173** in Chrome and wait about 20 seconds so live restaurants load and get cached. Click around once so every screen is warm.
3. **Profile → Reset demo**, then set things up so the story works on the day you record:
   - **Profile → Hostel → Edit:** name "Kaveri Hostel", pin near your campus gate, curfew **8:00 PM**, dinner **7:30 PM**.
   - **Profile → Mess dishes I avoid:** add **Aloo** (this makes tonight's dinner count as "weak", so the curfew alert fires).
4. Have your **real mess menu** ready as a PDF or photo (or use `app/tests/sample-menu.pdf`). Make sure **today's dinner** is light on protein (aloo, mix veg, dal, roti), or edit that one line in the text box after upload.
5. **Recording:** Windows Game Bar (**Win + Alt + R**) or OBS. Use a phone-sized browser window (about 420 × 860) or Chrome DevTools device mode, at 100% zoom. Turn on Do Not Disturb.
6. Do one silent run-through first. Every step below has been tested in the app.

---

## The script

| Time | On screen | Say (voice-over) |
|---|---|---|
| **0:00–0:15**<br>Problem | Home screen. Slowly swipe the three banners. | "Hostel students already pay for dinner twice: once for the mess, and again to fix it, because a mess plate is short on protein. And in many hostels an 8 PM curfew shuts out delivery right when the mess disappoints. This is Mess Top-Up." |
| **0:15–0:32**<br>Set up hostel | Tap the hostel name → **My hostel**. Drag the pin onto the campus gate. Show curfew 8:00 PM and mess timings. Tap back: Home reloads restaurants. | "Ananya pins her hostel gate on the map and sets her curfew and mess timings. Everything near her now comes live from **Swiggy's MCP**, using the restaurants and delivery times for this exact spot." |
| **0:32–0:55**<br>Menu → protein gap | **Mess Top-Up → Edit menu**. Drop the menu PDF. Status shows it being read. Tap **Read menu → Save**. Show the week grid and today's meals with their red and amber gaps. | "Once a week she drops in the mess menu from the WhatsApp group: a PDF or even a photo. OCR and Gemma turn it into meals, and each meal gets a protein estimate against her target. Tonight's dinner is short." |
| **0:55–1:22**<br>Nudge → top-up | **Profile → Demo clock → 6:00 PM**. The nudge drops in at the top. Tap **Add top-up**. Show the live dishes (eggs, paneer, tikka) with protein badges. Tap **Add**. Cart: **Hostel drop** selected, ₹6 vs ₹35. **Place order** → tracker. | "Ninety minutes before dinner she gets one nudge: dinner's light, here's the cheapest fix. These are **real dishes from Swiggy's menu search**, near her hostel. Every top-up for the hostel rides one shared trip that lands before the mess opens, so delivery drops from 35 rupees to 6. Small baskets become worth delivering." |
| **1:22–1:45**<br>Curfew | **Demo clock → 6:20 PM**. The curfew alert appears. Tap it → Home with **Beats curfew** on. Scroll: late restaurants are greyed with "Won't arrive before 8:00 PM curfew". | "On weak-mess nights she also gets a curfew alert: order by 7:15 to beat the 8 PM gate. Restaurants that can't make it are flagged before checkout, not after the food is stuck at the gate." |
| **1:45–2:00**<br>Feasibility | **Profile → Data source: "Swiggy MCP (live)"**. Optional: two seconds of the proxy terminal showing the MCP calls. | "It's built on what Swiggy already has: live restaurant and menu search through MCP, existing riders and ETAs. We only re-time and re-batch them. Cart and payment are simulated; nothing here needs new infrastructure." |
| **2:00–2:10**<br>Close | Back to Home, top-up banner visible. | "We don't replace the mess. We fix it, and Swiggy becomes part of every student's daily meal. One campus, four weeks is all we need to prove it." |

---

## Tips

- **Keep the cursor slow** and pause half a second after each tap so judges can read the screen.
- If live restaurants are slow, wait on Home before recording. The proxy caches results for 10 minutes.
- If AI reading is slow, record the menu upload as its own clip and trim the wait, or have the text already pasted.
- **Don't show** the terminal while the login or key files are open, or any screen with your phone number.
- **Upload unlisted** (YouTube "Unlisted" or Google Drive "Anyone with the link"). The competition rules ban posting it publicly without Swiggy's approval.
- Check the final link in a private or incognito window before submitting.

## Judging checklist

- [ ] **Problem-solution fit:** the 0:00 problem matches slide 1, and the features match slide 2.
- [ ] **Core user journey:** hostel setup → menu → nudge → top-up → drop → curfew, shown start to finish.
- [ ] **Swiggy MCP usage:** said out loud twice (live restaurants, live dish search), and "Swiggy MCP (live)" shown on screen.
- [ ] **Feasibility:** "built on existing Swiggy stack; cart simulated" said clearly.
