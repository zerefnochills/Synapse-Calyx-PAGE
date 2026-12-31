type Studio = { name: string; email: string | null; services: { name: string }[] }
type Message = { from: string; to: string; replyTo: string; subject: string; text: string }
const maxSize = 12_000
const failures = (status: number, error: string) => Response.json({ error }, { status })
const busy = () => failures(429, 'Please wait a few minutes before sending another inquiry.')
const invalid = () => failures(400, 'Check your email address and project details, then try again.')
const attempts = new Map<string, number[]>()
const sent = new Map<string, number>()

// Per-process burst guard. Keep only the most recent ten minutes of attempts.
function allowed(key: string, max: number) {
  const now = Date.now()
  for (const [id, times] of attempts) if (times.at(-1)! < now - 600000) attempts.delete(id)
  const recent = (attempts.get(key) || []).filter((time) => time > now - 600000)
  if (recent.length >= max || attempts.size >= 1000) return false
  attempts.set(key, [...recent, now])
  return true
}

export async function submitBrief(
  request: Request,
  studio: Studio,
  send: ((message: Message) => Promise<boolean>) | null,
) {
  const site = request.headers.get('sec-fetch-site')
  const origin = request.headers.get('origin')
  let sameOrigin = false
  try {
    sameOrigin =
      !!origin && new URL(origin).host === (request.headers.get('host') || new URL(request.url).host)
  } catch {}
  if ((site && site !== 'same-origin') || !sameOrigin)
    return failures(403, 'Open this form on the studio website.')
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return invalid()
  const length = Number(request.headers.get('content-length'))
  if (!length || length > maxSize) return failures(413, 'Please shorten your message.')
  const input = await request.json().catch(() => null)
  if (!input || typeof input !== 'object' || input.website || !Array.isArray(input.services))
    return invalid()
  const { email, idea, budget, timeline, services, id } = input
  if (
    typeof email !== 'string' ||
    email.length > 254 ||
    !/^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email) ||
    typeof idea !== 'string' ||
    !idea.trim() ||
    idea.length > 2000 ||
    [budget, timeline].some((f) => typeof f !== 'string' || f.length > 80) ||
    typeof id !== 'string' ||
    !/^[a-f0-9-]{36}$/i.test(id) ||
    services.length > studio.services.length ||
    services.some((s: unknown) => !studio.services.some((v) => v.name === s))
  )
    return invalid()
  if (!studio.email || !send)
    return failures(
      503,
      'Sending is unavailable. Your details are still here. You can copy your brief or try again later.',
    )
  for (const [key, expiry] of sent) if (expiry < Date.now()) sent.delete(key)
  if (sent.has(id)) return failures(409, 'This inquiry has already been submitted.')
  if (!allowed('global', 60) || !allowed('reply:' + email.toLowerCase(), 4)) return busy()
  sent.set(id, Date.now() + 600000)
  const topic = services.join(', ') || 'General inquiry'
  try {
    if (
      await send({
        from: studio.email,
        to: studio.email,
        replyTo: email,
        subject: studio.name + ' project inquiry — ' + topic,
        text: [
          'New project inquiry',
          'From: ' + email,
          'Services: ' + topic,
          'Timeline: ' + (timeline.trim() || 'Open'),
          'Budget: ' + (budget.trim() || 'Open'),
          '',
          'Project details',
          idea.trim(),
        ].join('\n'),
      })
    )
      return Response.json({ ok: true })
  } catch {
    /* Avoid returning provider errors or client details. */
  }
  sent.delete(id)
  return failures(502, 'We couldn’t confirm delivery. Please try again or copy your brief.')
}
