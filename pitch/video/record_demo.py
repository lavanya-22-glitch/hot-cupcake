"""Drives the Thaali prototype through the video script and records it.

Needs: the site on http://localhost:5173 and the Swiggy proxy running.
Run:   .venv-video\\Scripts\\python pitch\\video\\record_demo.py
Out:   pitch/video/work/raw.webm + work/timeline.json (scene start times)
"""
import json
import shutil
import subprocess
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).parent
WORK = HERE / "work"
APP = "http://localhost:5173/"
VIEW = {"width": 430, "height": 900}
MENU_PDF = WORK / "sample-week-menu.pdf"
FFPROBE = shutil.which("ffprobe") or str(Path.home() / "AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin/ffprobe.exe")
MAP_CLICK = (270, 430)  # where the "pin the hostel gate" click lands on the map

scenes = json.loads((HERE / "narration.json").read_text(encoding="utf-8"))


def wav_seconds(scene_id):
    out = subprocess.check_output([FFPROBE, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0",
                                   str(WORK / "voice" / f"{scene_id}.wav")])
    return float(out)


DUR = {s["id"]: wav_seconds(s["id"]) + 0.9 for s in scenes}


def wait_live_restaurants(page, timeout=90_000):
    page.wait_for_function(
        "document.querySelectorAll('.rcard:not(.skeleton)').length >= 3 && !!document.querySelector('.rcard-photo')",
        timeout=timeout)


SETUP_JS = """async ({ clickedLat, clickedLng }) => {
  const { store } = await import('/src/state.js');
  const { emptyWeek } = await import('/src/domain/messMenu.js');
  const clock = await import('/src/core/clock.js');
  store.reset();
  store.update((s) => {
    Object.assign(s.profile.hostel, { name: 'Kaveri Hostel', curfew: '20:00', locationLabel: 'Main gate',
      mealTimes: { breakfast: '07:30', lunch: '12:30', snacks: '17:00', dinner: '19:30' } });
    s.profile.dislikes = ['Aloo', 'Tinda', 'Lauki'];
    s.messMenu = { week: emptyWeek(), source: 'none', updatedAt: null };
  });
  clock.setTimeOfDay(17, 30);
  return store.get().profile.hostel;
}"""


def setup(browser):
    """Off-camera: reset the demo, find where the map click lands, warm the proxy cache there."""
    ctx = browser.new_context(viewport=VIEW, device_scale_factor=1)
    page = ctx.new_page()
    page.goto(APP)
    page.evaluate(SETUP_JS, {"clickedLat": 0, "clickedLng": 0})
    start = page.evaluate("async () => (await import('/src/state.js')).store.get().profile.hostel")
    # Do the same map click the recording will do, to learn the new pin and warm the cache for it.
    page.goto(APP + "#/hostel")
    page.wait_for_selector(".leaflet-container .leaflet-tile-loaded", timeout=30_000)
    page.mouse.click(*MAP_CLICK)
    page.wait_for_timeout(500)
    page.goto(APP + "#/home")
    wait_live_restaurants(page)
    page.wait_for_timeout(4000)  # top-up searches for the new pin
    # Back to the original pin for the recording, with today's top-ups warm too.
    page.evaluate("""async (h) => { const { store } = await import('/src/state.js');
      store.update((s) => { s.profile.hostel.lat = h.lat; s.profile.hostel.lng = h.lng; }); }""", start)
    page.goto(APP + "#/home")
    wait_live_restaurants(page)
    page.wait_for_timeout(4000)  # let top-up searches finish and cache
    state = ctx.storage_state()
    ctx.close()
    return state


