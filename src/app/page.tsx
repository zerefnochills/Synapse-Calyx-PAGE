import { site } from '@/content'
import { Canvas } from './motion/Canvas'
import { Arrow, Clock } from './ui'
import { Crop, ContactLink, Footer } from './shared'
import { Services, MotionToggle } from './services'
import s from './story.module.css'

export default function Home() {
  const projects = site.projects.slice(0, 2)
  return (
    <>
      <main className={s.story} id="main">
        <Canvas />
        <div className={s.opening}>
          <div className={s.lead}>
            <section className={s.hero}>
              <img className={s.poster} alt="" src="/brand/Synapse-Carbon.svg" />
              <div className={s.intro}>
                <h1>{site.intro}</h1>
                <ContactLink />
              </div>
              <a className={s.scroll} href="#services">
                <Arrow direction={90} /> Scroll to explore
              </a>
              <aside className={s.preview}>
                <div>
                  {projects.length > 0 && (
                    <a href="/work">
                      Selected work <Arrow direction={-45} />
                    </a>
                  )}
                  <Clock zone={site.timeZone} />
                </div>
                {projects.length > 0 && (
                  <div className={s.thumbs}>
                    {projects.map((p) => (
                      <a key={p.slug} href={'/work/' + p.slug}>
                        <Crop project={p} small />
                        {p.title} <Arrow direction={-45} />
                      </a>
                    ))}
                  </div>
                )}
              </aside>
            </section>
            <Services services={site.services} />
            <MotionToggle label="visor motion" />
          </div>
          <span tabIndex={-1} id="services" className={s.anchor} />
        </div>
        <section className={s.track}>
          <div className={s.stage}>
            <div className={s.selection}>
              <MotionToggle label="work strip and walk" />
              <div className={s.band}>
                <span aria-hidden="true">Selected work</span>
                <h2>Selected work</h2>
                <span aria-hidden="true">Selected work</span>
                <span aria-hidden="true">Selected work</span>
              </div>
              <img className={s.flat} src="/brand/Synapse-Teal.svg" alt="" />
              <div className={s.shadow} />
            </div>
            {!!projects.length && (
              <div className={s.gallery}>
                {projects.map((p) => (
                  <a key={p.slug} href={'/work/' + p.slug}>
                    <Crop project={p} process />
                    <span>
                      {p.title} &nbsp;/&nbsp; {p.discipline} <Arrow direction={-45} />
                    </span>
                  </a>
                ))}
              </div>
            )}
            <a href="/work" className={s.view + ' cta'}>
              View work <Arrow direction={-45} />
            </a>
            <div className={s.end} data-dark="">
              <p>
                Every connection
                <br /> begins with a thought.
              </p>
              <img alt="" src="/brand/Synapse-Electric.svg" />
            </div>
          </div>
        </section>
      </main>
      <Footer home />
    </>
  )
}
