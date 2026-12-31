import { SIGN_IN_URL, SIGN_OUT_URL, onSignInClick } from '../data/currentUser.ts'
import type { PortalUser } from '../data/types.ts'

export default function SiteHeader({ user }: { user: PortalUser | null }) {
  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a className="brand" href="/" aria-label="AIDemo Vendor Portal, home">
          <svg className="brand__mark" viewBox="0 0 32 32" aria-hidden="true">
            <rect x="3" y="3" width="26" height="26" rx="8" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M10 12l6 9 6-9" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span>AIDemo <span className="brand__muted">Vendor Portal</span></span>
        </a>
        <nav aria-label="Account" className="site-header__account">
          {user ? (
            <>
              <span className="site-header__user"><span className="visually-hidden">Signed in as </span><bdi>{user.displayName}</bdi></span>
              <a className="btn btn-quiet btn--small" href={SIGN_OUT_URL}>Sign out</a>
            </>
          ) : (
            <a className="btn btn-primary btn--small" href={SIGN_IN_URL} onClick={onSignInClick}>Sign in</a>
          )}
        </nav>
      </div>
    </header>
  )
}
