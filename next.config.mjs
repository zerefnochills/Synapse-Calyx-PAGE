import { readFileSync, existsSync } from 'node:fs'
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js'

// Strip candidates before compilation, including from the server bundle.
export default function config(phase) {
  const dev = phase === PHASE_DEVELOPMENT_SERVER
  const site = JSON.parse(readFileSync('src/content/site.json', 'utf8'))
  site.projects = site.projects.filter((p) => {
    if (!p.source || !/^[a-z0-9-]+$/.test(p.slug)) return false
    const files = [p.source, p.detail, ...(p.panels || []).map((item) => item.file)].filter(Boolean)
    return (
      (dev || p.approved === true) &&
      files.every(
        (name) =>
          /^[\w-]+\.(png|jpg|webp)$/.test(name) &&
          existsSync(dev ? 'private/work/' + name : 'public/work/' + p.slug + '/' + name),
      )
    )
  })
  return {
    agentRules: false,
    experimental: { agentUpgrade: false },
    devIndicators: false,
    env: { STUDIO_CONTENT: JSON.stringify(site) },
    outputFileTracingExcludes: { '/*': ['./private/**/*', './prototype/**/*', './test-results/**/*'] },
  }
}

