import type { NewVendorRequest, RequestCategory, VendorRequest } from './types.ts'
import { validateRequest } from './validate.ts'

/*
 * shortcut: sample data in localStorage, scoped per signed-in contact so each vendor only sees their own rows.
 * Replace with Power Pages Web API calls (/integrate-webapi) once the AIDemo table exists;
 * real per-vendor isolation must come from contact-scoped table permissions, not this file.
 */

// Dev-only switches to preview states: ?demo=error | empty | slow | signedout
const demo = import.meta.env.DEV ? new URLSearchParams(window.location.search).get('demo') : null
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, demo === 'slow' ? ms * 6 : ms))
const storageKey = (contactId: string) => `aidemo-vendor-requests:${contactId}`

// SAMPLE CONTENT - replace before launch
function sampleRequests(): VendorRequest[] {
  const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString()
  return [
    { id: 's4', reference: 'VR-1045', title: 'Update remittance bank details', category: 'Account details', description: 'Our bank account changed on the 1st. Please update remittance details before the next payment run.', status: 'Submitted', createdOn: daysAgo(1) },
    { id: 's3', reference: 'VR-1043', title: 'Invoice INV-2207 still unpaid', category: 'Invoice and payment', description: 'Invoice INV-2207 is 15 days past its payment terms. Can you confirm the expected payment date?', status: 'In review', createdOn: daysAgo(4) },
    { id: 's2', reference: 'VR-1038', title: 'Change delivery slot for PO 55120', category: 'Delivery and logistics', description: 'We need to move the delivery for PO 55120 from Tuesday morning to Thursday afternoon.', status: 'Approved', createdOn: daysAgo(9) },
    { id: 's1', reference: 'VR-1031', title: 'Extend framework contract by 6 months', category: 'Contract change', description: 'Requesting a 6-month extension of the current framework contract on the same terms.', status: 'Rejected', createdOn: daysAgo(21) },
  ]
}

function read(contactId: string): VendorRequest[] {
  const raw = localStorage.getItem(storageKey(contactId))
  if (raw) {
    try { return JSON.parse(raw) as VendorRequest[] } catch { /* corrupt sample cache: fall through and reseed */ }
  }
  const seeded = demo === 'empty' ? [] : sampleRequests()
  localStorage.setItem(storageKey(contactId), JSON.stringify(seeded))
  return seeded
}

export async function listMyRequests(contactId: string): Promise<VendorRequest[]> {
  await delay(700)
  if (demo === 'error') throw new Error('Sample error: the request service did not respond.')
  if (demo === 'empty') return []
  return read(contactId).sort((a, b) => b.createdOn.localeCompare(a.createdOn))
}

export async function createRequest(contactId: string, input: NewVendorRequest): Promise<VendorRequest> {
  await delay(600)
  if (Object.keys(validateRequest(input)).length) throw new Error('Some fields need attention.')
  const existing = read(contactId)
  const next = Math.max(1045, ...existing.map((r) => Number(r.reference.slice(3)) || 0)) + 1
  const created: VendorRequest = {
    id: crypto.randomUUID(),
    reference: `VR-${next}`,
    title: input.title.trim(),
    category: input.category as RequestCategory,
    description: input.description.trim(),
    status: 'Submitted',
    createdOn: new Date().toISOString(),
  }
  localStorage.setItem(storageKey(contactId), JSON.stringify([created, ...existing]))
  return created
}
