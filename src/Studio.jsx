import { lazy, useEffect, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { api } from './private'
import { Metadata, Field, Tick } from './Forms'
const Player = lazy(() => import('./Player'))
const tabs = [
  'Queue',
  'Library',
  'Collections',
  'Groups',
  'Viewers',
  'Reports',
  'History',
]
const fields = (form) => Object.fromEntries(new FormData(form))
async function upload(file, session, progress) {
  const { Upload } = await import('tus-js-client')
  await new Promise((resolve, reject) =>
    new Upload(file, {
      endpoint: session.endpoint,
      headers: {
        AuthorizationSignature: session.signature,
        AuthorizationExpire: String(session.expirationTime),
        VideoId: session.videoId,
        LibraryId: session.libraryId,
      },
      metadata: { filetype: file.type, title: session.videoId },
      storeFingerprintForResuming: false,
      onError: () =>
        reject(new Error('Upload failed. Retry with the approved file.')),
      onSuccess: resolve,
      onProgress: (bytes, total) =>
        progress('Uploading ' + Math.round((100 * bytes) / total) + '%'),
    }).start(),
  )
}
function Review({ item: i, db, run }) {
  const move = (status, values = {}) =>
    run({ id: i.id, action: 'move', status, ...values })
  const form = (fn) => (e) => {
    e.preventDefault()
    fn(fields(e.target))
  }
  return (
    <details>
      <summary>
        <small>{i.status}</small> {i.title} · {i.format}
      </summary>
      <p>
        Submitted by {i.name} as {i.credit} · {i.audience}
      </p>
      <p>
        {i.category} / {i.description}
      </p>
      <p>
        Standards, permission and rights declared on{' '}
        {new Date(i.submitted).toLocaleString()} · {i.owner}
      </p>
      {i.feedback && <p>Last feedback · {i.feedback}</p>}
      {i.review && (
        <p>
          Review and consent reference · {i.review.record} · {i.review.by} ·{' '}
          {i.review.date}
        </p>
      )}
      {[
        'Draft',
        'Awaiting video',
        'Changes requested',
        'Rejected',
        'Archived',
      ].includes(i.status) && (
        <button onClick={() => move('Under review')}>
          Video received · Start review
        </button>
      )}
      {i.status === 'Under review' && (
        <>
          <form
            onSubmit={form((values) =>
              run({ action: 'edit', id: i.id, ...values }),
            )}
          >
            <Metadata item={i} />
            <button>Save editorial changes</button>
          </form>
          <button onClick={() => move('Draft')}>Pause review as draft</button>
          <form
            onSubmit={form((values) =>
              move('Approved', {
                ...values,
                ...Object.fromEntries(
                  [
                    'content',
                    'language',
                    'privacy',
                    'copyright',
                    'consent',
                    'music',
                  ].map((k) => [k, values[k] === 'on']),
                ),
              }),
            )}
          >
            <h3>Review the delivered recording</h3>
            {Object.entries({
              content: 'Content and safety checked',
              language: 'Language appropriate',
              privacy: 'Privacy and audience checked',
              copyright: 'Rights cleared',
              consent: 'Consent verified, including guardians where required',
              music: 'No instrumental music anywhere in the recording',
            }).map(([key, text]) => (
              <Tick key={key} name={key}>
                {text}
              </Tick>
            ))}
            <Field
              label="Consent record reference (no personal documents)"
              name="record"
            />
            <button className="primary">Approve for upload</button>
          </form>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              move(e.nativeEvent.submitter.value, fields(e.target))
            }}
          >
            <Field name="feedback" label="Feedback for contributor" area />
            <button value="Changes requested">Request changes</button>{' '}
            <button value="Rejected">Reject</button>
          </form>
        </>
      )}
      {i.status === 'Approved' && (
        <>
          {!i.ready ? (
            <>
              <form
                onSubmit={form(({ file }) =>
                  run({ action: 'upload', id: i.id }, file),
                )}
              >
                <label>
                  Approved video
                  <input name="file" required type="file" accept="video/*" />
                </label>
                <button>Upload to Bunny Stream</button>
              </form>
              {i.asset && (
                <button onClick={() => run({ action: 'processing', id: i.id })}>
                  Check processing
                </button>
              )}
            </>
          ) : (
            <>
              <Player id={i.id} />
              <form onSubmit={form((values) => move('Published', values))}>
                <label>
                  Collection credit
                  <select required name="collection" defaultValue="">
                    <option value="">Select credit</option>
                    {db.collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Permitted audience
                  <select required name="group" defaultValue="">
                    <option value="">Select audience</option>
                    {db.groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                    <option value="all">All approved viewers</option>
                  </select>
                </label>
                <Tick name="confirmed">
                  I checked this upload and consent covers the selected
                  audience.
                </Tick>
                <button className="primary">Publish now</button>
              </form>
            </>
          )}
          <button onClick={() => move('Under review')}>
            Return to review and detach upload
          </button>
        </>
      )}
      {i.status === 'Published' && (
        <>
          <p>
            {db.collections.find((c) => c.id === i.collection)?.label} /{' '}
            {i.group === 'all'
              ? 'All approved viewers'
              : db.groups.find((g) => g.id === i.group)?.label}
          </p>
          <button onClick={() => move('Approved')}>Unpublish</button>
        </>
      )}
      {['Approved', 'Published'].includes(i.status) && (
        <button onClick={() => move('Archived')}>Archive</button>
      )}
    </details>
  )
}
function Directory({ type, db, run }) {
  const action = type.toLowerCase()
  return (
    <>
      {[{}, ...db[action]].map((item) => (
        <details key={item.id || 'new'}>
          <summary>{item.label || 'Add ' + action.slice(0, -1)}</summary>
          {item.uid ? (
            <>
              <p>{item.uid}</p>
              <button onClick={() => run({ action, id: item.id })}>
                Revoke access
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                run({
                  ...fields(e.target),
                  action,
                  id: item.id,
                  members: new FormData(e.target).getAll('members'),
                })
              }}
            >
              <Field name="label" label="Display name" value={item.label} />
              {type === 'Viewers' && (
                <Field name="uid" label="Provisioned Firebase UID" />
              )}
              {type === 'Groups' && (
                <>
                  <p>
                    Membership changes apply to all releases for this group.
                  </p>
                  {db.viewers.map((v) => (
                    <label className="tick" key={v.uid}>
                      <input
                        name="members"
                        type="checkbox"
                        value={v.uid}
                        defaultChecked={item.members?.includes(v.uid)}
                      />
                      {v.label}
                    </label>
                  ))}
                </>
              )}
              {type === 'Collections' && (
                <>
                  <label>
                    Avatar initials
                    <input
                      name="avatar"
                      maxLength={3}
                      defaultValue={item.avatar}
                    />
                  </label>
                  <Field
                    name="bio"
                    label="Description"
                    area
                    optional
                    value={item.bio}
                  />
                </>
              )}
              <button>Save</button>
            </form>
          )}
        </details>
      ))}
    </>
  )
}
export default function Studio({ reload }) {
  const route = useLocation().pathname.split('/').pop()
  const tab = tabs.find((t) => t.toLowerCase() === route) || tabs[0]
  const [snapshot, set] = useState(),
    [message, say] = useState(''),
    [busy, wait] = useState(false)
  async function load() {
    set(await api('studio'))
  }
  useEffect(() => {
    load().catch((e) => say(e.message))
  }, [])
  async function run(values, file) {
    wait(true)
    say('Saving…')
    try {
      const result = await api('action', {
        ...values,
        revision: snapshot.revision,
      })
      if (file) await upload(file, result, say)
      say(
        file
          ? 'Uploaded. Check processing before publication.'
          : result.state || 'Saved.',
      )
      await Promise.all([load(), reload()])
    } catch (error) {
      say(error.message)
    } finally {
      wait(false)
    }
  }
  const db = snapshot?.body,
    items = db?.requests.filter(
      (i) =>
        ['Published', 'Archived', 'Approved'].includes(i.status) ===
        (tab === 'Library'),
    )
  return (
    <>
      <small>Administration</small>
      <h1>Editorial studio</h1>
      <div className="filters">
        {tabs.map((t) => (
          <NavLink
            key={t}
            className={t === tab ? 'selected' : ''}
            to={'/studio/' + t.toLowerCase()}
          >
            {t}
          </NavLink>
        ))}
      </div>
      <div className="notice">
        <button
          onClick={() =>
            load()
              .then(() => say('Updated'))
              .catch((e) => say(e.message))
          }
        >
          Refresh
        </button>{' '}
        <span role="status">{message}</span>
      </div>
      {db && (
        <fieldset disabled={busy} key={tab + snapshot.revision}>
          {['Queue', 'Library'].includes(tab) &&
            (items.length ? (
              items.map((i) => <Review key={i.id} item={i} db={db} run={run} />)
            ) : (
              <p>No items here yet.</p>
            ))}
          {['Collections', 'Groups', 'Viewers'].includes(tab) && (
            <Directory type={tab} db={db} run={run} />
          )}
          {tab === 'Reports' &&
            (db.reports.length ? (
              db.reports.map((r) => (
                <article key={r.id}>
                  <small>
                    {r.date} · {r.owner}
                  </small>
                  <h3>
                    {db.requests.find((i) => i.id === r.video)?.title ||
                      'General concern'}
                  </h3>
                  <p>{r.details}</p>
                  {r.resolved ? (
                    'Resolved'
                  ) : (
                    <button
                      onClick={() => run({ action: 'resolve', id: r.id })}
                    >
                      Mark resolved
                    </button>
                  )}
                </article>
              ))
            ) : (
              <p>No reports.</p>
            ))}
          {tab === 'History' &&
            db.audit.map((a, n) => (
              <article key={n}>
                <small>
                  {a.date} · {a.by}
                </small>
                <h3>
                  {a.action} {a.status}
                </h3>
                {db.requests.find((i) => i.id === a.id)?.title || a.id}
                {a.publication && (
                  <p>
                    Credit {a.publication.collection} · Audience{' '}
                    {a.publication.group} · Consent {a.publication.consentRef}
                  </p>
                )}
                {a.review && <p>Review {a.review.record}</p>}
              </article>
            ))}
        </fieldset>
      )}
    </>
  )
}
