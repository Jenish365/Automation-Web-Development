import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import RequestForm from '../components/RequestForm.tsx'
import RequestList, { type ListState } from '../components/RequestList.tsx'
import StatusSummary from '../components/StatusSummary.tsx'
import { SIGN_IN_URL, onSignInClick } from '../data/currentUser.ts'
import { createRequest, listMyRequests } from '../data/requestService.ts'
import { STATUSES, type NewVendorRequest, type PortalUser, type RequestStatus } from '../data/types.ts'

const STATUS_HELP: Record<RequestStatus, string> = {
  Submitted: 'We have your request and it is waiting to be picked up.',
  'In review': 'Someone on our team is working on it and may contact you.',
  Approved: 'Your request was accepted. Any follow-up is noted on the request.',
  Rejected: 'We could not accept it as submitted. You can raise a new request with more detail.',
}

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

export default function VendorRequests({ user }: { user: PortalUser | null }) {
  const [list, setList] = useState<ListState>({ kind: 'loading' })
  const [filter, setFilter] = useState<RequestStatus | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [highlightId, setHighlightId] = useState<string | null>(null)
  const newButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => { document.title = 'Vendor Requests — AIDemo Vendor Portal' }, [])

  const load = useCallback(async () => {
    if (!user) return
    setList({ kind: 'loading' })
    try {
      setList({ kind: 'ready', requests: await listMyRequests(user.contactId) })
    } catch (err) {
      setList({ kind: 'error', message: err instanceof Error ? err.message : 'Unknown error.' })
    }
  }, [user])

  useEffect(() => { load() }, [load])

  const counts = useMemo(() => {
    if (list.kind !== 'ready') return null
    const c = Object.fromEntries(STATUSES.map((s) => [s, 0])) as Record<RequestStatus, number>
    list.requests.forEach((r) => { c[r.status] += 1 })
    return c
  }, [list])

  async function handleCreate(input: NewVendorRequest) {
    const created = await createRequest(user!.contactId, input) // errors are shown by the form
    setList((l) => (l.kind === 'ready' ? { kind: 'ready', requests: [created, ...l.requests] } : { kind: 'ready', requests: [created] }))
    setFilter(null)
    setFormOpen(false)
    setHighlightId(created.id)
    setAnnouncement(`Request ${created.reference} submitted. Its status is Submitted.`)
    requestAnimationFrame(() => newButtonRef.current?.focus())
  }

  if (!user) {
    return (
      <main id="main" className="container page">
        <section className="state-panel state-panel--hero rise">
          <h1 className="page-title">Vendor Requests</h1>
          <p className="muted">Sign in with your vendor account to submit requests and track their status. You'll only see requests raised from your account.</p>
          <a className="btn btn-primary" href={SIGN_IN_URL} onClick={onSignInClick}>Sign in to continue</a>
        </section>
      </main>
    )
  }

  const total = list.kind === 'ready' ? list.requests.length : null
  const inReview = counts?.['In review'] ?? 0

  return (
    <main id="main" className="container page">
      <section className="welcome" aria-labelledby="page-title">
        <div className="welcome__text rise">
          <p className="eyebrow">Vendor Requests</p>
          <h1 id="page-title" className="page-title">{greeting()}, <bdi>{user.displayName.split(' ')[0]}</bdi></h1>
          <p className="welcome__lede muted">
            {total === null ? 'Loading your requests…'
              : total === 0 ? 'You have no requests yet. Start one below.'
              : `You have ${total} request${total === 1 ? '' : 's'}${inReview ? `, ${inReview} in review` : ''}.`}
          </p>
        </div>
        {!formOpen && (
          <button ref={newButtonRef} type="button" className="btn btn-primary welcome__cta rise" aria-expanded={false} aria-controls="new-request" onClick={() => { setFormOpen(true); setAnnouncement('') }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" /></svg>
            New request
          </button>
        )}
      </section>

      <div className="visually-hidden" role="status" aria-live="polite">{announcement}</div>
      {announcement && !formOpen && (
        <p className="alert alert--success rise" aria-hidden="true">{announcement}</p>
      )}

      {formOpen && (
        <section id="new-request" className="panel rise">
          <RequestForm onSubmit={handleCreate} onCancel={() => { setFormOpen(false); requestAnimationFrame(() => newButtonRef.current?.focus()) }} />
        </section>
      )}

      <section aria-labelledby="my-requests-heading" className="my-requests">
        <div className="section-head">
          <h2 id="my-requests-heading">My requests</h2>
          {filter && <button type="button" className="link-button" onClick={() => setFilter(null)}>Clear filter</button>}
        </div>
        <StatusSummary counts={counts} active={filter} onSelect={setFilter} />
        <RequestList
          state={list}
          filter={filter}
          highlightId={highlightId}
          onRetry={load}
          onClearFilter={() => setFilter(null)}
          onNewRequest={() => setFormOpen(true)}
        />
      </section>

      <section aria-labelledby="status-help-heading" className="status-help">
        <h2 id="status-help-heading">What each status means</h2>
        <dl>
          {STATUSES.map((s) => (
            <div key={s}><dt>{s}</dt><dd className="muted">{STATUS_HELP[s]}</dd></div>
          ))}
        </dl>
      </section>
    </main>
  )
}
