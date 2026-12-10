# Promo assets

- `video.html`: the launch video as one deterministic page, `window.render(t)` draws second `t`.
- `render.mjs`: renders it to `docs/launch.mp4` (`node promo/render.mjs [fps] [from] [to] [out]`, needs playwright-core, Chrome and ffmpeg).
- `hero.html`: the README hero and social preview, screenshot at 1280x640 and 2x.
- `social-preview.png`: upload under Settings, Social preview.
