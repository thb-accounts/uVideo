import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { api } from './private'
export function Field({
  name,
  label,
  value = '',
  optional = false,
  area = false,
}) {
  const Tag = area ? 'textarea' : 'input'
  return (
    <label>
      {label}
      <Tag
        name={name}
        required={!optional}
        maxLength={area ? 1600 : 120}
        defaultValue={value}
      />
    </label>
  )
}
export function Tick({ name, children }) {
  return (
    <label className="tick">
      <input type="checkbox" name={name} required />
      {children}
    </label>
  )
}
export function Metadata({ item = {} }) {
  return (
    <>
      <Field label="Video title" name="title" value={item.title} />
      <Field
        label="Description"
        name="description"
        area
        value={item.description}
      />
      <div className="pair">
        <Field label="Category" name="category" value={item.category} />
        <label>
          Format
          <select name="format" defaultValue={item.format}>
            <option>Video</option>
            <option>Blink</option>
          </select>
        </label>
      </div>
    </>
  )
}
function Send({ action, video, reload, children }) {
  const [message, set] = useState(''),
    [busy, wait] = useState(false)
  async function submit(e) {
    e.preventDefault()
    const form = e.target
    wait(true)
    set('')
    try {
      const values = Object.fromEntries(new FormData(form))
      for (const input of form.querySelectorAll('[type=checkbox]'))
        values[input.name] = input.checked
      await api('action', { ...values, action, video })
      form.reset()
      set(
        action === 'submit'
          ? 'Request sent. Deliver the video privately to your administrator.'
          : 'Report received by the editorial team.',
      )
      await reload?.()
    } catch (error) {
      set(error.message)
    } finally {
      wait(false)
    }
  }
  return (
    <form onSubmit={submit}>
      {children}
      <button disabled={busy} className="primary">
        {action === 'submit' ? 'Submit request' : 'Send private report'}
      </button>
      <p role="status">{message}</p>
    </form>
  )
}
export function Request({ data, reload }) {
  return (
    <div className="columns">
      <section>
        <small>Editorial desk</small>
        <h1>Video publishing request</h1>
        <p>
          Send details here, then deliver the recording privately to an
          administrator. Only MPlace Videos can publish it.
        </p>
        <Send action="submit" reload={reload}>
          <div className="pair">
            <Field name="name" label="Contributor name" />
            <Field name="credit" label="Preferred display name" />
          </div>
          <Metadata />
          <Field name="audience" label="Intended audience (group name only)" />
          <Link to="/standards">Read the publishing standards ↗</Link>
          <Tick name="standards">
            I accept the publishing standards, including the ban on instrumental
            music.
          </Tick>
          <Tick name="consent">
            Everyone identifiable has agreed to this use, with parent or
            guardian permission for minors.
          </Tick>
          <Tick name="rights">
            I have permission to use all footage and audio.
          </Tick>
        </Send>
      </section>
      <aside>
        <h2>Your requests</h2>
        {!data.mine.length && <p>No requests yet.</p>}
        {data.mine.map((i) => (
          <article key={i.id}>
            <small>{i.status}</small>
            <h3>{i.title}</h3>
            <p>{i.feedback}</p>
          </article>
        ))}
      </aside>
    </div>
  )
}
export function Report() {
  const video = new URLSearchParams(useLocation().search).get('id')
  return (
    <section className="narrow">
      <small>Private report</small>
      <h1>Report a concern</h1>
      <p>
        {video ? 'This video will be identified automatically. ' : ''}Request
        removal, raise a safety issue or ask about your data. Only
        administrators receive your report and viewer ID. Leave out personal
        contact details.
      </p>
      <Send action="report" video={video}>
        <Field area name="details" label="What should we review?" />
      </Send>
    </section>
  )
}
export function Standards() {
  return (
    <section className="narrow">
      <h1>Publishing standards</h1>
      <p>
        MPlace Videos is an independent private publisher. It has no affiliation
        with Sharjah English School or any other school.
      </p>
      <h2>Safety and consent</h2>
      <p>
        Respect others. No bullying, unsafe acts, inappropriate language,
        private messages, addresses or identifying school details. Obtain
        permission for the intended audience from everyone shown or heard and
        from guardians for minors. Use only cleared material.
      </p>
      <h2>Audio</h2>
      <p>
        No instrumental music, including background tracks. Dialogue,
        unaccompanied singing, vocal-only nasheeds, natural sound, non-musical
        effects and suitable gameplay audio are subject to manual review.
      </p>
      <h2>Privacy</h2>
      <p>
        Administrators review names, requests and declarations. Only the
        approved credit, collection, media and publication details are shown to
        permitted viewers. Do not redistribute recordings or access credentials.
        For consent withdrawal, corrections or removal,{' '}
        <Link to="/report">contact the editorial team privately</Link>.
      </p>
      <Link to="/request">Return to requests</Link>
    </section>
  )
}
