# scripts

Helpers for the render-and-verify loop. Run them with `bash` (installs do not keep the executable bit), using the absolute path of this skill directory when working from a project.

| Script | What it does |
|---|---|
| `contact-sheet.sh <out.png> <frame.png>...` | Tiles frames side by side (start, mid, end) into one image for review. Frames must share the same height. |
| `probe-mp4.sh <file.mp4> [WxH] [fps]` | Prints resolution, codec, fps and duration of the encoded file; with `WxH`/`fps` it exits non-zero on a mismatch and warns when the codec is not h264. |

Both need `ffmpeg` and `ffprobe` on PATH and a Bash shell (macOS, Linux, or WSL/Git Bash on Windows).

## Manim

```bash
manim -s -ql scene.py MyScene                        # last frame → media/images/scene/MyScene.png
manim -ql scene.py MyScene                           # draft encode
bash scripts/probe-mp4.sh media/videos/scene/480p15/MyScene.mp4 854x480 15
```
