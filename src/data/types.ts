export const STATUSES = ['Submitted', 'In review', 'Approved', 'Rejected'] as const
export type RequestStatus = (typeof STATUSES)[number]

export const CATEGORIES = [
  'Purchase order',
  'Invoice and payment',
  'Delivery and logistics',
  'Contract change',
  'Account details',
  'Other',
] as const
export type RequestCategory = (typeof CATEGORIES)[number]

export interface VendorRequest {
  id: string
  reference: string
  title: string
  category: RequestCategory
  description: string
  status: RequestStatus
  createdOn: string // ISO date
}

export interface NewVendorRequest {
  title: string
  category: string
  description: string
}

export interface PortalUser {
  contactId: string
  displayName: string
}
