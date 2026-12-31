import { site, artwork, type Project } from '@/content'
import { Arrow, Brief } from './ui'

export function ContactLink() {
  return (
    <a href="/#contact" className="cta">
      {site.action}
      <Arrow direction={-45} />
    </a>
  )
}

export function Crop({
  project,
  small = false,
  process = false,
}: {
  project: Project
  small?: boolean
  process?: boolean
}) {
  const study = process && project.panels?.find((panel) => panel.file === project.process)
  return (
    <div className={'crop' + (study ? ' study' : project.detail ? ' detail' : '')}>
      <img
        src={artwork(project, study ? study.file : project.detail, small ? 640 : 1440)}
        alt=""
        loading={small ? 'eager' : 'lazy'}
      />
    </div>
  )
}

export function Footer({ home = false }: { home?: boolean }) {
  return (
    <footer id={home ? 'contact' : undefined} data-dark="">
      {home ? (
        <Brief
          title={site.action}
          studio={site.name}
          email={site.email}
          services={site.services.map((s) => s.name)}
        />
      ) : (
        <h2>
          <ContactLink />
        </h2>
      )}
      <div className="base">
        <span>© {site.name}</span>
        <nav aria-label="Footer">
          <a href="/">Home</a>
          <a href="/work">Work</a>
          <a href="/studio">Studio</a>
          {site.socials.map((s) => (
            <a key={s.url} href={s.url}>
              {s.name}
            </a>
          ))}
        </nav>
        <a href="#top">
          Back to top <Arrow direction={-90} />
        </a>
      </div>
    </footer>
  )
}
