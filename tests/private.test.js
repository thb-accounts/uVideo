import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp, app } from '../server/src/app.js'
import { change } from '../server/src/editorial.js'
import { once } from 'node:events'
const admin = { uid: 'desk', admin: true },
  viewer = { uid: 'member', admin: false }
const empty = () => ({
  viewers: [{ uid: 'member' }, { uid: 'other' }],
  requests: [],
  reports: [],
  audit: [],
  collections: [{ id: 'credit', label: 'Credit' }],
  groups: [{ id: 'one', members: ['member'] }],
})
const submission = {
  action: 'submit',
  name: 'Private name',
  credit: 'Credit',
  title: 'Film',
  description: 'Movie',
  format: 'Video',
  category: 'Art',
  audience: 'one',
  standards: true,
  consent: true,
  rights: true,
}
const checks = {
  content: true,
  language: true,
  copyright: true,
  privacy: true,
  consent: true,
  music: true,
  record: 'vault reference',
}
const publish = {
  action: 'move',
  status: 'Published',
  collection: 'credit',
  group: 'one',
  confirmed: 'on',
}
test('manual review and approval before publication', async () => {
  const db = empty()
  await assert.rejects(change(db, viewer, { ...submission, rights: false }))
  await change(db, viewer, {
    ...submission,
    status: 'Published',
    ready: true,
    asset: 'injected',
  })
  const item = db.requests[0],
    id = item.id
  assert.equal(item.status, 'Awaiting video')
  assert.equal(item.asset, undefined)
  const move = (status, args = {}) =>
    change(db, admin, { id, action: 'move', status, ...args })
  await assert.rejects(move('Published', publish))
  await move('Under review')
  await assert.rejects(move('Approved', { ...checks, music: false }))
  await move('Approved', checks)
  await assert.rejects(move('Published', publish))
  item.asset = 'asset'
  item.ready = true
  assert.equal(item.status, 'Approved')
  await assert.rejects(change(db, viewer, { id, ...publish }))
  await assert.rejects(move('Published', { ...publish, group: 'missing' }))
  await move('Published', publish)
  assert.equal(item.status, 'Published')
  await move('Approved')
  await move('Archived')
  assert.equal(item.status, 'Archived')
})
async function client(t, serverApp) {
  const server = serverApp.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  return (url, uid, body) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/' + url, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        'X-MPlace': '1',
        ...(uid ? { Authorization: 'Bearer ' + uid } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
}
test('production authentication fails closed for anonymous or invalid tokens', async (t) => {
  const call = await client(t, app)
  for (const path of [
    'catalog',
    'studio',
    'media/film/playlist.m3u8',
    'videos',
    'profiles',
    'comments',
    'likes',
    'ads',
    'bunny/webhook',
    'upload',
  ]) {
    for (const uid of ['', 'invalid'])
      assert.equal((await call(path, uid)).status, 401)
  }
})
test('HTTP boundaries across collections, reports, media, admin and legacy routes', async (t) => {
  const db = empty()
  db.requests.push({
    ...submission,
    id: 'film',
    owner: 'member',
    status: 'Published',
    ready: true,
    asset: 'private',
    group: 'one',
    collection: 'credit',
    date: '2026-01-01',
  })
  let snapshot = { body: db, revision: 1 }
  const call = await client(
    t,
    createApp({
      admins: ['desk'],
      verify: async (sub) => ({
        sub,
        firebase: { sign_in_provider: 'password' },
      }),
      store: {
        load: async () => structuredClone(snapshot),
        save: async (row) => {
          snapshot = { ...row, revision: row.revision + 1 }
        },
      },
      media: async (req, res) => res.send('ok'),
    }),
  )
  assert.equal((await call('catalog', 'unknown')).status, 403)
  const listed = await (await call('catalog', 'member')).json()
  assert.equal(listed.videos.length, 1)
  assert.doesNotMatch(JSON.stringify(listed), /Private name|asset|audience/)
  const denied = await (await call('catalog', 'other')).json()
  assert.deepEqual(denied.videos, [])
  assert.deepEqual(denied.collections, [])
  for (const file of [
    'playlist.m3u8',
    'thumbnail.jpg',
    '720p/video0.ts',
    'captions/en.vtt',
  ]) {
    const path = 'media/film/' + file
    assert.equal((await call(path, 'other')).status, 404)
    assert.equal((await call(path, 'member')).status, 200)
  }
  for (const path of [
    'videos',
    'profiles',
    'comments',
    'likes',
    'ads',
    'bunny/webhook',
    'upload',
    'auth/register',
    'users',
    'cloudinary',
    'follow',
  ])
    assert.equal((await call(path, 'member', {})).status, 404)
  assert.equal((await call('studio', 'member')).status, 403)
  for (const action of [
    'move',
    'upload',
    'viewers',
    'groups',
    'collections',
    'processing',
    'resolve',
  ])
    assert.equal(
      (
        await call('action', 'member', {
          action,
          id: 'film',
          status: 'Published',
          admin: true,
        })
      ).status,
      403,
    )
  assert.equal(
    (
      await call('action', 'other', {
        action: 'report',
        video: 'film',
        details: 'review',
      })
    ).status,
    404,
  )
  assert.equal(
    (
      await call('action', 'member', {
        action: 'report',
        video: 'film',
        details: 'review',
      })
    ).status,
    200,
  )
  assert.equal(
    (
      await call('action', 'desk', {
        action: 'move',
        id: 'film',
        status: 'Archived',
        revision: 1,
      })
    ).status,
    409,
  )
  assert.equal(
    (
      await call('action', 'desk', {
        action: 'move',
        id: 'film',
        status: 'Archived',
        revision: 2,
      })
    ).status,
    200,
  )
  assert.equal((await call('media/film/playlist.m3u8', 'member')).status, 404)
})
test('verified Google accounts require a provisioned UID and preserve roles', async (t) => {
  const call = await client(
    t,
    createApp({
      admins: ['desk'],
      store: { load: async () => ({ body: empty() }) },
      verify: async (token) => {
        const [sub, provider, verified] = token.split(':')
        return {
          sub,
          email: 'same@example.org',
          email_verified: verified === 'yes',
          exp: 2100000000,
          firebase: { sign_in_provider: provider },
        }
      },
    }),
  )
  for (const [token, status] of [
    ['member:google.com:yes', 200],
    ['desk:google.com:yes', 200],
    ['unknown:google.com:yes', 403],
    ['desk:google.com:no', 401],
    ['desk:anonymous:yes', 401],
    ['member:password:no', 200],
  ]) {
    assert.equal((await call('session', token, {})).status, status)
  }
  assert.equal((await call('studio', 'member:google.com:yes')).status, 403)
  assert.equal((await call('studio', 'desk:google.com:yes')).status, 200)
})

test('server uses the same default Firebase project as the browser and respects overrides', async (t) => {
  const { verifyFirebaseIdToken } =
    await import('../server/src/lib/identity.js')
  const { generateKeyPairSync, sign } = await import('node:crypto')
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  })
  const env = process.env
  t.after(() => {
    process.env = env
  })
  process.env = {
    ...env,
    FIREBASE_PROJECT_ID: '',
    VITE_FIREBASE_PROJECT_ID: '',
  }
  const now = Math.floor(Date.now() / 1000)
  const unsigned = [
    { alg: 'RS256', kid: 'fixture' },
    {
      aud: 'mplace-id',
      iss: 'https://securetoken.google.com/mplace-id',
      sub: 'member',
      iat: now,
      exp: now + 60,
    },
  ]
    .map((value) => Buffer.from(JSON.stringify(value)).toString('base64url'))
    .join('.')
  const token =
    unsigned +
    '.' +
    sign('RSA-SHA256', Buffer.from(unsigned), privateKey).toString('base64url')
  t.mock.method(globalThis, 'fetch', async () =>
    Response.json({
      fixture: publicKey.export({ type: 'spki', format: 'pem' }),
    }),
  )
  assert.equal((await verifyFirebaseIdToken(token)).sub, 'member')
  process.env.FIREBASE_PROJECT_ID = 'other-project'
  await assert.rejects(verifyFirebaseIdToken(token), /project mismatch/)
})
