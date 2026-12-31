import * as T from 'three'

// Dimensions are local to a 2.14-unit runway figure with the floor at y = 0.
type Section = [height: number, width: number, depth: number, offset?: number]
type Shape = (v: T.Vector3, angle: number, t: number) => void

// Interpolated cross sections give both the mask and the tailoring continuous normals.
function loft(
  rows: Section[],
  bend?: Shape,
  segments = 44,
  steps = 28,
  opening?: (t: number) => number,
) {
  const points = rows.map(([y, w, d, z]) => new T.Vector4(y, w, d, z || 0))
  const vertices: number[] = [],
    faces: number[] = []
  const temp = new T.Vector3()
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      u = t * (rows.length - 1),
      m = Math.min(rows.length - 2, Math.floor(u)),
      f = u - m
    const A = points[Math.max(0, m - 1)],
      B = points[m],
      C = points[m + 1],
      D = points[Math.min(rows.length - 1, m + 2)]
    const interpolate = (key: 'x' | 'y' | 'z' | 'w') =>
      T.MathUtils.lerp(B[key], C[key], f) +
      0.5 * f * (1 - f) * ((1 - f) * (2 * B[key] - A[key] - C[key]) + f * (2 * C[key] - B[key] - D[key]))
    const y = interpolate('x'),
      w = interpolate('y'),
      d = interpolate('z'),
      offset = interpolate('w')
    for (let j = 0; j < segments; j++) {
      const gap = opening?.(t) ?? 0
      const a = gap + (j / (opening ? segments - 1 : segments)) * (Math.PI * 2 - 2 * gap)
      temp.set(w * Math.sin(a), y, d * Math.cos(a) + offset)
      bend?.(temp, a, t)
      vertices.push(...temp.toArray())
      if (i < steps && (!opening || j < segments - 1)) {
        const k = i * segments + j,
          l = i * segments + ((j + 1) % segments)
        faces.push(k, l, k + segments, l, l + segments, k + segments)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}
function pivot(parent: T.Object3D, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  g.position.set(x, y, z)
  parent.add(g)
  return g
}

export function createFigure(environment: T.Texture) {
  const actor = new T.Group()
  const materials = new Set<T.MeshStandardMaterial>()
  function finish(color: number, metalness: number, roughness: number, intensity: number) {
    const mat = new T.MeshStandardMaterial({
      color,
      metalness,
      roughness,
      envMap: environment,
      envMapIntensity: intensity,
      side: T.DoubleSide,
    })
    materials.add(mat)
    return mat
  }
  const chrome = finish(0x84888b, 1, 0.165, 0.4)
  const brushed = finish(0xb4b6b5, 0.92, 0.445, 0.38)
  const black = finish(0x242728, 0.78, 0.245, 0.48)
  const weave = finish(0x172327, 0.3, 0.7, 0.38)
  const silk = finish(0x00645f, 0.35, 0.51, 0.47)
  const lapel = finish(0x0c3031, 0.55, 0.33, 0.42)
  const edge = finish(0x00d6bc, 0.43, 0.28, 0.5)
  edge.emissive.set(0x007a6e)
  const mesh = (
    parent: T.Object3D,
    geometry: T.BufferGeometry,
    material: T.MeshStandardMaterial,
    x = 0,
    y = 0,
    z = 0,
  ) => {
    const item = new T.Mesh(geometry, material)
    parent.add(item)
    item.position.set(x, y, z)
    return item
  }
  function oval(
    parent: T.Object3D,
    mat: T.MeshStandardMaterial,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
  ) {
    const o = mesh(parent, new T.SphereGeometry(1, 24, 18), mat, x, y, z)
    o.scale.set(w, h, d)
    return o
  }
  function piping(parent: T.Object3D, mat: T.MeshStandardMaterial, coords: number[][], radius: number) {
    const path = new T.CatmullRomCurve3(coords.map(([x, y, z]) => new T.Vector3(x, y, z)))
    return mesh(parent, new T.TubeGeometry(path, 32, radius, 6, false), mat)
  }
  const body = pivot(actor, 0, 1.04)
  const torso = pivot(body)
  const head = pivot(torso, 0, 0.944)
  const face = pivot(head)
  // Brow, cheekbones, a continuous nose bridge and a sealed chin.
  mesh(
    face,
    loft(
      [
        [-0.143, 0.003, 0.003, 0.056],
        [-0.14, 0.033, 0.033, 0.05],
        [-0.129, 0.055, 0.063, 0.032],
        [-0.106, 0.076, 0.085, 0.012],
        [-0.074, 0.087, 0.096, 0.004],
        [-0.028, 0.102, 0.109, -0.003],
        [0.015, 0.106, 0.118, -0.009],
        [0.063, 0.104, 0.12, -0.011],
        [0.101, 0.09, 0.103, -0.012],
        [0.132, 0.065, 0.078, -0.015],
        [0.149, 0.036, 0.046, -0.016],
        [0.155, 0.001, 0.001, -0.016],
      ],
      (v, a) => {
        if (Math.cos(a) <= 0) return
        const { x, y } = v
        const curve = (u: number, w: number) => Math.exp((-u * u) / (w * w))
        const center = curve(x, 0.016)
        const nose =
          0.031 * center * curve(y + 0.031, 0.042) + 0.008 * curve(x, 0.027) * curve(y + 0.052, 0.012)
        const cheek = 0.014 * curve(Math.abs(x) - 0.058, 0.026) * curve(y + 0.045, 0.026)
        const chin = 0.009 * curve(x, 0.041) * curve(y + 0.112, 0.022)
        const mouth = -0.0015 * curve(x, 0.035) * curve(y + 0.087, 0.007)
        v.z += (nose + cheek + chin + mouth) * Math.cos(a)
      },
      112,
      96,
    ),
    chrome,
  )
  for (const side of [-1, 1]) {
    oval(face, black, 0.104 * side, -0.014, -0.009, 0.013, 0.034, 0.026)
    oval(face, brushed, 0.112 * side, -0.012, -0.009, 0.009, 0.026, 0.021)
    oval(face, lapel, 0.118 * side, -0.012, -0.009, 0.005, 0.019, 0.015)
  }
  // Rounded faceplate rolled around the temples. Subdivide the flat cap before bending it.
  function visor(
    width: number,
    height: number,
    radius: number,
    depth: number,
    mat: T.MeshStandardMaterial,
    y: number,
  ) {
    const pos: number[] = [],
      indices: number[] = []
    const n = 100
    for (let i = 0; i <= n; i++) {
      const x = width * Math.sin(Math.PI * (i / n - 0.5))
      const corner = Math.max(0, Math.abs(x) - width + radius)
      const h = height - radius + Math.sqrt(Math.max(0, radius * radius - corner * corner))
      const angle = x / 0.134
      const bevel = Math.min(height * 0.42, 0.0026)
      for (const [dy, d] of [
        [-h + 0.002, depth - 0.009],
        [-h, depth - bevel],
        [-h + 0.0007, depth - 0.0007],
        [-h + 0.0025, depth],
        [0, depth + 0.001],
        [h - 0.0025, depth],
        [h - 0.0007, depth - 0.0007],
        [h, depth - bevel],
        [h - 0.002, depth - 0.009],
      ]) {
        pos.push(Math.sin(angle) * d, y + dy + 0.003 * Math.cos(angle * 2), Math.cos(angle) * d + 0.008)
      }
      if (i < n)
        for (let j = 0; j < 8; j++) {
          const k = i * 9 + j
          indices.push(k, k + 9, k + 1, k + 9, k + 10, k + 1)
        }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    mesh(face, g, mat)
  }
  visor(0.207, 0.045, 0.018, 0.135, black, 0.008)
  visor(0.204, 0.041, 0.016, 0.14, brushed, 0.009)
  visor(0.185, 0.003, 0.002, 0.141, edge, -0.031)
  // A small two-curve insignia is set into the metal.
  const emblem = new T.TextureLoader().load('/brand/Synapse-Carbon.svg')
  const seal = new T.MeshBasicMaterial({
    map: emblem,
    transparent: true,
    opacity: 0.74,
    depthWrite: false,
  })
  const logo = new T.Mesh(new T.PlaneGeometry(0.025, 0.029), seal)
  logo.position.set(0, 0.013, 0.1505)
  face.add(logo)
  mesh(
    torso,
    loft([
      [0.59, 0.101, 0.098],
      [0.71, 0.067, 0.068],
      [0.82, 0.064, 0.065],
      [0.93, 0.068, 0.07],
    ]),
    black,
  )
  mesh(
    torso,
    loft([
      [0.09, 0.2, 0.14],
      [0.25, 0.165, 0.119],
      [0.5, 0.246, 0.146],
      [0.635, 0.276, 0.127],
      [0.69, 0.12, 0.102],
      [0.72, 0.01, 0.01],
    ]),
    weave,
  )
  mesh(
    torso,
    loft([
      [0.59, 0.12, 0.11],
      [0.705, 0.099, 0.085],
      [0.785, 0.09, 0.088],
      [0.788, 0.076, 0.074],
    ]),
    lapel,
  )

  const legs: T.Group[] = [],
    shins: T.Group[] = [],
    feet: T.Group[] = [],
    arms: T.Group[] = [],
    elbows: T.Group[] = []
  for (const sign of [-1, 1]) {
    const thigh = pivot(body, sign * 0.105, 0)
    const shin = pivot(thigh, 0, -0.486)
    const foot = pivot(shin, 0, -0.468)
    legs.push(thigh)
    shins.push(shin)
    feet.push(foot)
    const crease: Shape = (v, a, t) => {
      v.z += Math.cos(a) * (0.004 * Math.sin(a * 9 + t) + 0.005 * Math.sin(5 * t + a * 4))
    }
    mesh(
      thigh,
      loft(
        [
          [-0.54, 0.096, 0.09],
          [-0.415, 0.108, 0.112],
          [-0.2, 0.122, 0.13],
          [0.03, 0.119, 0.128],
          [0.109, 0.07, 0.081],
        ],
        crease,
      ),
      weave,
    )
    mesh(
      shin,
      loft(
        [
          [-0.478, 0.116, 0.112],
          [-0.46, 0.12, 0.115],
          [-0.15, 0.095, 0.09],
          [0.04, 0.11, 0.115],
          [0.076, 0.093, 0.1],
        ],
        crease,
      ),
      weave,
    )
    mesh(
      foot,
      loft([
        [-0.085, 0.072, 0.137, 0.054],
        [-0.075, 0.08, 0.151, 0.066],
        [-0.04, 0.079, 0.142, 0.061],
        [0.003, 0.066, 0.086],
        [0.096, 0.06, 0.069],
        [0.106, 0.05, 0.058],
      ]),
      black,
    )
    mesh(
      foot,
      loft([
        [-0.086, 0.073, 0.141, 0.063],
        [-0.076, 0.081, 0.153, 0.066],
        [-0.065, 0.081, 0.153, 0.066],
      ]),
      lapel,
    )
    const shoulder = pivot(torso, sign * 0.287, 0.59)
    arms.push(shoulder)
    const elbow = pivot(shoulder, sign * 0.065, -0.341)
    elbows.push(elbow)
    mesh(
      shoulder,
      loft(
        [
          [-0.375, 0.071, 0.086],
          [-0.27, 0.085, 0.097],
          [-0.085, 0.11, 0.123],
          [0.026, 0.12, 0.14],
          [0.095, 0.09, 0.092],
          [0.1, 0.002, 0.003],
        ],
        (v, a, t) => {
          v.x += sign * (0.062 * (1 - t) + 0.04 * t * t)
          v.y += sign * v.x * 0.43
          v.z += 0.006 * Math.sin(a * 6 + t * 5)
        },
      ),
      silk,
    )
    mesh(
      elbow,
      loft(
        [
          [-0.294, 0.078, 0.092],
          [-0.263, 0.086, 0.103],
          [-0.08, 0.071, 0.087],
          [0.036, 0.08, 0.086],
          [0.06, 0.046, 0.05],
        ],
        crease,
      ),
      silk,
    )
    mesh(
      elbow,
      loft([
        [-0.309, 0.062, 0.072],
        [-0.29, 0.078, 0.092],
        [-0.269, 0.082, 0.095],
      ]),
      lapel,
    )
    oval(elbow, black, 0, -0.352, 0, 0.044, 0.079, 0.054)
    for (let k = 0; k < 4; k++)
      oval(
        elbow,
        black,
        -sign * 0.007,
        -0.416 + 0.004 * Math.abs(k - 1),
        0.036 - k * 0.022,
        0.012,
        0.046 - 0.004 * Math.abs(k - 1),
        0.013,
      )
    oval(elbow, black, -sign * 0.036, -0.375, 0.039, 0.016, 0.045, 0.02).rotation.x = -0.44
    // Cut the lapel along a curved diagonal, leaving an open V over the shirt.
    const panel = new T.PlaneGeometry(1, 1, 12, 30)
    const attr = panel.attributes.position
    const outer: number[][] = []
    for (let i = 0; i < attr.count; i++) {
      const t = attr.getY(i) + 0.5,
        u = attr.getX(i) + 0.5
      const x = sign * (0.013 + 0.103 * t ** 1.6 + u * (0.09 + 0.063 * Math.sin(t * Math.PI)))
      const y = 0.187 + 0.531 * t + 0.03 * u
      const z = 0.172 + 0.026 * Math.sin(t * Math.PI) - 0.035 * u - 0.065 * t ** 6
      attr.setXYZ(i, x, y, z)
      if (u === 0) outer.push([x, y, z])
    }
    panel.computeVertexNormals()
    mesh(torso, panel, lapel)
    piping(torso, sign === 1 ? edge : chrome, outer, 0.0027)
  }
  // Pleated graphite-teal overcoat with a flared hem and a split front.
  const coat = loft(
    [
      [-0.646, 0.332, 0.264],
      [-0.59, 0.327, 0.263],
      [-0.08, 0.268, 0.222],
      [0.134, 0.189, 0.148],
      [0.26, 0.188, 0.139],
      [0.5, 0.252, 0.148],
      [0.63, 0.355, 0.145],
      [0.71, 0.36, 0.132],
      [0.754, 0.094, 0.096],
    ],
    (v, a, t) => {
      const flare = Math.max(0, 1 - t * 1.52)
      const pleat = 0.011 * Math.cos(19 * a + 0.48 * t) * (0.18 + flare)
      v.x += pleat * Math.sin(a)
      v.z += pleat * Math.cos(a)
      v.y += 0.052 * flare * Math.sin(a + 0.9) + 0.12 * v.x * t ** 5
      v.y += 0.117 * t ** 6 * Math.abs(Math.sin(a))
    },
    121,
    56,
    (t) =>
      0.06 + 0.88 * (1 - T.MathUtils.smoothstep(t, 0, 0.39)) + 0.71 * T.MathUtils.smoothstep(t, 0.41, 1),
  )
  const cloth = mesh(torso, coat, silk)
  const original = coat.attributes.position.array.slice()
  mesh(
    torso,
    loft([
      [0.096, 0.206, 0.17],
      [0.097, 0.223, 0.186],
      [0.105, 0.221, 0.187],
      [0.162, 0.207, 0.18],
      [0.168, 0.204, 0.177],
      [0.17, 0.181, 0.16],
    ]),
    lapel,
  )
  function pose(phase: number, blend = 0, freeze = phase) {
    const a = phase * Math.PI * 2
    const end = freeze * Math.PI * 2
    const stride = T.MathUtils.lerp(Math.sin(a), Math.sin(end), blend)
    const sway = T.MathUtils.lerp(Math.cos(a), Math.cos(end), blend)
    body.position.y = 1.04 - 0.03 * stride * stride
    body.position.x = 0.018 * sway
    torso.rotation.y = 0.126 * stride
    torso.rotation.z = -0.024 * sway
    head.rotation.set(-0.025 + 0.021 * (1 - 2 * stride * stride), -0.092 * stride, 0.024 * sway)
    for (let i = 0; i < 2; i++) {
      const sign = i ? 1 : -1
      // Solve thigh and knee angles to plant the stance foot on the floor.
      const z = sign * 0.255 * stride
      const lift = Math.max(0, sign * sway)
      const ankle = body.position.y - 0.086 - 0.108 * lift * lift
      const distance = Math.min(0.954, Math.hypot(ankle, z))
      const knee = Math.acos(
        T.MathUtils.clamp((distance ** 2 - 0.486 ** 2 - 0.468 ** 2) / (2 * 0.486 * 0.468), -1, 1),
      )
      const hip =
        -Math.atan2(z, ankle) - Math.atan2(0.468 * Math.sin(knee), 0.486 + 0.468 * Math.cos(knee))
      legs[i].rotation.x = hip
      shins[i].rotation.x = knee
      feet[i].rotation.x = -hip - knee + 0.27 * lift
      arms[i].rotation.x = 0.31 * stride * sign + 0.045
      elbows[i].rotation.x = -0.2 + 0.093 * sign * sway
    }
    const attr = cloth.geometry.attributes.position
    for (let i = 0; i < attr.count; i++) {
      const x = original[3 * i],
        y = original[3 * i + 1],
        z = original[3 * i + 2]
      const weight = Math.max(0, -y)
      attr.setZ(
        i,
        z +
          weight *
            (x * stride * 0.68 +
              0.044 * T.MathUtils.lerp(Math.sin(3 * a + x * 16), Math.sin(3 * end + x * 16), blend) +
              0.102),
      )
    }
    attr.needsUpdate = true
    cloth.geometry.computeVertexNormals()
  }
  const light = new T.DirectionalLight(0xfff7ec, 1.72)
  light.position.set(-2, 4, 3)
  actor.add(light)
  const back = new T.DirectionalLight(0xb6fff8, 3.1)
  back.position.set(2, 2, -3)
  actor.add(back)
  const cut = { value: -2 }
  for (const mat of materials) {
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.cutHeight = cut
      shader.fragmentShader =
        'uniform float cutHeight;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          [
            '#include <clipping_planes_fragment>',
            'float grain=fract(sin(dot(floor(gl_FragCoord.xy/2.),vec2(9.18,78.2)))*43758.54);',
            'if(-vViewPosition.y + 1.08 < cutHeight + grain*.15) discard;',
          ].join('\n'),
        )
    }
  }
  return {
    actor,
    logo,
    body,
    torso,
    head,
    face,
    pose,
    cut,
    dispose() {
      actor.traverse((n) => {
        if (n instanceof T.Mesh) n.geometry.dispose()
      })
      materials.forEach((mat) => mat.dispose())
      seal.dispose()
      emblem.dispose()
    },
  }
}
