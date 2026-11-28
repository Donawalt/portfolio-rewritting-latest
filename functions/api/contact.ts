// Cloudflare Pages Function — POST /api/contact
// Pipeline (CLOUDFLARE-MIGRATION-PLAN.md §5.2):
//   1. Turnstile siteverify (skipped with a warning when TURNSTILE_SECRET_KEY is unset — dev fail-open)
//   2. Honeypot + time-trap
//   3. Shared validation (src/shared/contact.ts)
//   4. KV rate limit (5/hour per IP + 5/hour per email hash; skipped when the binding is absent)
//   5. Disposable-domain check
//   6. Dedup: GROQ count -> friendly 409, then createIfNotExists on a deterministic _id (race-free)
import { createClient } from '@sanity/client'
import {
  MIN_RENDER_DELAY_MS,
  hashEmail,
  isDisposableEmail,
  validateContactPayload,
  type BudgetRange,
  type ContactFormPayload,
  type PersonType,
} from '../../src/shared/contact'

interface Env {
  SANITY_WRITE_TOKEN?: string
  /** Legacy name still present in some env files. */
  SANITY_API_WRITE_TOKEN?: string
  SANITY_PROJECT_ID?: string
  SANITY_DATASET?: string
  SANITY_API_VERSION?: string
  PUBLIC_SANITY_PROJECT_ID?: string
  PUBLIC_SANITY_DATASET?: string
  PUBLIC_SANITY_API_VERSION?: string
  TURNSTILE_SECRET_KEY?: string
  RATE_LIMIT?: KVNamespace
}

const RATE_LIMIT_MAX = 5
const RATE_LIMIT_WINDOW_SECONDS = 3600
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

async function verifyTurnstile(env: Env, token: string | undefined, ip: string): Promise<boolean> {
  const secret = env.TURNSTILE_SECRET_KEY
  if (!secret) {
    console.warn('[contact] TURNSTILE_SECRET_KEY not set — skipping Turnstile (dev mode)')
    return true
  }
  if (!token) return false

  const body = new URLSearchParams({ secret, response: token })
  if (ip) body.set('remoteip', ip)

  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    })
    const data = (await res.json()) as { success?: boolean }
    return Boolean(data.success)
  } catch (error) {
    console.error('[contact] Turnstile siteverify failed:', error)
    return false
  }
}

/** Returns false when any key has hit the per-window limit. */
async function withinRateLimit(kv: KVNamespace | undefined, keys: string[]): Promise<boolean> {
  if (!kv) {
    console.warn('[contact] RATE_LIMIT KV binding not set — skipping rate limit (dev mode)')
    return true
  }

  const counts: number[] = []
  for (const key of keys) {
    const current = Number((await kv.get(key)) ?? '0')
    if (current >= RATE_LIMIT_MAX) return false
    counts.push(current)
  }

  await Promise.all(
    keys.map((key, index) =>
      kv.put(key, String(counts[index] + 1), { expirationTtl: RATE_LIMIT_WINDOW_SECONDS }),
    ),
  )
  return true
}

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const ip = request.headers.get('CF-Connecting-IP') || ''

  // --- Parse body ---
  let body: Record<string, unknown>
  try {
    body = (await request.json()) as Record<string, unknown>
  } catch {
    return json({ ok: false, code: 'invalid', message: 'Invalid request body.' }, 400)
  }

  const payload: ContactFormPayload = {
    firstname: str(body.firstname),
    lastname: str(body.lastname),
    email: str(body.email),
    personType: str(body.personType) as PersonType,
    budget: str(body.budget) as BudgetRange,
    message: str(body.message),
    turnstileToken: str(body.turnstileToken),
    website: str(body.website),
    renderedAt: typeof body.renderedAt === 'number' ? body.renderedAt : 0,
  }

  // --- 1. Turnstile ---
  if (!(await verifyTurnstile(env, payload.turnstileToken, ip))) {
    return json({ ok: false, code: 'forbidden', message: 'Bot check failed, please try again.' }, 403)
  }

  // --- 2. Honeypot + time-trap ---
  if (payload.website) {
    console.warn('[contact] honeypot triggered', { ip })
    return json({ ok: false, code: 'rejected', message: 'Submission rejected.' }, 400)
  }
  if (!payload.renderedAt || Date.now() - payload.renderedAt < MIN_RENDER_DELAY_MS) {
    console.warn('[contact] time-trap triggered', { ip })
    return json({ ok: false, code: 'too_fast', message: 'Submission rejected, please try again.' }, 400)
  }

  // --- 3. Shared validation (same rules as the Sanity schema) ---
  const validation = validateContactPayload(payload)
  if (!validation.ok) {
    return json(
      { ok: false, code: 'invalid', message: 'Some fields are invalid.', errors: validation.errors },
      400,
    )
  }

  const email = payload.email.trim().toLowerCase()
  const emailHash = await hashEmail(email)

  // --- 4. KV rate limit: 5/hour per IP + 5/hour per email hash ---
  if (!(await withinRateLimit(env.RATE_LIMIT, [`rate:ip:${ip || 'unknown'}`, `rate:email:${emailHash}`]))) {
    return json(
      { ok: false, code: 'rate_limited', message: 'Too many messages sent, please try again later.' },
      429,
    )
  }

  // --- 5. Disposable-domain check ---
  if (isDisposableEmail(email)) {
    return json(
      {
        ok: false,
        code: 'invalid',
        message: 'Some fields are invalid.',
        errors: { email: 'Please use a permanent email address.' },
      },
      400,
    )
  }

  // --- 6. Dedup + write to Sanity ---
  const writeToken = env.SANITY_WRITE_TOKEN || env.SANITY_API_WRITE_TOKEN
  const projectId = env.SANITY_PROJECT_ID || env.PUBLIC_SANITY_PROJECT_ID
  if (!writeToken || !projectId) {
    console.error('[contact] missing Sanity configuration (write token / project id)')
    return json({ ok: false, code: 'server_error', message: 'Service not configured.' }, 500)
  }

  const client = createClient({
    projectId,
    dataset: env.SANITY_DATASET || env.PUBLIC_SANITY_DATASET || 'production',
    apiVersion: env.SANITY_API_VERSION || env.PUBLIC_SANITY_API_VERSION || '2024-01-01',
    token: writeToken,
    useCdn: false,
  })

  try {
    const existing = await client.fetch<number>(
      'count(*[_type == "contactSubmission" && email == $email])',
      { email },
    )
    if (existing > 0) {
      return json(
        { ok: false, code: 'duplicate', message: "It looks like I've already heard from you — I'll be in touch soon." },
        409,
      )
    }

    await client.createIfNotExists(
      {
        _id: `contact-submission-${emailHash}`,
        _type: 'contactSubmission',
        firstname: payload.firstname.trim(),
        lastname: payload.lastname.trim(),
        email,
        personType: payload.personType,
        budget: payload.budget,
        message: payload.message.trim(),
        submittedAt: new Date().toISOString(),
        status: 'new',
      },
      { visibility: 'sync' },
    )
  } catch (error) {
    console.error('[contact] Sanity write failed:', error)
    return json({ ok: false, code: 'server_error', message: 'Could not save your message.' }, 500)
  }

  return json({ ok: true, message: "I've received your message and will get back to you soon." })
}
