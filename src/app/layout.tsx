import type { Metadata } from 'next'
import { site } from '@/content'
import '../tokens.css'
import './site.css'
import { Header } from './ui'

export const metadata: Metadata = {
  title: { default: site.name + ' — Independent creative studio', template: '%s — ' + site.name },
  description: site.intro,
  icons: { icon: '/brand/Synapse-Teal.svg' },
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body id="top">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header name={site.name} />
        {children}
      </body>
    </html>
  )
}
