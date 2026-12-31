import { readFileSync } from 'node:fs'
import nodemailer from 'nodemailer'

const { email } = JSON.parse(readFileSync('src/content/site.json', 'utf8'))
const password = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '')
if (!email || !password) {
  console.error(
    'Mail is inactive. Set the studio email in site.json and GMAIL_APP_PASSWORD in .env.local.',
  )
  process.exitCode = 1
} else {
  const client = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: email, pass: password },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
  })
  try {
    await client.verify()
    console.log('Gmail accepted the studio sign-in. No message was sent.')
  } catch (error) {
    console.error(
      error.code === 'EAUTH'
        ? 'Gmail refused the sign-in. Check the studio account and its app password.'
        : 'Could not connect to Gmail. Check network access to smtp.gmail.com on port 465.',
    )
    process.exitCode = 1
  } finally {
    client.close()
  }
}
