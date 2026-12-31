import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CATEGORIES, type NewVendorRequest } from '../data/types.ts'
import { LIMITS, validateRequest, type FieldErrors } from '../data/validate.ts'

interface Props {
  onSubmit: (input: NewVendorRequest) => Promise<void>
  onCancel: () => void
}

const EMPTY: NewVendorRequest = { title: '', category: '', description: '' }
// Empty free-text fields follow the UI direction; typed text follows its own direction.
const adaptiveDir = (value: string) => (value ? 'auto' : document.documentElement.dir || 'ltr')

export default function RequestForm({ onSubmit, onCancel }: Props) {
  const [values, setValues] = useState(EMPTY)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const titleRef = useRef<HTMLInputElement>(null)
  const errorRef = useRef<HTMLDivElement>(null)

  useEffect(() => titleRef.current?.focus(), [])

  const set = (field: keyof NewVendorRequest) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }))
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }))
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSubmitError('')
    const found = validateRequest(values)
    setErrors(found)
    const first = (Object.keys(found) as (keyof NewVendorRequest)[])[0]
    if (first) {
      document.getElementById(`req-${first}`)?.focus()
      return
    }
    setSubmitting(true)
    try {
      await onSubmit(values) // parent closes the form on success
    } catch (err) {
      // input is kept so nothing the vendor typed is lost
      setSubmitError(err instanceof Error ? err.message : 'Something went wrong.')
      setSubmitting(false)
      requestAnimationFrame(() => errorRef.current?.focus())
    }
  }

  const describedBy = (field: keyof NewVendorRequest, hint?: string) =>
    [hint, errors[field] ? `req-${field}-error` : ''].filter(Boolean).join(' ') || undefined

  return (
    <form className="request-form" onSubmit={handleSubmit} noValidate aria-labelledby="new-request-heading" aria-busy={submitting}>
      <div className="request-form__head">
        <h2 id="new-request-heading">New request</h2>
        <p className="muted">All fields are required. You'll get a reference number as soon as you submit.</p>
      </div>

      {submitError && (
        <div className="alert alert--error" role="alert" tabIndex={-1} ref={errorRef}>
          <strong>Your request wasn't sent.</strong> {submitError} Your answers are still here, so you can try again.
        </div>
      )}

      <div className="field">
        <label htmlFor="req-title">Title</label>
        <input
          id="req-title" ref={titleRef} name="title" type="text" autoComplete="off"
          value={values.title} onChange={set('title')} dir={adaptiveDir(values.title)}
          maxLength={LIMITS.titleMax + 20} aria-invalid={!!errors.title} aria-describedby={describedBy('title', 'req-title-hint')}
        />
        <p id="req-title-hint" className="field__hint">A short summary, e.g. "Invoice INV-2207 still unpaid".</p>
        {errors.title && <p id="req-title-error" className="field__error">{errors.title}</p>}
      </div>

      <div className="field">
        <label htmlFor="req-category">Category</label>
        <select
          id="req-category" name="category" value={values.category} onChange={set('category')}
          aria-invalid={!!errors.category} aria-describedby={describedBy('category')}
        >
          <option value="">Choose a category</option>
          {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        {errors.category && <p id="req-category-error" className="field__error">{errors.category}</p>}
      </div>

      <div className="field">
        <label htmlFor="req-description">Description</label>
        <textarea
          id="req-description" name="description" rows={5}
          value={values.description} onChange={set('description')} dir={adaptiveDir(values.description)}
          aria-invalid={!!errors.description} aria-describedby={describedBy('description', 'req-description-hint')}
        />
        <p id="req-description-hint" className="field__hint">
          Include order or invoice numbers if you have them. {values.description.trim().length}/{LIMITS.descriptionMax}
        </p>
        {errors.description && <p id="req-description-error" className="field__error">{errors.description}</p>}
      </div>

      <div className="request-form__actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? <><span className="spinner" aria-hidden="true" /> Submitting…</> : 'Submit request'}
        </button>
        <button type="button" className="btn btn-quiet" onClick={onCancel} disabled={submitting}>Cancel</button>
      </div>
    </form>
  )
}
