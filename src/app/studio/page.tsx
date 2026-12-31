import { site } from '@/content'
import { Crop, Footer } from '../shared'
import { Arrow } from '../ui'
export const metadata = { title: 'Studio' }
export default function Studio() {
  return (
    <>
      <main id="main" className="inside">
        <h1>Studio</h1>
        <p className="statement">{site.intro}</p>
        {site.projects.length > 0 && (
          <div className="index process">
            {site.projects.map((p) => (
              <a key={p.slug} href={'/work/' + p.slug}>
                <Crop project={p} process />
                <p>
                  {p.title} &nbsp;/&nbsp; {p.discipline} <Arrow direction={-45} />
                </p>
              </a>
            ))}
          </div>
        )}
        <h2 className="meta">Services</h2>
        {site.services.map((s, i) => (
          <section key={s.name} className="row">
            <span className="meta">0{i + 1}</span>
            <h3>{s.name}</h3>
            <p>{s.text}</p>
          </section>
        ))}
      </main>
      <Footer />
    </>
  )
}
