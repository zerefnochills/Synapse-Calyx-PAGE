import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { submitBrief } from '../src/app/api/contact/submit.ts'

const studio = JSON.parse(readFileSync('src/content/site.json'))
const messages = []
async function accept(message) {
  messages.push(message)
  return true
}
const inquiry = {
  email: 'sender@example.org',
  idea: 'Film for an exhibition',
  timeline: 'May',
  budget: 'Flexible',
  services: ['Motion'],
  website: '',
  id: crypto.randomUUID(),
}
function submit(fields = {}, transport = accept, headers = {}) {
  const body = JSON.stringify({ ...inquiry, ...fields })
  return submitBrief(
    new Request('http://localhost/api/contact', {
      method: 'POST',
      body,
      headers: {
        origin: 'http://localhost',
        'content-length': String(Buffer.byteLength(body)),
        'content-type': 'application/json',
        ...headers,
      },
    }),
    studio,
    transport,
  )
}
for (const invalid of [
  { website: 'https://example.org' },
  { email: 'bad' },
  { email: 'sender@example.org\r\nBcc: other@example.org' },
  { services: ['other'] },
  { idea: '  ' },
  { idea: 'a'.repeat(2001) },
  { timeline: 12 },
  { id: 'bad' },
]) {
  assert.equal((await submit(invalid)).status, 400)
}
assert.equal((await submit({}, accept, { origin: 'https://example.org' })).status, 403)
assert.equal((await submit({ idea: 'a'.repeat(12000) })).status, 413)
assert.equal((await submit({}, null)).status, 503)
assert.equal((await submit({}, async () => false)).status, 502)
const failed = await submit({}, async () => {
  throw new Error('internal detail')
})
assert.equal(failed.status, 502)
assert.doesNotMatch(await failed.text(), /internal detail/)
assert.equal(messages.length, 0)
const ok = await submit({ to: 'other@example.org' })
assert.deepEqual(await ok.json(), { ok: true })
assert.equal(messages[0].to, studio.email)
assert.equal(messages[0].from, studio.email)
assert.equal(messages[0].replyTo, inquiry.email)
assert.match(messages[0].text, /Motion.*May.*Flexible.*exhibition/s)
assert.equal((await submit()).status, 409)
assert.equal((await submit({ id: crypto.randomUUID(), services: [] })).status, 200)
assert.equal((await submit({ id: crypto.randomUUID() })).status, 429)
assert.equal(messages.length, 2)
console.log(
  'Contact validation, delivery, failure, retry, duplicate and rate checks passed with a simulated sender',
)
