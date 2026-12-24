import { chromium } from 'playwright'
import express from 'express'
import { createApp } from '../server/src/app.js'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
const dir = mkdtempSync(tmpdir() + '/mpv-')
execFileSync('ffmpeg', [
  '-loglevel',
  'error',
  '-f',
  'lavfi',
  '-i',
  'testsrc2=size=480x270:rate=24',
  '-t',
  '5',
  '-c:v',
  'libx264',
  '-f',
  'hls',
  dir + '/playlist.m3u8',
])
execFileSync('ffmpeg', [
  '-loglevel',
  'error',
  '-i',
  dir + '/playlist.m3u8',
  '-frames:v',
  '1',
  dir + '/thumbnail.jpg',
])
const film = {
  id: 'film',
  title: 'Studio film',
  category: 'Art',
  description: 'Description',
  format: 'Video',
  date: '2026-01-01',
  ready: true,
  collection: 'c',
  group: 'all',
  status: 'Published',
  submitted: '2026-01-01',
}
let snapshot = {
  revision: 1,
  body: {
    viewers: [{ uid: 'reader', id: 'reader', label: 'Reader' }],
    groups: [],
    collections: [{ id: 'c', label: 'Artist', bio: 'Collection' }],
    reports: [],
    audit: [],
    requests: [
      film,
      { ...film, id: 'short', format: 'Blink', title: 'Vertical film' },
    ],
  },
}
const local = express()
local.use(express.static('dist'))
local.use((req, res, next) =>
  req.path.startsWith('/api/')
    ? next()
    : res.sendFile(resolve('dist/index.html')),
)
const jwt = (uid) =>
  [
    'header',
    Buffer.from(
      JSON.stringify({
        sub: uid,
        iat: 1700000000,
        exp: 2100000000,
        auth_time: 1700000000,
      }),
    ).toString('base64url'),
    'test',
  ].join('.')
local.use(
  createApp({
    admins: ['desk'],
    store: {
      load: async () => structuredClone(snapshot),
      save: async (row) => {
        snapshot = { ...row, revision: row.revision + 1 }
      },
    },
    verify: async (token) => ({
      sub: token === jwt('desk') ? 'desk' : 'reader',
      exp: 2100000000,
      firebase: { sign_in_provider: 'password' },
    }),
    media: async (req, res) =>
      res.sendFile(req.params.path.at(-1), { root: dir }),
  }),
)
const server = local.listen(0, '127.0.0.1')
await once(server, 'listening')
const base = 'http://127.0.0.1:' + server.address().port
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
try {
  for (const width of [1366, 820, 390]) {
    const p = await browser.newPage({ viewport: { width, height: 850 } })
    p.setDefaultTimeout(6000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.route('https://identitytoolkit.googleapis.com/**', (r) =>
      r.fulfill({
        json: r.request().url().includes('signInWithPassword')
          ? {
              idToken: jwt('desk'),
              localId: 'desk',
              refreshToken: 'test',
              expiresIn: '3600',
            }
          : {
              users: [
                {
                  localId: 'desk',
                  email: 'test@example.org',
                  emailVerified: true,
                  providerUserInfo: [{ providerId: 'password' }],
                },
              ],
            },
      }),
    )
    await p.goto(base)
    await p.fill('input[type=email]', 'test@example.org')
    await p.fill('input[type=password]', 'fixture')
    await p.click('button.primary')
    await p.waitForSelector('.lead').catch(async (e) => {
      console.log(await p.locator('body').innerText(), errors)
      throw e
    })
    await p.screenshot({ path: '/tmp/discover' + width + '.png' })
    for (const [route, selector] of Object.entries({
      '/': '.lead',
      '/?q=studio': '.card',
      '/collections': '.credit',
      '/collections/c': '.card',
      '/video/film': 'video',
      '/blinks': 'video',
      '/standards': 'h1',
      '/report?id=film': 'textarea',
      '/request': '[name=credit]',
      ...Object.fromEntries(
        [
          'queue',
          'library',
          'groups',
          'collections',
          'viewers',
          'reports',
          'history',
        ].map((t) => ['/studio/' + t, 'fieldset']),
      ),
    })) {
      await p.goto(base + route)
      await p.waitForSelector(selector, { state: 'attached' })
      await p.evaluate(() => document.fonts.ready)
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        true,
        route + width,
      )
      if (route === '/video/film' || route === '/blinks') {
        await p.waitForFunction(
          () => document.querySelector('video')?.readyState >= 2,
        )
        await p
          .locator('video')
          .first()
          .evaluate((v) => v.play())
        await p.waitForFunction(
          () => document.querySelector('video')?.currentTime > 0,
        )
      }
      if (route === '/request') {
        for (const name of [
          'name',
          'credit',
          'title',
          'category',
          'audience',
          'description',
        ])
          await p.fill('form [name=' + name + ']', name)
        for (const box of await p.locator('input[type=checkbox]').all())
          await box.check()
        await p.click('form button.primary')
        await p.getByText('Awaiting video', { exact: true }).first().waitFor()
      }
      if (route.startsWith('/report')) {
        await p.fill('textarea', 'Please review')
        await p.click('form button.primary')
        await p.getByText(/Report received/).waitFor()
      }
      if (route === '/studio/queue') {
        await p.locator('summary').first().click()
        await p
          .getByText(/Video received/)
          .first()
          .click()
        await p.getByText('Under review', { exact: true }).first().waitFor()
      }
    }
    assert.deepEqual(errors, [])
    console.log(width, 'passed')
    await p.close()
  }
} finally {
  await browser.close()
  server.close()
}
