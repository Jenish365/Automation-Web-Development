import type { PortalUser } from './types.ts'

interface PortalGlobal {
  Microsoft?: { Dynamic365?: { Portal?: { tenant?: string; User?: { contactId?: string; userName?: string; firstName?: string; lastName?: string } } } }
}

export const SIGN_IN_URL = '/SignIn?returnUrl=%2F'
export const SIGN_OUT_URL = '/Account/Login/LogOff?returnUrl=%2F'

/**
 * Starts Microsoft Entra ID sign-in directly (the site's only provider).
 * Falls back to the server sign-in page if the tenant or anti-forgery token is unavailable.
 */
export async function signIn(): Promise<void> {
  const tenant = (window as unknown as PortalGlobal).Microsoft?.Dynamic365?.Portal?.tenant
  try {
    if (!tenant) throw new Error('No tenant on this page')
    const html = await (await fetch('/_layout/tokenhtml', { credentials: 'same-origin' })).text()
    const token = new DOMParser().parseFromString(html, 'text/html')
      .querySelector<HTMLInputElement>('input[name="__RequestVerificationToken"]')?.value
    if (!token) throw new Error('No anti-forgery token')
    const form = document.createElement('form')
    form.method = 'POST'
    form.action = '/Account/Login/ExternalLogin?ReturnUrl=%2F'
    for (const [name, value] of [['provider', `https://login.windows.net/${tenant}/`], ['__RequestVerificationToken', token]]) {
      const input = document.createElement('input')
      input.type = 'hidden'
      input.name = name
      input.value = value
      form.appendChild(input)
    }
    document.body.appendChild(form)
    form.submit()
  } catch {
    window.location.href = SIGN_IN_URL
  }
}

/** Click handler for Sign in links; the link's href stays as the no-JavaScript fallback. */
export function onSignInClick(event: { preventDefault(): void }): void {
  event.preventDefault()
  void signIn()
}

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
