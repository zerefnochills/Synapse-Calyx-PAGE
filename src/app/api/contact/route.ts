import { site } from '@/content'
import { submitBrief } from './submit'
import nodemailer from 'nodemailer'

export const runtime = 'nodejs'

export async function POST(request: Request) {
  const account = site.email
  const password = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '')
  return submitBrief(
    request,
    site,
    account && password
      ? async (message) => {
          const client = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 465,
            secure: true,
            auth: { user: account, pass: password },
            connectionTimeout: 8000,
            greetingTimeout: 8000,
            socketTimeout: 15000,
            disableFileAccess: true,
            disableUrlAccess: true,
          })
          const result = await client.sendMail(message)
          return result.accepted.includes(account)
        }
      : null,
  )
}
