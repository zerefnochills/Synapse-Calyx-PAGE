import { site } from '@/content'
import { Crop, Footer, ContactLink } from '../shared'
import { Arrow } from '../ui'
export const metadata = { title: 'Work' }
export default function Work() {
  return (
    <>
      <main id="main" className="inside">
        <h1>Selected work</h1>
        <div className="index">
          {site.projects.map((p) => (
            <a key={p.slug} href={'/work/' + p.slug}>
              <Crop project={p} />
              <h2>
                {p.title} <Arrow direction={-45} />
              </h2>
              <p>
                {p.type} &nbsp;/&nbsp; {p.discipline}
              </p>
            </a>
          ))}
          {!site.projects.length && (
            <div>
              <p>Project stories are being prepared for publication.</p>
              <ContactLink />
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  )
}
