import * as T from 'three'

// Dimensions are local to a 2.14-unit runway figure with the floor at y = 0.
type Section = [height:number, width:number, depth:number, offset?:number]
type Shape = (v:T.Vector3, angle:number, t:number)=>void

// Interpolated cross sections give both the mask and the tailoring continuous normals.
function loft(rows:Section[], bend?:Shape, segments=44,steps=28){
 const points=rows.map(([y,w,d,z])=>new T.Vector4(y,w,d,z||0))
 const vertices:number[]=[], faces:number[]=[]
 const temp=new T.Vector3()
 for(let i=0;i<=steps;i++){
   const t=i/steps, u=t*(rows.length-1), m=Math.min(rows.length-2,Math.floor(u)), f=u-m
   const A=points[Math.max(0,m-1)],B=points[m],C=points[m+1],D=points[Math.min(rows.length-1,m+2)]
   const interpolate=(key:'x'|'y'|'z'|'w')=>T.MathUtils.lerp(B[key],C[key],f)+
     .5*f*(1-f)*((1-f)*(2*B[key]-A[key]-C[key])+f*(2*C[key]-B[key]-D[key]))
   const y=interpolate('x'),w=interpolate('y'),d=interpolate('z'),offset=interpolate('w')
   for(let j=0;j<segments;j++){
     const a=j/segments*Math.PI*2
     temp.set(w*Math.sin(a),y,d*Math.cos(a)+offset)
     bend?.(temp,a,t)
     vertices.push(...temp.toArray())
     if(i<steps){
       const k=i*segments+j,l=i*segments+(j+1)%segments
       faces.push(k,l,k+segments,l,l+segments,k+segments)
     }
   }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
 g.setIndex(faces)
 g.computeVertexNormals()
 return g
}
function pivot(parent:T.Object3D,x=0,y=0,z=0){
 const g=new T.Group()
 g.position.set(x,y,z)
 parent.add(g)
 return g
}

export function createFigure(environment:T.Texture){
 const actor=new T.Group()
 const materials=new Set<T.MeshStandardMaterial>()
 function finish(color:number,metalness:number,roughness:number,intensity:number){
   const mat=new T.MeshStandardMaterial({color,metalness,roughness,envMap:environment,envMapIntensity:intensity,side:T.DoubleSide})
   materials.add(mat)
   return mat
 }
 const chrome=finish(0x969da0,1,.11,.47)
 const brushed=finish(0xc2c6c5,.92,.38,.38)
 const black=finish(0x242728,.78,.245,.48)
 const weave=finish(0x172327,.3,.7,.38)
 const silk=finish(0x135550,.5,.46,.48)
 const lapel=finish(0x0c3031,.55,.33,.42)
 const edge=finish(0x00d6bc,.43,.28,.5)
 edge.emissive.set(0x007a6e)
 const mesh=(parent:T.Object3D,geometry:T.BufferGeometry,material:T.MeshStandardMaterial,x=0,y=0,z=0)=>{
  const item=new T.Mesh(geometry,material)
  parent.add(item)
  item.position.set(x,y,z)
  return item
 }
 function oval(parent:T.Object3D,mat:T.MeshStandardMaterial,x:number,y:number,z:number,w:number,h:number,d:number){
   const o=mesh(parent,new T.SphereGeometry(1,24,18),mat,x,y,z)
   o.scale.set(w,h,d)
   return o
 }
 function piping(parent:T.Object3D,mat:T.MeshStandardMaterial,coords:number[][],radius:number){
   const path=new T.CatmullRomCurve3(coords.map(([x,y,z])=>new T.Vector3(x,y,z)))
   return mesh(parent,new T.TubeGeometry(path,32,radius,6,false),mat)
 }
 const body=pivot(actor,0,1.04)
 const torso=pivot(body)
 const head=pivot(torso,0,.944)
 const face=pivot(head)
 // Brow, cheekbones, a continuous nose bridge and a sealed chin.
 mesh(face,loft([
   [-.143,.003,.003,.056],[-.14,.033,.033,.05],[-.129,.055,.063,.032],[-.106,.076,.085,.012],
   [-.074,.087,.096,.004],[-.028,.102,.109,-.003],[.015,.106,.118,-.009],
   [.063,.104,.12,-.011],[.101,.09,.103,-.012],[.132,.065,.078,-.015],
   [.149,.036,.046,-.016],[.155,.001,.001,-.016]
 ],(v,a)=>{
   if(Math.cos(a)<=0)return
   const {x,y}=v
   const curve=(u:number,w:number)=>Math.exp(-u*u/(w*w))
   const center=curve(x,.016)
   const nose=.031*center*curve(y+.031,.042)+.008*curve(x,.027)*curve(y+.052,.012)
   const cheek=.014*curve(Math.abs(x)-.058,.026)*curve(y+.045,.026)
   const chin=.009*curve(x,.041)*curve(y+.112,.022)
   const mouth=-.005*curve(x,.039)*curve(y+.086,.005)
   v.z+=(nose+cheek+chin+mouth)*Math.cos(a)
 },112,96),chrome)
 for(const side of [-1,1]){
   oval(face,black,.104*side,-.014,-.009,.013,.034,.026)
   oval(face,brushed,.112*side,-.012,-.009,.009,.026,.021)
   oval(face,lapel,.118*side,-.012,-.009,.005,.019,.015)
   piping(face,black,[[.023*side,-.056,.109],[.045*side,-.085,.087],[.042*side,-.116,.076],[.031*side,-.132,.079]],.0011)
 }
 // Rounded faceplate rolled around the temples. Subdivide the flat cap before bending it.
 function visor(width:number,height:number,radius:number,depth:number,mat:T.MeshStandardMaterial,y:number){
   const pos:number[]=[],indices:number[]=[]
   const n=84
   for(let i=0;i<=n;i++){
     const x=width*(2*i/n-1)
     const corner=Math.max(0,Math.abs(x)-width+radius)
     const h=height-radius+Math.sqrt(Math.max(0,radius*radius-corner*corner))
     const angle=x/.134
     const bevel=.0026
     for(const [dy,d] of [[-h+.002,depth-.009],[-h,depth-bevel],[-h+.0007,depth-.0007],[-h+.0025,depth],[0,depth+.001],[h-.0025,depth],[h-.0007,depth-.0007],[h,depth-bevel],[h-.002,depth-.009]]){
       pos.push(Math.sin(angle)*d,y+dy+.003*Math.cos(angle*2),Math.cos(angle)*d+.008)
     }
     if(i<n)for(let j=0;j<8;j++){
       const k=i*9+j
       indices.push(k,k+9,k+1,k+9,k+10,k+1)
     }
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
   g.setIndex(indices)
   g.computeVertexNormals()
   mesh(face,g,mat)
 }
 visor(.207,.045,.018,.135,black,.008)
 visor(.204,.041,.016,.14,brushed,.009)
 visor(.185,.003,.002,.141,edge,-.031)
 // A small two-curve insignia is set into the metal.
 const emblem=new T.TextureLoader().load('/brand/Synapse-Carbon.svg')
 const seal=new T.MeshBasicMaterial({map:emblem,transparent:true,opacity:.74,depthWrite:false})
 const logo=new T.Mesh(new T.PlaneGeometry(.025,.029),seal)
 logo.position.set(0,.013,.1505)
 face.add(logo)
 mesh(torso,loft([[.59,.101,.098],[.71,.067,.068],[.82,.064,.065],[.93,.068,.07]]),black)
 mesh(torso,loft([[.09,.2,.14],[.25,.165,.119],[.5,.246,.146],[.635,.276,.127],[.69,.12,.102],[.72,.01,.01]]),weave)
 mesh(torso,loft([[.59,.12,.11],[.705,.099,.085],[.785,.09,.088],[.788,.076,.074]]),lapel)

 const legs:T.Group[]=[], shins:T.Group[]=[],feet:T.Group[]=[],arms:T.Group[]=[],elbows:T.Group[]=[]
 for(const sign of [-1,1]){
   const thigh=pivot(body,sign*.105,0)
   const shin=pivot(thigh,0,-.486)
   const foot=pivot(shin,0,-.468)
   legs.push(thigh);shins.push(shin);feet.push(foot)
   const crease:Shape=(v,a,t)=>{v.z+=Math.cos(a)*(.004*Math.sin(a*9+t)+.005*Math.sin(5*t+a*4))}
   mesh(thigh,loft([[-.54,.096,.09],[-.415,.108,.112],[-.2,.122,.13],[.03,.119,.128],[.109,.07,.081]],crease),weave)
   mesh(shin,loft([[-.478,.116,.112],[-.46,.12,.115],[-.15,.095,.09],[.04,.11,.115],[.076,.093,.1]],crease),weave)
   mesh(foot,loft([[-.085,.072,.137,.054],[-.075,.08,.151,.066],[-.04,.079,.142,.061],[.003,.066,.086],[.096,.06,.069],[.106,.05,.058]]),black)
   mesh(foot,loft([[-.086,.073,.141,.063],[-.076,.081,.153,.066],[-.065,.081,.153,.066]]),lapel)
   const shoulder=pivot(torso,sign*.287,.59)
   arms.push(shoulder)
   const elbow=pivot(shoulder,sign*.065,-.341)
   elbows.push(elbow)
   mesh(shoulder,loft([[-.375,.071,.086],[-.27,.085,.097],[-.085,.11,.123],[.026,.12,.14],[.095,.09,.092],[.1,.002,.003]],(v,a,t)=>{
     v.x+=sign*(.062*(1-t)+.04*t*t)
     v.y+=sign*v.x*.28
     v.z+=.006*Math.sin(a*6+t*5)
   }),silk)
   mesh(elbow,loft([[-.294,.078,.092],[-.263,.086,.103],[-.08,.071,.087],[.036,.08,.086],[.06,.046,.05]],crease),silk)
   mesh(elbow,loft([[-.309,.062,.072],[-.29,.078,.092],[-.269,.082,.095]]),lapel)
   oval(elbow,black,0,-.352,0,.044,.079,.054)
   for(let k=0;k<4;k++)oval(elbow,black,-sign*.007,-.416+.004*Math.abs(k-1),.036-k*.022,.012,.046-.004*Math.abs(k-1),.013)
   oval(elbow,black,-sign*.036,-.375,.039,.016,.045,.02).rotation.x=-.44
   // Cut the lapel along a curved diagonal, leaving an open V over the shirt.
   const panel=new T.PlaneGeometry(1,1,12,30)
   const attr=panel.attributes.position
   const outer:number[][]=[]
   for(let i=0;i<attr.count;i++){
     const t=attr.getY(i)+.5,u=attr.getX(i)+.5
     const x=sign*(.013+.089*t**1.6+u*(.057+.075*Math.sin(t*Math.PI)))
     const y=.187+.531*t+.03*u
     const z=.146+.038*Math.sin(t*Math.PI)-.031*u-.065*t**6
     attr.setXYZ(i,x,y,z)
     if(u===0)outer.push([x,y,z])
   }
   panel.computeVertexNormals()
   mesh(torso,panel,lapel)
   piping(torso,sign===1?edge:chrome,outer,.0027)
 }
 // Pleated graphite-teal overcoat with a flared hem and a split front.
 const coat=loft([[-.584,.327,.23],[-.556,.318,.23],[-.08,.244,.196],[.134,.188,.14],[.26,.174,.126],[.5,.245,.14],[.63,.357,.13],[.705,.345,.101],[.731,.106,.09]],(v,a,t)=>{
   const flare=Math.max(0,1-t*1.52)
   const pleat=.014*Math.cos(24*a+.48*t)*(.3+flare)
   v.x+=pleat*Math.sin(a)
   v.z+=pleat*Math.cos(a)
   v.y+=.052*flare*Math.sin(a+.9)+.12*v.x*t**5
   v.y+=.105*t**8*Math.abs(Math.sin(a))
 },120,48)
 const index=coat.index!
 const keep=[]
 for(let k=0;k<index.count;k+=3){
   const i=index.getX(k),level=Math.floor(i/120)/48, angle=(i%120+.5)/120
   const gap=level<.5?Math.max(.01,.17-.41*level):.007+.13*(level-.5)
   if(Math.min(angle,1-angle)>gap)keep.push(i,index.getX(k+1),index.getX(k+2))
 }
 coat.setIndex(keep)
 const cloth=mesh(torso,coat,silk)
 const original=coat.attributes.position.array.slice()
 mesh(body,loft([[.107,.194,.145],[.113,.202,.152],[.16,.199,.151],[.168,.194,.147]]),lapel)
 function pose(phase:number){
   const a=phase*Math.PI*2
   const stride=Math.sin(a)
   const sway=Math.cos(a)
   body.position.y=1.04-.03*stride*stride
   body.position.x=.018*sway
   torso.rotation.y=.126*stride
   torso.rotation.z=-.024*sway
   head.rotation.set(-.025+.021*Math.cos(2*a),-.092*stride,.024*sway)
   for(let i=0;i<2;i++){
     const sign=i?1:-1
     // Solve thigh and knee angles to plant the stance foot on the floor.
     const z=sign*.255*stride
     const lift=Math.max(0,sign*sway)
     const ankle=body.position.y-.086-.108*lift*lift
     const distance=Math.min(.954,Math.hypot(ankle,z))
     const knee=Math.acos(T.MathUtils.clamp((distance**2-.486**2-.468**2)/(2*.486*.468),-1,1))
     const hip=-Math.atan2(z,ankle)-Math.atan2(.468*Math.sin(knee),.486+.468*Math.cos(knee))
     legs[i].rotation.x=hip
     shins[i].rotation.x=knee
     feet[i].rotation.x=-hip-knee+.27*lift
     arms[i].rotation.x=.31*stride*sign+.045
     elbows[i].rotation.x=-.2+.093*sign*sway
   }
   const attr=cloth.geometry.attributes.position
   for(let i=0;i<attr.count;i++){
    const x=original[3*i],y=original[3*i+1],z=original[3*i+2]
    const weight=Math.max(0,-y)
    attr.setZ(i,z+weight*(x*stride*.69+.055*Math.sin(3*a+x*16)+.122))
   }
   attr.needsUpdate=true
   cloth.geometry.computeVertexNormals()
 }
 const light=new T.DirectionalLight(0xfff7ec,2.2)
 light.position.set(-2,4,3)
 actor.add(light)
 const back=new T.DirectionalLight(0xb6fff8,3.1)
 back.position.set(2,2,-3)
 actor.add(back)
 const cut={value:-2}
 for(const mat of materials){
   mat.onBeforeCompile=shader=>{
     shader.uniforms.cutHeight=cut
     shader.fragmentShader='uniform float cutHeight;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',[
       '#include <clipping_planes_fragment>',
       'float grain=fract(sin(dot(floor(gl_FragCoord.xy/2.),vec2(9.18,78.2)))*43758.54);',
       'if(-vViewPosition.y + 1.08 < cutHeight + grain*.15) discard;'
     ].join('\n'))
   }
 }
 return {actor,logo,body,torso,head,face,pose,cut,dispose(){
  actor.traverse(n=>{if(n instanceof T.Mesh)n.geometry.dispose()})
  materials.forEach(mat=>mat.dispose())
  seal.dispose()
  emblem.dispose()
 }}
}
