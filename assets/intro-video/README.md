# Intro video source

Source for `assets/fridaynight-intro.mp4` and `assets/fridaynight-intro-poster.jpg`, built with Remotion using the `fn-remotion-video`, `fn-explainer-video` and `fn-animation-principles` skills. The scene plan is in [storyboard.md](storyboard.md); all scenes live in `src/index.jsx`.

The video shows fixed numbers (skills, packs, agents). Update `PACKS`, `AGENTS` and the install output in `src/index.jsx` when `kit/packs.json` or `kit/agents.json` change, then re-render.

```sh
cd assets/intro-video
npm ci
npm run studio   # preview in the browser
npm run render   # out/fridaynight-intro.mp4 (1920x1080, 30 fps)
npm run poster   # out/poster.png (1200x675)

# Compress for the repository, check the spec, then replace the published files
ffmpeg -i out/fridaynight-intro.mp4 -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart -an ../fridaynight-intro.mp4
bash ../../skills/fn-remotion-video/scripts/probe-mp4.sh ../fridaynight-intro.mp4 1920x1080 30
ffmpeg -i out/poster.png -q:v 3 ../fridaynight-intro-poster.jpg
```

Fonts (Fira Sans, Fira Code, JetBrains Mono for Vietnamese glyphs) load from Google Fonts at render time, so rendering needs a network connection. Remotion has its own license; check https://www.remotion.dev/license before commercial use. This folder is not part of the installer or the release archive.
