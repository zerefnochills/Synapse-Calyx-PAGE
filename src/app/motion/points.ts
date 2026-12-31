import * as T from 'three'

// Each particle has a stable origin on the runway silhouette and a destination on the S.
// Rejection sampling preserves relative area, including the two fine tips.
export async function createPoints(mobile: boolean, silhouette: number[]) {
  if (!silhouette.length) throw new Error('Missing silhouette')
  const image = new Image()
  image.src = '/brand/Synapse-Electric.svg'
  await image.decode()
  const w = 501,
    h = 587
  const mask = document.createElement('canvas')
  mask.width = w
  mask.height = h
  const ctx = mask.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, w, h).data
  const count = mobile ? 3000 : 12000
  const geometry = new T.BufferGeometry()
  const source = new Float32Array(count * 3),
    target = new Float32Array(count * 2)
  const scatter = new Float32Array(count * 3),
    delay = new Float32Array(count)
  let seed = 11
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < count; i++) {
    let k = 0
    do {
      k = Math.floor(rand() * w * h)
    } while (pixels[k * 4 + 3] < 128)
    const x = (k % w) + rand() - w / 2,
      y = h / 2 - Math.floor(k / w) - rand()
    const pixel = silhouette[Math.floor(rand() * silhouette.length)]
    source.set(
      [((pixel % 320) + rand() - 160) / 640, (Math.floor(pixel / 320) + rand() - 320) / 640, rand()],
      3 * i,
    )
    target.set([x / h, y / h], 2 * i)
    scatter.set([rand() * 1.3 - 0.65, rand() * 1.16 - 0.58, rand()], i * 3)
    delay[i] = rand()
  }
  geometry.setAttribute('position', new T.BufferAttribute(source, 3))
  geometry.setAttribute('target', new T.BufferAttribute(target, 2))
  geometry.setAttribute('scatter', new T.BufferAttribute(scatter, 3))
  geometry.setAttribute('delay', new T.BufferAttribute(delay, 1))
  const uniforms = {
    resolution: { value: new T.Vector2() },
    sizes: { value: new T.Vector2() },
    captions: { value: 0 },
    dpr: { value: 1 },
    progress: { value: 0 },
    network: { value: 0 },
    turn: { value: 0 },
    node: { value: new T.Vector2() },
    phone: { value: 0 },
    density: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    vertexShader: `
      attribute vec2 target;
      attribute vec3 scatter;
      attribute float delay;
      uniform vec2 resolution, sizes, node;
      uniform float progress,network,turn,dpr,phone,density,captions;
      varying vec4 tint;
      const vec3 mint=vec3(0.,.84,.737);
      const vec3 pearl=vec3(.97,.97,.935);
      mat2 spin(float t){return mat2(cos(t),sin(t),-sin(t),cos(t));}
      void main(){
        vec2 xy;
        float diameter;
        float q=position.z;
        if(network>0.){
          // Latitude threads ripple on a sphere. Keep an irregular second skin.
          float lat=asin(scatter.y*1.7);
          float lng=delay*6.283185;
          if(q<.88)lat=floor(lat*24.)/24.;
          lat+=.10*sin(3.*lng+lat*5.)+.06*cos(5.*lat-lng);
          // Rotate the rippled surface as a unit, including the far hemisphere.
          lng+=turn;
          vec3 sph=vec3(sin(lng)*cos(lat),sin(lat),cos(lng)*cos(lat));
          sph.xy=spin(.46)*sph.xy;
          float r=mix(min(.211*resolution.x,.36*resolution.y),min(.37*resolution.x,.178*resolution.y),phone);
          vec2 center=mix(vec2(.225,-.005),vec2(0.,-.18),phone);
          vec2 local=sph.xy*(1.+.02*sin(lng*4.+turn)+step(.88,q)*scatter.x*.20);
          float hotspot=exp(-4.*distance(node,local))*smoothstep(-.1,.55,sph.z);
          local=mix(local,node,min(.94,hotspot*1.7));
          float nearZ=.5+.5*sph.z;
          xy=center*resolution+local*r*(.85+network*.15);
          vec3 col=mix(mint,pearl,smoothstep(.2,.97,scatter.z)*.77);
          tint=vec4(col,network*min(1.,.1+.78*nearZ*nearZ+.78*hotspot+q*.13));
          diameter=(.9+q+nearZ+hotspot*2.2);
        }else{
          float p=progress;
          float burst=smoothstep(.423+.067*delay,.62+.065*delay,p);
          float collect=smoothstep(.82+delay*.036,.906+.037*delay,p);
          float air=burst*(1.-collect);
          float arc=sin(burst*3.14159)+sin(collect*3.14159);
          vec2 origin=position.xy*sizes.x;
          vec2 field=scatter.xy*resolution;
          xy=mix(mix(origin,field,burst),target*sizes.y,collect);
          xy+=vec2(sin(6.28*q+scatter.y*4.),cos(6.28*q+scatter.x*4.))*arc*resolution.y*.125;
          xy=spin((.28*arc+.6*sin(collect*3.14159))*(.3+q))*xy;
          xy+=air*resolution.y*.054*vec2(sin(16.*p+4.*scatter.y),cos(12.*p+6.*scatter.x));
          float light=smoothstep(.67,.8,p);
          vec3 pigment=mix(vec3(0.,.38,.35),vec3(.09,.11,.1),step(.63,q));
          vec3 col=mix(pigment,mix(mint,pearl,step(.89,q)),light);
          float start=.145+.186*(position.y/.8+.5)+delay*.017; float a=smoothstep(start,start+.042,p)*(1.-smoothstep(.96,.999,p));
          float haze=mix(.92,.09+q*.32,air);
          float line1=1.-smoothstep(.42,.49,p)*(1.-smoothstep(.68,.79,p))*
            (1.-smoothstep(.026,.064,abs(xy.y/resolution.y+mix(min(.155*resolution.x/resolution.y,.25)+.032,.27,phone))));
          float line2=1.-phone*smoothstep(.43,.52,p)*(1.-smoothstep(.66,.76,p))*(1.-smoothstep(.02,.06,abs(xy.y/resolution.y-.025)));
          tint=vec4(col,a*haze*mix(1.,line1*line2,captions));
          diameter=mix(2.1+scatter.z*3.25,.85+2.1*scatter.z,air);
        }
        gl_Position=vec4(xy*2./resolution,0.,1.);
        gl_PointSize=diameter*dpr*density*mix(1.,.88,phone);
      }`,
    fragmentShader: `
      varying vec4 tint;
      void main(){
        float edge=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-smoothstep(.24,.5,edge)));
      }`,
  })
  const points = new T.Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = 2
  return {
    points,
    uniforms,
    count,
    dispose() {
      geometry.dispose()
      material.dispose()
    },
  }
}
