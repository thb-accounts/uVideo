import { randomUUID } from 'node:crypto'
import { z } from 'zod'
import {
  getBunnyStreamConfig,
  createBunnyVideo,
  createTusUploadCredentials,
  getBunnyVideo,
} from './lib/bunnyStream.js'
const field = z.string().trim().min(1).max(120)
const note = z.string().trim().max(1600)
const metadata = z.object({
  title: field,
  description: note.min(1),
  category: field,
  format: z.enum(['Video', 'Blink']),
})
const request = metadata.extend({
  name: field,
  credit: field,
  audience: field,
  standards: z.literal(true),
  consent: z.literal(true),
  rights: z.literal(true),
})
export function check(ok, status = 403) {
  if (!ok) throw Object.assign(new Error(), { status })
}
export function member(db, uid, admins) {
  const admin = admins.includes(uid)
  check(admin || db.viewers.some((v) => v.uid === uid))
  return { uid, admin }
}
export function allowed(db, user, item) {
  return (
    !!item?.ready &&
    item.status === 'Published' &&
    (user.admin ||
      item.group === 'all' ||
      db.groups.some(
        (g) => g.id === item.group && g.members.includes(user.uid),
      ))
  )
}
export function catalog(db, user) {
  const videos = db.requests
    .filter((i) => allowed(db, user, i))
    .map((i) => ({
      ...metadata.parse(i),
      id: i.id,
      collection: i.collection,
      date: i.date,
    }))
    .sort((a, b) => b.date.localeCompare(a.date))
  return {
    admin: user.admin,
    videos,
    collections: db.collections.filter((c) =>
      videos.some((i) => i.collection === c.id),
    ),
    mine: db.requests
      .filter((i) => i.owner === user.uid)
      .map(({ id, title, status, feedback }) => ({
        id,
        title,
        status,
        feedback,
      })),
  }
}
const transitions = {
  'Awaiting video': ['Under review', 'Rejected'],
  Draft: ['Under review'],
  'Under review': ['Draft', 'Changes requested', 'Approved', 'Rejected'],
  'Changes requested': ['Under review', 'Rejected'],
  Approved: ['Under review', 'Published', 'Archived'],
  Published: ['Approved', 'Archived'],
  Archived: ['Under review'],
  Rejected: ['Under review'],
}
export async function change(db, user, b) {
  const now = new Date().toISOString()
  let id = randomUUID(),
    result = {}
  if (b.action === 'submit') {
    db.requests.unshift({
      ...request.parse(b),
      id,
      owner: user.uid,
      status: 'Awaiting video',
      submitted: now,
    })
  } else if (b.action === 'report') {
    check(
      !b.video ||
        db.requests.some((i) => i.id === b.video && allowed(db, user, i)),
      404,
    )
    db.reports.unshift({
      id,
      owner: user.uid,
      video: b.video || null,
      details: note.min(1).parse(b.details),
      date: now,
    })
  } else {
    check(user.admin)
    if (['viewers', 'groups', 'collections'].includes(b.action)) {
      const list = db[b.action]
      const old = list.find((x) => x.id === b.id)
      if (b.id) {
        check(old, 404)
        id = b.id
      }
      if (b.action === 'viewers') {
        if (old) {
          db.viewers = list.filter((v) => v !== old)
          for (const g of db.groups)
            g.members = g.members.filter((m) => m !== old.uid)
        } else {
          const uid = field.parse(b.uid)
          check(!list.some((v) => v.uid === uid), 409)
          list.push({ id, uid, label: field.parse(b.label) })
        }
      } else {
        const fields =
          b.action === 'groups'
            ? z.object({ label: field, members: z.array(field).max(500) })
            : z.object({
                label: field,
                bio: note,
                avatar: z.string().trim().max(3),
              })
        const data = fields.parse(b)
        if (data.members)
          check(
            data.members.every((m) => db.viewers.some((v) => v.uid === m)),
            400,
          )
        if (old) Object.assign(old, data)
        else list.push({ id, ...data })
      }
    } else if (b.action === 'resolve') {
      const report = db.reports.find((r) => r.id === b.id)
      check(report, 404)
      id = report.id
      report.resolved = now
    } else {
      const item = db.requests.find((i) => i.id === b.id)
      check(item, 404)
      id = item.id
      if (b.action === 'edit') {
        check(item.status === 'Under review', 409)
        Object.assign(item, metadata.parse(b))
      } else if (b.action === 'move') {
        check(transitions[item.status]?.includes(b.status), 409)
        if (b.status === 'Approved' && item.status === 'Under review') {
          const checks = z
            .object({
              content: z.literal(true),
              language: z.literal(true),
              privacy: z.literal(true),
              copyright: z.literal(true),
              consent: z.literal(true),
              music: z.literal(true),
              record: field,
            })
            .parse(b)
          item.review = { ...checks, by: user.uid, date: now }
        }
        if (b.status === 'Under review') {
          item.ready = false
          item.asset = null
          item.review = null
        }
        if (b.status === 'Published') {
          check(
            b.confirmed === 'on' &&
              item.ready &&
              item.asset &&
              item.review &&
              db.collections.some((c) => c.id === b.collection) &&
              (b.group === 'all' || db.groups.some((g) => g.id === b.group)),
            409,
          )
          Object.assign(item, {
            group: b.group,
            collection: b.collection,
            date: now,
          })
        }
        if (['Changes requested', 'Rejected'].includes(b.status))
          item.feedback = note.min(1).parse(b.feedback)
        item.status = b.status
      } else {
        check(item.status === 'Approved', 409)
        if (b.action === 'upload') {
          check(
            process.env.PRIVATE_STREAM_ENABLED === 'true' &&
              process.env.BUNNY_CDN_TOKEN_KEY &&
              getBunnyStreamConfig(),
            503,
          )
          check(!item.ready, 409)
          const video = await createBunnyVideo({ title: id })
          item.asset = video.videoId
          result = createTusUploadCredentials(item.asset, 3600)
        } else if (b.action === 'processing') {
          check(item.asset, 409)
          const video = await getBunnyVideo(item.asset)
          item.ready = video.encodingStatus === '4' && video.isPlayable
          result = {
            state: item.ready
              ? 'Ready'
              : video.uploadStatus === 'failed'
                ? 'Failed'
                : 'Processing',
          }
        } else check(false, 400)
      }
    }
  }
  const current = db.requests.find((i) => i.id === id)
  const publication =
    b.action === 'move' && b.status === 'Published'
      ? {
          collection: current.collection,
          group: current.group,
          consentRef: current.review.record,
        }
      : undefined
  db.audit.unshift({
    id,
    by: user.uid,
    date: now,
    action: b.action,
    status: b.action === 'move' ? b.status : undefined,
    publication,
    review: b.status === 'Approved' ? current?.review : undefined,
  })
  return result
}
