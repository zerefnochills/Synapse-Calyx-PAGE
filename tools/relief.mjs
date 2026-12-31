// Bake an object-space normal field for the GLB's planar front faces.
// Solve -Laplacian(u) = 1 with a fixed boundary on both Bezier outlines.
// sqrt(u) gives a convex section without a crease along the medial axis.
import { readFileSync } from 'node:fs'
import sharp from 'sharp'
const curves = JSON.parse(readFileSync('tools/curves.json'))
let field
let n = 32
for (; n <= 1024; n *= 2) {
  const point = ([x, y]) => [((1.05 + x) * n) / 2.1, ((1.05 - y) * n) / 2.1].join(' ')
  const path = curves
    .map(
      (c) =>
        'M' +
        point(c[0][0]) +
        c.map((segment) => 'C' + segment.slice(1).map(point).join(' ')).join('') +
        'Z',
    )
    .join('')
  const mask = await sharp(
    Buffer.from(
      `<svg width="${n}" height="${n}" xmlns="http://www.w3.org/2000/svg"><path d="${path}"/></svg>`,
    ),
  )
    .extractChannel('alpha')
    .raw()
    .toBuffer()
  const f = new Float32Array(n * n),
    indices = []
  for (let i = n; i < f.length - n; i++) {
    if (mask[i] < 1) continue
    indices.push(i)
    if (field) f[i] = 4 * field[((i % n) >> 1) + (((i / n) >> 1) * n) / 2]
  }
  for (let k = 0; k < 120; k++)
    for (const i of indices) {
      const sum = f[i - 1] + f[i + 1] + f[i - n] + f[i + n]
      const update = (sum + 1) / (4 + (1 - mask[i] / 255) * 2)
      f[i] += 1.64 * (update - f[i])
    }
  field = f
}
n /= 2
const normals = Buffer.alloc(3 * n * n)
const smooth = new Float32Array(field.length)
for (let i = 0; i < field.length; i++) smooth[i] = 1.43 * Math.sqrt(Math.max(0, field[i]))
// A small Gaussian kernel softens discretisation noise at grazing angles.
const temp = new Float32Array(smooth.length)
for (let pass = 0; pass < 10; pass++) {
  for (let i = n; i < smooth.length - n; i++)
    temp[i] = (smooth[i - 1] + 2 * smooth[i] + smooth[i + 1]) / 4
  for (let i = n; i < smooth.length - n; i++) smooth[i] = (temp[i - n] + 2 * temp[i] + temp[i + n]) / 4
}
for (let i = n; i < smooth.length - n; i++) {
  const x = (smooth[i - 1] - smooth[i + 1]) / 2,
    y = (smooth[i + n] - smooth[i - n]) / 2
  const scale = 127.5 / Math.hypot(1, x, y)
  normals[3 * i] = Math.round(127.5 + x * scale)
  normals[3 * i + 1] = Math.round(127.5 + y * scale)
  normals[3 * i + 2] = Math.round(127.5 + scale)
}
await sharp(normals, { raw: { width: n, height: n, channels: 3 } })
  .png()
  .toFile('public/models/relief.png')
