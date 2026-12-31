import type { PortalUser } from './types.ts'

interface PortalGlobal {
  Microsoft?: { Dynamic365?: { Portal?: { User?: { contactId?: string; userName?: string; firstName?: string; lastName?: string } } } }
}

export const SIGN_IN_URL = '/SignIn?returnUrl=%2F'
export const SIGN_OUT_URL = '/Account/Login/LogOff?returnUrl=%2F'

const demo = new URLSearchParams(window.location.search).get('demo')

/** The signed-in Power Pages contact, or null when signed out. */
export function getCurrentUser(): PortalUser | null {
  const user = (window as unknown as PortalGlobal).Microsoft?.Dynamic365?.Portal?.User
  if (user?.contactId) {
    const name = [user.firstName, user.lastName].filter(Boolean).join(' ')
    return { contactId: user.contactId, displayName: name || user.userName || 'Vendor' }
  }
  // shortcut: local dev has no Power Pages session, so use a sample vendor; remove once /setup-auth is done
  if (import.meta.env.DEV && demo !== 'signedout') {
    return { contactId: 'sample-contact', displayName: 'Alex Morgan' } // SAMPLE CONTENT - replace before launch
  }
  return null
}
