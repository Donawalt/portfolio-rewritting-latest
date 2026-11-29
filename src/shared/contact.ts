// Shared contact-form types, constants and validation.
// Single source of truth imported by:
//  - the React contact form (browser)
//  - the Cloudflare Pages Function functions/api/contact.ts (Workers runtime)
// The Sanity schema (schemas/documents/contactSubmission.js in portfolio-freelance-sanity)
// must keep its personType/budget lists byte-for-byte equal to the consts below.

export const PERSON_TYPES = ['Individual', 'Agency', 'Startup'] as const

export const BUDGET_RANGES = [
  'Under $5,000',
  '$5,000 – $10,000',
  '$10,000 – $25,000',
  '$25,000+',
  "Not sure / Let's discuss",
] as const

export type PersonType = (typeof PERSON_TYPES)[number]
export type BudgetRange = (typeof BUDGET_RANGES)[number]

/** Field max lengths — mirrored by validation rules in the Sanity schema. */
export const LIMITS = {
  firstname: 100,
  lastname: 100,
  email: 254,
  message: 5000,
} as const

/** Submissions faster than this are rejected as bots (time-trap). */
export const MIN_RENDER_DELAY_MS = 2000

export interface ContactFormPayload {
  firstname: string
  lastname: string
  email: string
  personType: PersonType
  budget: BudgetRange
  message: string
  /** Honeypot — must be empty. Client-only, never stored. */
  website?: string
  /** Cloudflare Turnstile token. Client-only, never stored. */
  turnstileToken?: string
  /** Epoch ms when the form was rendered. Client-only, never stored. */
  renderedAt?: number
}

export type ValidationResult = { ok: true; errors: null } | { ok: false; errors: Record<string, string> }

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

const DISPOSABLE_DOMAINS = [
  'mailinator.com',
  'guerrillamail.com',
  '10minutemail.com',
  'tempmail.com',
  'temp-mail.org',
  'tempmail.io',
  'yopmail.com',
  'trashmail.com',
  'sharklasers.com',
  'throwawaymail.com',
  'getnada.com',
  'maildrop.cc',
  'dispostable.com',
  'fakeinbox.com',
  'mailnesia.com',
]

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split('@')[1] || ''
  return DISPOSABLE_DOMAINS.includes(domain)
}

/** SHA-256 hex digest of the normalized email — same API in browser and Workers. */
export async function hashEmail(email: string): Promise<string> {
  const data = new TextEncoder().encode(email.trim().toLowerCase())
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

export function validateContactPayload(data: Partial<ContactFormPayload>): ValidationResult {
  const errors: Record<string, string> = {}

  const firstname = (data.firstname || '').trim()
  const lastname = (data.lastname || '').trim()
  const email = (data.email || '').trim()
  const personType = data.personType || ''
  const budget = data.budget || ''
  const message = (data.message || '').trim()

  if (!firstname) errors.firstname = 'First name is required.'
  else if (firstname.length > LIMITS.firstname) errors.firstname = `First name must be under ${LIMITS.firstname} characters.`

  if (!lastname) errors.lastname = 'Last name is required.'
  else if (lastname.length > LIMITS.lastname) errors.lastname = `Last name must be under ${LIMITS.lastname} characters.`

  if (!email) errors.email = 'Email is required.'
  else if (!EMAIL_RE.test(email)) errors.email = 'Please enter a valid email address.'
  else if (email.length > LIMITS.email) errors.email = 'Email address is too long.'

  if (!PERSON_TYPES.includes(personType as PersonType)) errors.personType = 'Please select who you are.'
  if (!BUDGET_RANGES.includes(budget as BudgetRange)) errors.budget = 'Please select a project budget range.'

  if (!message) errors.message = 'Message is required.'
  else if (message.length > LIMITS.message) errors.message = `Message must be under ${LIMITS.message} characters.`

  return Object.keys(errors).length === 0 ? { ok: true, errors: null } : { ok: false, errors }
}
