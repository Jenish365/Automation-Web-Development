import type { RequestStatus, VendorRequest } from '../data/types.ts'
import StatusBadge from './StatusBadge.tsx'

type ListState =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; requests: VendorRequest[] }

interface Props {
  state: ListState
  filter: RequestStatus | null
  highlightId: string | null
  onRetry: () => void
  onClearFilter: () => void
  onNewRequest: () => void
}

const dateFormat = new Intl.DateTimeFormat(document.documentElement.lang || undefined, { day: 'numeric', month: 'short', year: 'numeric' })

export type { ListState }

export default function RequestList({ state, filter, highlightId, onRetry, onClearFilter, onNewRequest }: Props) {
  if (state.kind === 'loading') {
    return (
      <div aria-busy="true" aria-label="Loading your requests" className="request-list">
        {[0, 1, 2].map((i) => (
          <div key={i} className="request-card request-card--skeleton" aria-hidden="true">
            <span className="skeleton skeleton--short" /><span className="skeleton skeleton--long" /><span className="skeleton skeleton--mid" />
          </div>
        ))}
      </div>
    )
  }

  if (state.kind === 'error') {
    return (
      <div className="state-panel state-panel--error" role="alert">
        <h3>We couldn't load your requests</h3>
        <p className="muted">{state.message} Check your connection and try again. Requests you already submitted are safe.</p>
        <button type="button" className="btn btn-quiet" onClick={onRetry}>Try again</button>
      </div>
    )
  }

  const shown = filter ? state.requests.filter((r) => r.status === filter) : state.requests

  if (state.requests.length === 0) {
    return (
      <div className="state-panel">
        <svg className="state-panel__art" viewBox="0 0 64 64" aria-hidden="true">
          <rect x="12" y="8" width="40" height="48" rx="8" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <path d="M22 24h20M22 32h20M22 40h12" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
        <h3>No requests yet</h3>
        <p className="muted">When you submit a request, it appears here with its status so you can follow its progress.</p>
        <button type="button" className="btn btn-primary" onClick={onNewRequest}>Create your first request</button>
      </div>
    )
  }

  if (shown.length === 0) {
    return (
      <div className="state-panel">
        <h3>No {filter?.toLowerCase()} requests</h3>
        <p className="muted">None of your requests have this status right now.</p>
        <button type="button" className="btn btn-quiet" onClick={onClearFilter}>Show all requests</button>
      </div>
    )
  }

  return (
    <ul className="request-list" aria-label={filter ? `${filter} requests` : 'All requests'}>
      {shown.map((r) => (
        <li key={r.id} className={`request-card${r.id === highlightId ? ' request-card--new' : ''}`}>
          <div className="request-card__top">
            <span className="request-card__ref" dir="ltr">{r.reference}</span>
            <StatusBadge status={r.status} />
          </div>
          <h3 className="request-card__title"><bdi>{r.title}</bdi></h3>
          <p className="request-card__desc"><bdi>{r.description}</bdi></p>
          <p className="request-card__meta">
            <span>{r.category}</span>
            <span aria-hidden="true">·</span>
            <time dateTime={r.createdOn}>Submitted {dateFormat.format(new Date(r.createdOn))}</time>
          </p>
        </li>
      ))}
    </ul>
  )
}
