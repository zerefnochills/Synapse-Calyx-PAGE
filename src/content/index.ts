export type Project = {
  title: string
  slug: string
  type: string
  discipline: string
  summary: string
  source: string
  size?: [number, number]
  detail?: string
  process?: string
  panels?: { file: string; alt: string; size?: [number, number] }[]
}
type Site = {
  name: string
  location: string
  timeZone: string
  intro: string
  action: string
  email: string | null
  socials: { name: string; url: string }[]
  services: { name: string; text: string }[]
  projects: Project[]
}

export const site: Site = JSON.parse(process.env.STUDIO_CONTENT!)
export function artwork(project: Project, file = project.source, width = 1440) {
  return process.env.NODE_ENV === 'development'
    ? '/preview/' + file + '?w=' + width
    : '/work/' + project.slug + '/' + file
}
