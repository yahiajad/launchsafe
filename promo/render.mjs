// Renders promo/launch.mp4 from video.html, frame by frame (deterministic, window.render(t)).
// Needs playwright-core, Chrome (CHROME) and ffmpeg. Run: node promo/render.mjs [fps] [from] [to] [out]
// BLEND=n averages n rendered frames into one (motion blur): fps 120 with BLEND=2 gives a 60 fps video.
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const fps = Number(process.argv[2] || 30), from = Number(process.argv[3] || 0);
const out = process.argv[5] || join(HERE, '..', 'docs', 'launch.mp4');
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome' });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
await page.goto(pathToFileURL(join(HERE, 'video.html')).href, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const to = Number(process.argv[4] || await page.evaluate(() => window.DURATION));
const frames = mkdtempSync(join(tmpdir(), 'ls-promo-'));
const n = Math.round((to - from) * fps);
for (let i = 0; i < n; i++) {
  await page.evaluate(t => window.render(t), from + i / fps);
  await page.screenshot({ path: join(frames, `${String(i).padStart(5, '0')}.png`) });
  if (i % 60 === 0) console.log(`frame ${i}/${n}`);
}
await browser.close();
const blend = Number(process.env.BLEND || 1);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(frames, '%05d.png'),
  ...(blend > 1 ? ['-vf', `tmix=frames=${blend},fps=${fps / blend}`] : []),
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out]);
rmSync(frames, { recursive: true, force: true });
console.log('wrote', out);
