import { STATUSES, type RequestStatus } from '../data/types.ts'
import { statusClass } from './StatusBadge.tsx'

interface Props {
  counts: Record<RequestStatus, number> | null // null while loading
  active: RequestStatus | null
  onSelect: (status: RequestStatus | null) => void
}

/** Status counts that double as list filters. */
export default function StatusSummary({ counts, active, onSelect }: Props) {
  return (
    <div className="status-summary" role="group" aria-label="Filter requests by status">
      {STATUSES.map((status) => (
        <button
          key={status}
          type="button"
          className={`status-tile status-tile--${statusClass(status)}`}
          aria-pressed={active === status}
          disabled={!counts}
          onClick={() => onSelect(active === status ? null : status)}
        >
          <span className="status-tile__count" key={counts?.[status]}>{counts ? counts[status] : '–'}</span>
          <span className="status-tile__label">{status}</span>
        </button>
      ))}
    </div>
  )
}
