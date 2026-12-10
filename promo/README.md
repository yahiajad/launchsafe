# Promo assets

- `video.html`: the launch video as one deterministic page; `window.render(t)` draws second `t`, and a time warp locks the scenes to the music's beats.
- `render.mjs`: renders it frame by frame (`BLEND=2 node promo/render.mjs 120 0 33 out.mp4` gives 60 fps with motion blur; needs playwright-core, Chrome and ffmpeg).
- `icons.js`: icons from Phosphor (MIT) and Simple Icons (CC0). Brand marks belong to their owners.
- `hero.html`: the README hero and social preview, screenshot at 1280x640 and 2x.
- `social-preview.png`: upload under Settings, Social preview.
- `docs/launch.mp4` in this repo carries sound effects only; the music cut is kept out of the repo.
