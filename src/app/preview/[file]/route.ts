import { site } from '@/content'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

export async function GET(request: Request, { params }: RouteContext<'/preview/[file]'>) {
  if (process.env.NODE_ENV !== 'development') return new Response(null, { status: 404 })
  const { file } = await params
  const valid = site.projects.some(
    (p) => p.source === file || p.detail === file || p.panels?.some((panel) => panel.file === file),
  )
  if (!valid || !/^[\w-]+\.(png|jpg|webp)$/.test(file)) return new Response(null, { status: 404 })
  const width = Number(new URL(request.url).searchParams.get('w'))
  const input = await readFile(
    path.resolve(/* turbopackIgnore: true */ process.cwd(), 'private', 'work', file),
  )
  const data = await sharp(input)
    .resize({ width: [640, 960].includes(width) ? width : 1440, withoutEnlargement: true })
    .webp({ quality: 90 })
    .toBuffer()
  return new Response(new Uint8Array(data), {
    headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' },
  })
}
