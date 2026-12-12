// Live smoke test: click through the real game like a player would.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';

const server = spawn('node', ['serve.ts', '--port', '8124'], { cwd: process.cwd(), stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 1200));
const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium-1148/chrome-linux/chrome`,
  args: ['--no-sandbox'],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('http://localhost:8124/?seed=7', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  // Title -> click BEGIN THE CLIMB
  await page.mouse.click(640, 571);
  await page.waitForTimeout(400);
  // Map -> click first available room (bottom-left, green ring ~ 400,620)
  await page.mouse.click(430, 625);
  await page.waitForTimeout(400);
  const state1 = await page.evaluate(() => document.getElementById('status').textContent);
  console.log('after entering room, status:', state1);
  // Combat: click a card in hand (first card ~ 350,600), then click an enemy (~640,260)
  await page.mouse.click(364, 600);
  await page.waitForTimeout(200);
  await page.mouse.click(640, 260);
  await page.waitForTimeout(300);
  // End turn via keyboard E
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(400);
  // Open deck overlay with D, close with D
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(300);
  await page.screenshot({ path: '/tmp/smoke-deck.jpg', type: 'jpeg', quality: 80 });
  await page.keyboard.press('KeyD');
  await page.waitForTimeout(200);
  await page.screenshot({ path: '/tmp/smoke-combat.jpg', type: 'jpeg', quality: 80 });
  console.log('console errors:', errors.length ? errors.join(' | ') : 'none');
} finally {
  await browser.close();
  server.kill();
}
