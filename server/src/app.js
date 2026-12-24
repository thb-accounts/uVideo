import './config/env.js'
import express from 'express'
import helmet from 'helmet'
import { Readable } from 'node:stream'
import { createHash } from 'node:crypto'
import { ZodError } from 'zod'
import { IdentityError, verifyFirebaseIdToken } from './lib/identity.js'
import { getAdminSupabase } from './lib/supabaseServer.js'
import { getBunnyStreamConfig } from './lib/bunnyStream.js'
import { allowed, catalog, change, check, member } from './editorial.js'

const database = {
  async load() {
    const client = getAdminSupabase()
    check(client, 503)
    const { data, error } = await client
      .from('editorial')
      .select('*')
      .eq('id', 1)
      .single()
    check(!error && data, 503)
    return data
  },
  async save({ body, revision }) {
    const { error, data } = await getAdminSupabase()
      .from('editorial')
      .update({ body, revision: revision + 1 })
      .eq('id', 1)
      .eq('revision', revision)
      .select('revision')
    check(!error, 503)
    check(data.length === 1, 409)
  },
}
async function stream(req, res, item) {
  const file = req.params.path.join('/')
  check(
    /^(?:[\w-]+\/)*[\w.-]+\.(m3u8|ts|m4s|mp4|vtt|jpg|aac)$/.test(file) &&
      !file.includes('..') &&
      !/original/i.test(file),
    404,
  )
  const config = getBunnyStreamConfig(),
    key = process.env.BUNNY_CDN_TOKEN_KEY
  check(config && key && process.env.PRIVATE_STREAM_ENABLED === 'true', 503)
  const path = '/' + item.asset + '/' + file,
    expires = Math.floor(Date.now() / 1000) + 60
  const token = createHash('md5')
    .update(key + path + expires)
    .digest('base64url')
  const upstream = await fetch(
    'https://' +
      config.cdnHost +
      path +
      '?token=' +
      token +
      '&expires=' +
      expires,
    {
      redirect: 'error',
      headers: req.headers.range ? { Range: req.headers.range } : {},
    },
  )
  check(upstream.ok, 502)
  res.status(upstream.status)
  for (const key of ['content-type', 'content-range', 'accept-ranges'])
    if (upstream.headers.has(key)) res.set(key, upstream.headers.get(key))
  if (file.endsWith('.m3u8')) {
    const manifest = await upstream.text()
    check(!/(?:https?:|^\/|URI="\/|\.\.\/)/im.test(manifest), 502)
    return res.type('application/vnd.apple.mpegurl').send(manifest)
  }
  Readable.fromWeb(upstream.body)
    .on('error', () => res.destroy())
    .pipe(res)
}
export function createApp({
  store = database,
  verify = verifyFirebaseIdToken,
  admins = (process.env.EDITOR_UIDS || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean),
  media = stream,
} = {}) {
  const app = express()
  app.use(
    helmet(),
    (req, res, next) => {
      res.set('Cache-Control', 'private, no-store')
      if (req.method === 'POST')
        check(req.is('application/json') && req.get('X-MPlace') === '1')
      next()
    },
    express.json({ limit: '24kb' }),
  )
  const cookie = {
    secure: true,
    httpOnly: true,
    sameSite: 'strict',
    path: '/api',
  }
  app.post('/api/logout', (req, res) => res.clearCookie('mp', cookie).json({}))
  app.use(async (req, res, next) => {
    const token =
      req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1] ||
      req.headers.cookie?.match(/(?:^|; *)mp=([^;]+)/)?.[1]
    check(token, 401)
    const payload = await verify(token).catch(error=>{
      if(error instanceof IdentityError) throw error
      return null
    })
    check(
      payload?.sub &&
        (payload.firebase?.sign_in_provider === 'password' ||
          (payload.firebase?.sign_in_provider === 'google.com' &&
            payload.email_verified === true)),
      401,
    )
    req.snapshot = await store.load()
    req.actor = member(req.snapshot.body, payload.sub, admins)
    if (req.path === '/api/session' && req.method === 'POST')
      res.cookie('mp', token, {
        ...cookie,
        maxAge: Math.max(0, payload.exp * 1000 - Date.now()),
      })
    next()
  })
  app.post('/api/session', (req, res) => res.json({ admin: req.actor.admin }))
  app.get('/api/catalog', (req, res) =>
    res.json(catalog(req.snapshot.body, req.actor)),
  )
  app.get('/api/studio', (req, res) => {
    check(req.actor.admin)
    res.json(req.snapshot)
  })
  app.get('/api/media/:id/*path', async (req, res) => {
    const db = req.snapshot.body,
      item = db.requests.find((i) => i.id === req.params.id)
    check(
      allowed(db, req.actor, item) ||
        (req.actor.admin && item?.ready && item.status === 'Approved'),
      404,
    )
    await media(req, res, item)
  })
  app.post('/api/action', async (req, res) => {
    if (req.actor.admin && !['submit', 'report'].includes(req.body.action))
      check(req.body.revision === req.snapshot.revision, 409)
    const result = await change(req.snapshot.body, req.actor, req.body)
    await store.save(req.snapshot)
    res.json(result)
  })
  app.use((req, res) => res.sendStatus(404))
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if(err instanceof IdentityError) return res.status(err.status).json({error:err.message})
    const status = err instanceof ZodError ? 400 : err.status || 500
    res
      .status(status)
      .json({
        error:
          {
            400: 'Check all required fields.',
            401: 'Sign in again.',
            403: 'Access restricted.',
            404: 'Unavailable.',
            409: 'State changed. Refresh before trying again.',
            503: 'Private service is not configured.',
          }[status] || 'Request failed.',
      })
  })
  return app
}
export const app = createApp()
