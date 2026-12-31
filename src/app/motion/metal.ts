import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

// HDR studio panorama. Broad overhead silk, two flags and a narrow cyan strip.
function studio(renderer: T.WebGLRenderer) {
  const width = 512,
    height = 256,
    data = new Float32Array(width * height * 4)
  const soft = (x: number) => T.MathUtils.smoothstep(x, 0, 1)
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const lat = (j / height - 0.5) * Math.PI,
        lon = (i / width - 0.5) * 2 * Math.PI
      const x = Math.cos(lon) * Math.cos(lat),
        y = Math.sin(lat),
        z = Math.sin(lon) * Math.cos(lat)
      const h = y + 0.22 * x + 0.1 * z
      const strip = (mid: number, span: number, blur: number) =>
        1 - soft((Math.abs(h - mid) - span) / blur)
      const c =
        0.018 +
        0.42 * soft(h + 0.8) +
        2.6 * strip(0.63, 0.19, 0.25) +
        1.45 * strip(-0.46, 0.125, 0.28) +
        3.1 * strip(0.01, 0.019, 0.035) * soft(0.4 - x) +
        3.5 * soft((x - 0.8) * 10) +
        1.2 * soft((-z - 0.5) * 4) +
        0.32 * strip(-0.86, 0.03, 0.08)
      const flag = 1 - 0.97 * strip(0.225, 0.075, 0.12)
      const light = c * flag * (1 - 0.93 * soft((-x - 0.52) * 6) * soft((z + 0.2) * 4))
      const rim =
        soft((-x - 0.905) * 18) * soft((0.3 - y) * 3) +
        strip(-0.23, 0.018, 0.055) * soft((-z - 0.25) * 4)
      data.set([light * 0.95, light + rim * 0.95, light * 1.03 + rim * 0.8, 1], (j * width + i) * 4)
    }
  const sky = new T.DataTexture(data, width, height, T.RGBAFormat, T.FloatType)
  sky.mapping = T.EquirectangularReflectionMapping
  sky.needsUpdate = true
  const pmrem = new T.PMREMGenerator(renderer)
  const map = pmrem.fromEquirectangular(sky)
  sky.dispose()
  pmrem.dispose()
  return map
}

export async function createMetal(renderer: T.WebGLRenderer) {
  const [gltf, normal] = await Promise.all([
    new GLTFLoader().loadAsync('/models/synapse.glb'),
    new T.TextureLoader().loadAsync('/models/relief.png'),
  ])
  const env = studio(renderer)
  const group = new T.Group()
  const material = new T.MeshStandardMaterial({
    color: 0xfbf9f6,
    metalness: 1,
    roughness: 0.165,
    envMapIntensity: 0.315,
    envMap: env.texture,
    normalMap: normal,
    normalMapType: T.ObjectSpaceNormalMap,
    transparent: true,
  })
  // Preserve actual machined sides while curving the planar faces.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
      vec3 relief=normalize(normalMatrix*(texture2D(normalMap,vNormalMapUv).xyz*2.-1.));
      float face=dot(normal,normalMatrix[2]/length(normalMatrix[2]));
      normal=normalize(mix(normal,relief,smoothstep(.02,.92,face)));
    `,
    )
  }
  gltf.scene.updateMatrixWorld(true)
  gltf.scene.traverse((node) => {
    if (!(node instanceof T.Mesh)) return
    const geometry = node.geometry.applyMatrix4(node.matrixWorld)
    const { position, uv } = geometry.attributes
    for (let i = 0; i < position.count; i++)
      uv.setXY(i, 0.5 + position.getX(i) / 2.1, 0.5 + position.getY(i) / 2.1)
    node.material.dispose()
    group.add(new T.Mesh(geometry, material))
  })
  return {
    group,
    material,
    dispose() {
      group.children.forEach((m) => (m as T.Mesh).geometry.dispose())
      material.dispose()
      normal.dispose()
      env.dispose()
    },
  }
}
