// Take the 4 staged screenshots with headless Chromium (uses the cached Playwright browser).
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';

const SHOTS = [
  { name: '1-combat.jpg', query: '?shot=combat&seed=2' },
  { name: '2-map.jpg', query: '?shot=map&seed=7' },
  { name: '3-reward.jpg', query: '?shot=reward&seed=7' },
  { name: '4-victory.jpg', query: '?shot=victory&seed=22' },
];

const server = spawn('node', ['serve.ts', '--port', '8123'], { cwd: process.cwd(), stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
mkdirSync('screenshots', { recursive: true });
const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1148/chrome-linux/chrome`,
  args: ['--no-sandbox'],
});
try {
  for (const shot of SHOTS) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(`http://localhost:8123/${shot.query}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__shotReady === true, null, { timeout: 30000 });
    await page.screenshot({ path: `screenshots/${shot.name}`, type: 'jpeg', quality: 85 });
    console.log(shot.name, 'errors:', errors.length ? errors.join(' | ') : 'none');
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
console.log('done');
