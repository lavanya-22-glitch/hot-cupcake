"""Builds the final 1080p video: phone recording + captions + voice-over.

Run after record_demo.py and make_voice.ps1:
    .venv-video\\Scripts\\python pitch\\video\\compose.py
Outputs: pitch/video/mess-topup-demo.mp4 (voice) and mess-topup-demo-silent.mp4
"""
import json
import shutil
import subprocess
from pathlib import Path

HERE = Path(__file__).parent
WORK = HERE / "work"
BIN = Path.home() / "AppData/Local/Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin"
FFMPEG = shutil.which("ffmpeg") or str(BIN / "ffmpeg.exe")

scenes = {s["id"]: s for s in json.loads((HERE / "narration.json").read_text(encoding="utf-8"))}
timeline = json.loads((WORK / "timeline.json").read_text())
timeline[0]["start"] = max(0.0, timeline[0]["start"])
TOTAL = timeline[-1]["end"] + 0.5
LABELS = ["The problem", "Pin your hostel", "Mess menu → protein gap", "Nudge → top-up → hostel drop",
          "Curfew-aware ordering", "Built on Swiggy MCP", "We fix the mess"]


def ts(sec):
    h, rem = divmod(max(sec, 0), 3600)
    m, s = divmod(rem, 60)
    return f"{int(h)}:{int(m):02d}:{s:05.2f}"


def ass_escape(text):
    return text.replace("\\", "\\\\").replace("{", "(").replace("}", ")")


def build_ass():
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1920
PlayResY: 1080
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Brand,Segoe UI,30,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,2,0,1,0,0,7,900,120,110,1
Style: Title,Segoe UI,72,&H000C59E8,&H000C59E8,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,7,900,120,165,1
Style: Step,Segoe UI,34,&H00A8A2A8,&H00A8A2A8,&H00000000,&H00000000,1,0,0,0,100,100,1,0,1,0,0,7,900,120,330,1
Style: Caption,Segoe UI,50,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,1,0,0,0,100,100,0,0,1,0,0,7,900,120,400,1
Style: Foot,Segoe UI,26,&H00A8A2A8,&H00A8A2A8,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,1,900,120,90,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [
        f"Dialogue: 0,{ts(0)},{ts(TOTAL)},Brand,,0,0,0,,FOOD FOR THOUGHT 2.0 · PROTOTYPE",
        f"Dialogue: 0,{ts(0)},{ts(TOTAL)},Title,,0,0,0,,Mess Top-Up",
        f"Dialogue: 0,{ts(0)},{ts(TOTAL)},Foot,,0,0,0,,Live restaurant & dish data via Swiggy Food MCP · cart and payment simulated",
    ]
    for i, t in enumerate(timeline):
        end = timeline[i + 1]["start"] if i + 1 < len(timeline) else TOTAL
        lines.append(f"Dialogue: 0,{ts(t['start'])},{ts(end)},Step,,0,0,0,,{i + 1} / {len(timeline)}  ·  {LABELS[i].upper()}")
        lines.append(f"Dialogue: 0,{ts(t['start'])},{ts(end)},Caption,,0,0,0,,{ass_escape(scenes[t['id']]['caption'])}")
    (WORK / "captions.ass").write_text(head + "\n".join(lines) + "\n", encoding="utf-8")


def run(args):
    subprocess.run([FFMPEG, "-v", "error", "-y", *args], check=True, cwd=WORK)


def main():
    build_ass()
    # Phone recording, trimmed to the scenes, placed on a dark 1080p canvas, captions burned in.
    video_filter = (
        f"[0:v]fps=30,trim=0:{TOTAL:.2f},setpts=PTS-STARTPTS,scale=-2:1000,format=yuv420p[ph];"
        f"color=c=0x1c1917:s=1920x1080:r=30:d={TOTAL:.2f}[bg];"
        "[bg][ph]overlay=x=300:y=40:shortest=1,ass=captions.ass[v]"
    )
    run(["-f", "concat", "-safe", "0", "-i", "frames.ffconcat", "-filter_complex", video_filter,
         "-map", "[v]", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-movflags", "+faststart",
         "silent.mp4"])

    # Voice-over: each scene's clip starts 0.4s into its scene.
    inputs, mix = [], []
    for i, t in enumerate(timeline):
        inputs += ["-i", f"voice/{t['id']}.wav"]
        delay = int((t["start"] + 0.4) * 1000)
        mix.append(f"[{i + 1}:a]adelay={delay}|{delay},aformat=channel_layouts=stereo[a{i}]")
    audio_filter = ";".join(mix) + ";" + "".join(f"[a{i}]" for i in range(len(timeline))) + \
        f"amix=inputs={len(timeline)}:normalize=0,apad,atrim=0:{TOTAL:.2f}[a]"
    run(["-i", "silent.mp4", *inputs, "-filter_complex", audio_filter, "-map", "0:v", "-map", "[a]",
         "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", "voiced.mp4"])

    shutil.copy(WORK / "voiced.mp4", HERE / "mess-topup-demo.mp4")
    shutil.copy(WORK / "silent.mp4", HERE / "mess-topup-demo-silent.mp4")
    shutil.copy(WORK / "captions.ass", HERE / "captions.ass")
    print(f"done: {TOTAL:.1f}s")


if __name__ == "__main__":
    main()