def main():
    WORK.mkdir(exist_ok=True)
    timeline = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="chrome", headless=True)
        state = setup(browser)

        # Capture with Chrome's own screencast (no extra download); frames are
        # stitched into a video later with FFmpeg using their timestamps.
        ctx = browser.new_context(viewport=VIEW, device_scale_factor=2, storage_state=state)
        page = ctx.new_page()
        page.goto(APP + "#/home")
        wait_live_restaurants(page)
        page.wait_for_timeout(800)

        frames_dir = WORK / "frames"
        shutil.rmtree(frames_dir, ignore_errors=True)
        frames_dir.mkdir(parents=True)
        frames = []
        cdp = ctx.new_cdp_session(page)

        def on_frame(ev):
            idx = len(frames)
            path = frames_dir / f"f{idx:05d}.jpg"
            path.write_bytes(__import__("base64").b64decode(ev["data"]))
            frames.append((time.monotonic(), path.name))
            cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]})

        cdp.on("Page.screencastFrame", on_frame)
        cdp.send("Page.startScreencast", {"format": "jpeg", "quality": 92, "everyNthFrame": 1})
        t0 = time.monotonic()
        page.wait_for_timeout(300)

        def scene(scene_id):
            class _S:
                def __enter__(self):
                    self.start = time.monotonic()
                    timeline.append({"id": scene_id, "start": self.start - t0})
                    return self

                def __exit__(self, *exc):
                    left = DUR[scene_id] - (time.monotonic() - self.start)
                    if left > 0:
                        page.wait_for_timeout(left * 1000)
                    timeline[-1]["end"] = time.monotonic() - t0
            return _S()

        def tab(label):
            page.locator(".bottom-nav .tab", has_text=label).click()
            page.wait_for_timeout(700)

        def smooth(selector, x=0, y=0, ms=900):
            page.evaluate("([s, x, y]) => document.querySelector(s)?.scrollBy({ left: x, top: y, behavior: 'smooth' })",
                          [selector, x, y])
            page.wait_for_timeout(ms)

        # 1. Problem: the home screen and its banners
        with scene("s1_problem"):
            page.wait_for_timeout(2500)
            for _ in range(2):
                smooth(".banners", x=370, ms=2200)
            smooth(".banners", x=-800, ms=1500)
            page.mouse.wheel(0, 650)
            page.wait_for_timeout(2600)
            page.mouse.wheel(0, -650)
            page.wait_for_timeout(1200)

        # 2. Pin the hostel; restaurants reload live for the new spot
        with scene("s2_hostel"):
            page.locator("a.loc-row").click()
            page.wait_for_selector(".leaflet-container .leaflet-tile-loaded", timeout=30_000)
            page.wait_for_timeout(1500)
            page.mouse.click(*MAP_CLICK)
            page.wait_for_timeout(1800)
            page.mouse.wheel(0, 520)
            page.wait_for_timeout(2200)
            page.mouse.wheel(0, 400)
            page.wait_for_timeout(1500)
            page.locator(".topbar .icon-btn").first.click()
            wait_live_restaurants(page, timeout=60_000)

        # 3. Upload the mess menu PDF; protein gaps appear
        with scene("s3_menu"):
            tab("Mess Top-Up")
            page.get_by_role("button", name="Edit menu").click()
            page.wait_for_timeout(900)
            ai = page.locator(".ai-toggle input")
            if ai.is_checked():
                ai.uncheck()  # typed PDF reads instantly; AI tidy-up isn't needed here
            page.set_input_files("input[type=file]", str(MENU_PDF))
            page.wait_for_selector(".drop-status:has-text('Read with')", timeout=30_000)
            page.wait_for_timeout(1600)
            page.get_by_role("button", name="Save menu").click()
            page.wait_for_timeout(1500)
            page.mouse.wheel(0, 380)
            page.wait_for_timeout(1800)
            page.mouse.wheel(0, 500)
            page.wait_for_timeout(1500)

        # 4. 6 PM nudge → live top-up → hostel drop → order
        with scene("s4_nudge"):
            tab("Profile")
            page.get_by_role("button", name="6:00 PM").click()
            page.wait_for_selector(".toast", timeout=10_000)
            page.wait_for_timeout(3000)
            page.locator(".toast button").first.click()
            page.wait_for_selector(".pick", timeout=30_000)
            page.wait_for_timeout(2500)
            page.locator(".pick .btn").first.click()
            page.wait_for_selector(".delivery-opt.selected", timeout=10_000)
            page.wait_for_timeout(2600)
            page.mouse.wheel(0, 350)
            page.wait_for_timeout(2200)
            page.locator(".sticky-cta .btn").click()
            page.wait_for_timeout(2500)

        # 5. Curfew alert, then late restaurants flagged near curfew
        with scene("s5_curfew"):
            tab("Profile")
            page.mouse.wheel(0, -2000)
            page.get_by_role("button", name="6:20 PM").click()
            page.wait_for_selector(".toast.curfew", timeout=10_000)
            page.wait_for_timeout(3800)
            page.get_by_role("button", name="7:00 PM").click()
            page.get_by_role("button", name="+15 min").click()
            tab("Home")
            page.wait_for_timeout(900)
            page.mouse.wheel(0, 900)
            page.wait_for_timeout(2200)
            page.mouse.wheel(0, 700)
            page.wait_for_timeout(1500)

        # 6. Feasibility: live MCP data source
        with scene("s6_feasible"):
            tab("Profile")
            page.wait_for_timeout(600)
            page.locator(".section", has_text="Data source").scroll_into_view_if_needed()
            page.wait_for_timeout(1200)

        # 7. Close on the home screen
        with scene("s7_close"):
            tab("Home")
            page.mouse.wheel(0, -3000)
            page.wait_for_timeout(1500)

        page.wait_for_timeout(400)
        cdp.send("Page.stopScreencast")
        end = time.monotonic()
        ctx.close()
        browser.close()

    # FFmpeg concat list: each frame shown until the next one arrived.
    lines = ["ffconcat version 1.0"]
    for i, (ts, name) in enumerate(frames):
        nxt = frames[i + 1][0] if i + 1 < len(frames) else end
        lines += [f"file 'frames/{name}'", f"duration {max(nxt - ts, 0.001):.4f}"]
    lines.append(f"file 'frames/{frames[-1][1]}'")
    (WORK / "frames.ffconcat").write_text("\n".join(lines))
    first = frames[0][0] - t0
    for t in timeline:  # make scene times relative to the first captured frame
        t["start"] -= first
        t["end"] -= first
    (WORK / "timeline.json").write_text(json.dumps(timeline, indent=2))
    print(f"captured {len(frames)} frames over {end - frames[0][0]:.1f}s")
    print("scenes:", [(t["id"], round(t["start"], 1), round(t["end"], 1)) for t in timeline])


if __name__ == "__main__":
    main()
