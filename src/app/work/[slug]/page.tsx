import { site, artwork } from '@/content'
import { notFound } from 'next/navigation'
import { Arrow } from '../../ui'
import { Footer } from '../../shared'

type Props = PageProps<'/work/[slug]'>
async function project({ params }: Props) {
  const { slug } = await params
  return site.projects.find((p) => p.slug === slug) ?? notFound()
}
export async function generateMetadata(props: Props) {
  const p = await project(props)
  return { title: p.title, description: p.summary }
}
export default async function Case(props: Props) {
  const p = await project(props)
  const next = site.projects[(site.projects.indexOf(p) + 1) % site.projects.length]
  return (
    <>
      <main id="main" className="inside">
        <a className="meta" href="/work">
          <Arrow direction={180} /> All work
        </a>
        <h1>{p.title}</h1>
        <div className="info">
          <p>{p.summary}</p>
          <dl>
            <dt>Project</dt>
            <dd>{p.type}</dd>
            <dt>Scope</dt>
            <dd>{p.discipline}</dd>
            <dt>Credit</dt>
            <dd>{site.name}</dd>
          </dl>
        </div>
        {p.panels && (
          <p className="archive">
            Archived campaign artwork. Event dates and registration prompts are part of the original
            designs.
          </p>
        )}
        <div className="panels">
          <img
            src={artwork(p)}
            width={p.size?.[0]}
            height={p.size?.[1]}
            alt={p.title + ' — ' + p.discipline}
          />
          {p.panels?.map(({ file, alt, size }) => (
            <img
              key={file}
              loading="lazy"
              src={artwork(p, file)}
              width={size?.[0]}
              height={size?.[1]}
              alt={alt}
            />
          ))}
        </div>
        {next !== p && (
          <a className="next" href={'/work/' + next.slug}>
            <span className="meta">Next work</span>
            {next.title} <Arrow />
          </a>
        )}
      </main>
      <Footer />
    </>
  )
}
