// Records the 20-second clip of "It recovered, but we did not" for posts, from the real built page.
//
//   npm run build
//   npx vite preview --port 4173 --strictPort &
//   npm i --no-save playwright && npx playwright install chromium   (once; Playwright is not a dependency)
//   node scripts/record-clip.mjs            # both themes, into docs/media/
//   node scripts/record-clip.mjs dark       # one theme
//
// Needs ffmpeg on the PATH. Nothing here is faked: the clip is the drill page as a visitor sees it,
// with two real attempts. The first one fails and says why, the second one fixes it.

import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const SITE = process.env.SITE ?? 'http://localhost:4173'
const OUT = resolve('docs/media')
const LENGTH_S = 20
const themes = process.argv.slice(2).length > 0 ? process.argv.slice(2) : ['dark', 'light']

const wait = ms => new Promise(r => setTimeout(r, ms))

// Moves a slider one step at a time, the way a hand would, so the numbers on it can be read as they change
async function slide(page, knobId, to, stepMs = 60) {
  const input = page.locator(`#knob-${knobId}`)
  await input.scrollIntoViewIfNeeded()
  const { from, step } = await input.evaluate(el => ({ from: Number(el.value), step: Number(el.step) || 1 }))
  const dir = to > from ? 1 : -1
  for (let v = from + dir * step; dir > 0 ? v <= to : v >= to; v += dir * step) {
    await input.evaluate((el, value) => {
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set
      set.call(el, String(value))
      el.dispatchEvent(new Event('input', { bubbles: true }))
    }, v)
    await wait(stepMs)
  }
}

// Scrolls the drill panel so that a heading is at its top, slowly enough to follow
async function scrollPanelTo(page, text) {
  await page.evaluate(async heading => {
    const panel = document.querySelector('section[aria-label="The drill"] > div')
    const target = [...panel.querySelectorAll('h2')].find(h => h.textContent.startsWith(heading))
    const to = target.offsetTop - panel.offsetTop - 16
    const from = panel.scrollTop
    for (let i = 1; i <= 30; i++) {
      panel.scrollTop = from + ((to - from) * (1 - Math.cos((Math.PI * i) / 30))) / 2
      await new Promise(r => setTimeout(r, 25))
    }
  }, text)
}

async function testFix(page, expect) {
  await page.getByRole('button', { name: 'Test this fix' }).click()
  await page.getByRole('heading', { name: expect }).waitFor({ timeout: 60_000 })
}

async function record(theme) {
  const dir = mkdtempSync(join(tmpdir(), 'clip-'))
  const browser = await chromium.launch()
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    colorScheme: theme,
    recordVideo: { dir, size: { width: 1280, height: 720 } },
  })
  const started = Date.now()
  const page = await context.newPage()
  await page.route('**/_vercel/**', route => route.abort())  // a recording is not a visit
  await page.goto(`${SITE}/?drill=still-down`)
  await page.getByRole('heading', { name: 'It recovered, but we did not' }).waitFor()
  await wait(1500)  // the first second of the live system draws its lines
  const from = (Date.now() - started) / 1000

  await wait(3500)                                   // the incident: everything red, 1000 calls waiting
  await scrollPanelTo(page, 'What you can change')
  await slide(page, 'backoff', 1000, 40)             // a longer backoff, the first thing most people try
  await wait(300)
  await testFix(page, 'Not fixed yet')
  await wait(4500)                                   // the reason it is not enough
  await scrollPanelTo(page, 'What you can change')
  await slide(page, 'backoff', 50, 25)
  await slide(page, 'budget', 10, 60)                // a retry budget of 10%
  await wait(300)
  await testFix(page, 'Fixed')
  await wait(LENGTH_S * 1000)                        // more than enough; the end is cut below

  await context.close()
  await browser.close()
  const webm = join(dir, readdirSync(dir).find(f => f.endsWith('.webm')))
  mkdirSync(OUT, { recursive: true })
  const mp4 = join(OUT, `still-down-${theme}.mp4`)
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', webm, '-t', String(LENGTH_S),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', mp4,
  ])
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', '0', '-i', mp4, '-frames:v', '1', join(OUT, `still-down-${theme}.jpg`)])
  rmSync(dir, { recursive: true, force: true })
  console.log(`${mp4} (cut from ${from.toFixed(1)}s)`)
}

for (const theme of themes) await record(theme)
