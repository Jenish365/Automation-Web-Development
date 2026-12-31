import type { RequestStatus } from '../data/types.ts'

const ICONS: Record<RequestStatus, string> = {
  Submitted: 'M12 7v5l3 2', // clock hands
  'In review': '', // drawn as a filled dot below
  Approved: 'M8 12.5l2.5 2.5L16 9.5', // check
  Rejected: 'M9 9l6 6M15 9l-6 6', // cross
}

export const statusClass = (s: RequestStatus) => s.toLowerCase().replace(' ', '-')

/** Status as icon + text, so color is never the only signal. */
export default function StatusBadge({ status }: { status: RequestStatus }) {
  return (
    <span className={`status-badge status-badge--${statusClass(status)}`}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
        {status === 'In review'
          ? <circle cx="12" cy="12" r="3" fill="currentColor" />
          : <path d={ICONS[status]} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
      </svg>
      {status}
    </span>
  )
}
