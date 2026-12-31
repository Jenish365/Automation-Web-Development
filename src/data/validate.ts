import { CATEGORIES, type NewVendorRequest } from './types.ts'

export const LIMITS = { titleMin: 5, titleMax: 100, descriptionMin: 10, descriptionMax: 2000 }

export type FieldErrors = Partial<Record<keyof NewVendorRequest, string>>

export function validateRequest(input: NewVendorRequest): FieldErrors {
  const errors: FieldErrors = {}
  const title = input.title.trim()
  const description = input.description.trim()

  if (!title) errors.title = 'Enter a title for your request.'
  else if (title.length < LIMITS.titleMin) errors.title = `Use at least ${LIMITS.titleMin} characters in the title.`
  else if (title.length > LIMITS.titleMax) errors.title = `Keep the title to ${LIMITS.titleMax} characters or fewer.`

  if (!(CATEGORIES as readonly string[]).includes(input.category)) errors.category = 'Choose a category.'

  if (!description) errors.description = 'Describe what you need.'
  else if (description.length < LIMITS.descriptionMin) errors.description = `Add a little more detail (at least ${LIMITS.descriptionMin} characters).`
  else if (description.length > LIMITS.descriptionMax) errors.description = `Keep the description to ${LIMITS.descriptionMax} characters or fewer.`

  return errors
}
