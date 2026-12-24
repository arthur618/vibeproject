import * as T from 'three'

export const V = (x, y, z) => new T.Vector3(x, y, z)
const planets = [
  // id, name, classification, tint, radius, position, parent, landing region, relic motif
  ['mercury', '水星', '岩质行星', '#ab9782', 20, [3900, 90, -8290], null, '卡洛里盆地', '晨昏'],
  ['venus', '金星', '岩质行星', '#e8ae60', 37, [2150, -80, -9100], null, '伊什塔尔高地', '云海'],
  ['earth', '地球', '岩质行星', '#51a4e9', 40, [6000, 40, -7600], null, '极地山谷', '深蓝'],
  ['moon', '月球', '天然卫星', '#c6c9cc', 16, [6180, 85, -7490], 'earth', '静海', '静海'],
  ['mars', '火星', '岩质行星', '#d6754a', 28, [820, 60, -6800], null, '水手谷', '赤砂'],
  ['phobos', '火卫一', '天然卫星', '#a08d7a', 8, [945, 71, -6790], 'mars', '斯蒂克尼坑', '碎岩'],
  ['ceres', '谷神星', '矮行星', '#999a9e', 14, [3260, -100, -3340], null, '奥卡托坑', '盐晶'],
  ['jupiter', '木星', '气态巨行星', '#e5b585', 115, [9400, 150, -5610]],
  ['io', '木卫一', '天然卫星', '#ecc167', 17, [9040, 130, -5570], 'jupiter', '洛基火山口', '熔火'],
  ['europa', '木卫二', '天然卫星', '#e8d7b6', 19, [9770, 205, -5380], 'jupiter', '冰裂平原', '冰洋'],
  ['saturn', '土星', '气态巨行星', '#ecc588', 100, [0, 0, 0]],
  ['titan', '土卫六', '天然卫星', '#e4a050', 21, [-283, 38, -90], 'saturn', '克拉肯海岸', '琥珀'],
  ['enceladus', '土卫二', '天然卫星', '#cedce8', 10, [163, -21, 196], 'saturn', '南极冰原', '雪羽'],
  ['uranus', '天王星', '冰巨行星', '#7ddfeb', 68, [14600, -80, -12520]],
  ['titania', '天卫三', '天然卫星', '#ada9a7', 17, [14374, -39, -12470], 'uranus', '梅西纳峡谷', '长夜'],
  ['neptune', '海王星', '冰巨行星', '#5371fc', 65, [-8900, 80, -16800]],
  ['triton', '海卫一', '天然卫星', '#d4ad97', 19, [-9190, 125, -16660], 'neptune', '南极冻原', '逆流'],
  ['pluto', '冥王星', '矮行星', '#c1a896', 16, [12900, 430, 11200], null, '斯普特尼克平原', '冥河'],
]
export const worlds = planets.map(([id, name, type, color, r, p, parent = null, region, motif]) => ({
  id,
  name,
  en: id.toUpperCase(),
  type,
  color,
  r,
  pos: V(...p),
  parent,
  region,
  motif,
}))
export const byId = Object.fromEntries(worlds.map((w) => [w.id, w]))
export const loader = new T.TextureLoader()
const vert = `
varying vec3 n, p; varying vec2 v;
void main(){
  v=uv;
  n=normalize(normalMatrix * normal);
  vec4 mv=modelViewMatrix * vec4(position,1.);
  p=mv.xyz;
  gl_Position=projectionMatrix * mv;
}`
// Planet shaders use display-referred map colors with a cool reflected night light.
const frag = `
uniform sampler2D albedo;
uniform vec3 tint;
uniform bool ready, saturn;
uniform float air;
varying vec3 n,p; varying vec2 v;
void main(){
  vec3 N=normalize(n), eye=-normalize(p), light=normalize(vec3(-.93,.52,.38));
  float d=dot(N,light), edge=1.-max(0.,dot(N,eye));
  vec3 c=ready? texture2D(albedo,v).rgb:tint;
  if(saturn){
    float lat=v.y*3.141592-1.570796;
    c=pow(c*vec3(1.,.968,.92),vec3(1.23));
    c*=1.+.011*sin(lat*217.)+.009*sin(lat*414.)+.012*cos(lat*58.);
    // Shadow of the rings cast over the southern hemisphere.
    float y=sin(lat);
    float shadow=smoothstep(-.40,-.37,y)*(1.-smoothstep(-.14,-.117,y));
    c*=1.-shadow*.28*smoothstep(-.3,.45,d);
  }
  vec3 day=c*(.22+1.0*pow(max(0.,d),.54))*vec3(1.05,1.,.96);
  vec3 night=c*vec3(.064,.075,.105)+vec3(.009,.014,.033);
  vec3 lit=mix(night,day,smoothstep(-.24,.24,d));
  lit+=mix(vec3(.115,.175,.26),mix(tint,vec3(1.),.45),smoothstep(-.3,.38,d))*
    (pow(edge,3.)*.36+pow(edge,10.)*.55)*air;
  gl_FragColor=vec4(lit,1.);
}`
function rings() {
  const geo = new T.RingGeometry(1.18, 2.31, 384)
  const mat = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    vertexShader: `varying vec3 local;void main(){local=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `
      varying vec3 local;
      float band(float r,float a,float b){return smoothstep(a,a+.003,r)*(1.-smoothstep(b,b+.003,r));}
      void main(){
        float r=length(local.xy);
        float width=fwidth(r);
        float grain=.05*sin(190.*r)*(1.-smoothstep(.005,.017,width))
          +(.048*sin(r*397.)+.067*cos(r*621.))*(1.-smoothstep(.001,.006,width))
          +.05*cos(r*97.)+.025*cos(r*46.);
        float b=band(r,1.18,1.52)*.25+band(r,1.52,1.94)*.87+band(r,1.94,2.013)*.14+band(r,2.013,2.264)*.64+band(r,2.29,2.299)*.39;
        b*=1.-.76*band(r,2.191,2.205)-.32*band(r,1.61,1.64)-.35*band(r,1.887,1.90);
        vec3 c=mix(vec3(.49,.414,.37),vec3(1.,.89,.74),.38+.4*sin(r*13.+3.)) + grain;
        c+=.14*band(r,1.75,1.94)+.09*band(r,2.014,2.09);
        vec3 L=normalize(vec3(-1.,-.4,.24));
        float shadow=smoothstep(.94,1.01,length(local-L*max(0.,dot(local,-L))*(-1.)));
        gl_FragColor=vec4(c*mix(vec3(.18,.21,.26),vec3(1.),shadow),clamp(b*(1.+grain),0.,.995));
      }`,
  })
  mat.forceSinglePass = true
  const ring = new T.Mesh(geo, mat)
  ring.rotation.x = -Math.PI / 2
  return ring
}
const sphere = new T.SphereGeometry(1, 128, 80)
const small = new T.SphereGeometry(1, 32, 20)
export function planetDetail(w, d) {
  w.mesh.visible = d < 1800 * w.r
  const geo = d > 16 * w.r ? small : sphere
  w.mesh.children[0].geometry = geo
  if (w.mesh.children.length > 1) w.mesh.children.at(-1).geometry = geo
}
export function createPlanet(w) {
  const root = new T.Group()
  const uniforms = {
    tint: { value: new T.Color(w.color).convertLinearToSRGB() },
    ready: { value: false },
    albedo: { value: null },
    saturn: { value: w.id === 'saturn' },
    air: { value: w.type.includes('巨') ? 0.7 : ['earth', 'titan', 'venus'].includes(w.id) ? 1 : 0.16 },
  }
  loader.load('./assets/planets/' + w.id + '.jpg', (tex) => {
    tex.anisotropy = 4
    uniforms.albedo.value = tex
    uniforms.ready.value = true
  })
  const globe = new T.Mesh(
    sphere,
    new T.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms }),
  )
  globe.rotation.y = w.id === 'earth' ? -2.1 : 0.5
  root.add(globe)
  root.rotation.z = w.id === 'uranus' ? 1.52 : 0.18
  if (w.id === 'saturn') {
    root.rotation.set(0.31, 0, 0.31, 'ZXY')
    globe.scale.y = 0.936
    root.add(rings())
  }
  if (uniforms.air.value > 0.2) {
    const haze = new T.Mesh(
      sphere,
      new T.ShaderMaterial({
        uniforms,
        vertexShader: vert,
        fragmentShader: `
      varying vec3 p,n;uniform vec3 tint;uniform float air;
      void main(){
        float l=dot(normalize(n),normalize(vec3(-1.,.62,.38)));
        float a=pow(smoothstep(0.,.335,abs(dot(normalize(n),normalize(p)))),4.);
        gl_FragColor=vec4(tint,a*air*max(.04,l)*.63);
      }`,
        side: T.BackSide,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    haze.scale.copy(globe.scale).multiplyScalar(1.054)
    root.add(haze)
  }
  return root
}

export function makeSky(scene) {
  const sky = loader.load('./assets/stars.jpg', (preview) => {
    if (Math.max(innerWidth, innerHeight) * devicePixelRatio < 1100) return
    // Swap only the source. Landings and orbital flight share this texture.
    new T.ImageLoader().load('./assets/sky.jpg', (image) => {
      preview.dispose() // Release the immutable low-resolution GPU storage first.
      preview.image = image
      preview.needsUpdate = true
    })
  })

  sky.colorSpace = T.SRGBColorSpace
  // Sample the equirectangular sky directly to avoid a full-resolution cubemap allocation.
  const dome = new T.Mesh(
    new T.SphereGeometry(1, 64, 32),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { sky: { value: sky } },
      vertexShader: `varying vec3 dir;
    void main(){
      dir=position;
      vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*dir,1.);
      gl_Position=clip.xyww;
    }`,
      fragmentShader: `varying vec3 dir;uniform sampler2D sky;
    void main(){
      vec3 d=normalize(dir);
      vec2 lookup=vec2(.5+atan(d.x,-d.z)*.15915494,.5+asin(d.y)*.31830989);
      gl_FragColor=texture2D(sky,lookup);
      #include <colorspace_fragment>
    }`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = -10
  scene.add(dome)
  return sky
}

export const sunPos = V(-3800, -610, -8720)
export function spaceDetails(scene) {
  // The corona and diffraction spikes are part of the sun, so planets occlude them.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const c = canvas.getContext('2d')
  const g = c.createRadialGradient(512, 512, 0, 512, 512, 510)
  for (const [r, col] of [
    [0, '#fff'],
    [0.036, '#fff'],
    [0.053, '#fff5d9'],
    [0.082, '#ffcb80d0'],
    [0.14, '#ff994e6c'],
    [0.25, '#ff773f36'],
    [0.58, '#fc702911'],
    [1, '#f5632900'],
  ])
    g.addColorStop(r, col)
  c.fillStyle = g
  c.fillRect(0, 0, 1024, 1024)
  c.translate(512, 512)
  for (let i = 0; i < 80; i++) {
    c.rotate(Math.PI / 40)
    const len = i % 40 === 39 ? 384 : 60 + Math.sin(i * 854) * 38
    c.beginPath()
    c.moveTo(0, -1.75)
    c.lineTo(len, 0)
    c.lineTo(0, 1.75)
    c.fillStyle = i % 40 === 39 ? '#ffdda78a' : '#ffcb8616'
    c.fill()
  }
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  const sun = new T.Sprite(
    new T.SpriteMaterial({ map: tex, blending: T.AdditiveBlending, depthWrite: false }),
  )
  sun.position.copy(sunPos)
  sun.scale.setScalar(6300)
  scene.add(sun)
  const geo = new T.IcosahedronGeometry(1, 1)
  const points = geo.attributes.position
  for (let i = 0; i < points.count; i++) {
    const p = V().fromBufferAttribute(points, i)
    p.multiplyScalar(1 + Math.sin(p.x * 481 + p.y * 245 + p.z * 97) * 0.22)
    points.setXYZ(i, p.x, p.y, p.z)
  }
  geo.computeVertexNormals()
  const belt = new T.InstancedMesh(
    geo,
    new T.MeshStandardMaterial({ color: 0x857872, flatShading: true, roughness: 1 }),
    1250,
  )
  scene.add(belt, new T.HemisphereLight(0x9fb6e2, 0x46415f, 1.0))
  const light = new T.DirectionalLight(0xffdfaf, 3.4)
  light.position.set(-1, 0.6, 0.25)
  scene.add(light)
  const rnd = T.MathUtils.seededRandom
  rnd(1982)
  const o = new T.Object3D()
  for (let i = 0; i < belt.count; i++) {
    const a = rnd() * Math.PI * 2,
      r = 308 + rnd() * 140
    o.position.set(Math.cos(a) * r, -91 + rnd() * 45 + 0.21 * r * Math.cos(a), Math.sin(a) * r)
    const s = 0.21 + Math.pow(rnd(), 5) * 3.5
    if (Math.abs(o.position.x + 106) < 90 && o.position.z > 100) o.position.y -= 95
    o.rotation.set(a, rnd() * 6, rnd() * 6)
    o.scale.set(s, s * (0.44 + rnd() * 0.48), s * (0.5 + rnd()))
    o.updateMatrix()
    belt.setMatrixAt(i, o.matrix)
  }
}

// Dust is drawn behind the ship in camera space. Each particle travels on a
// straight line toward the pilot, stretching radially as thrust increases.
export function driveTrails(scene) {
  const trails = new T.BufferGeometry()
  const samples = []
  for (let i = 0; i < 560; i++) {
    const a = Math.random() * Math.PI * 2
    const spread = 1 + Math.random() * 2
    samples.push(Math.sin(a) * spread, Math.cos(a) * spread, Math.random())
    samples.push(...samples.slice(-3))
  }
  trails.setAttribute('position', new T.Float32BufferAttribute(samples, 3))
  const uniforms = { thrust: { value: 0 }, clock: { value: 0 } }
  const shader = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float thrust,clock;
      varying float light;
      void main(){
        float end=mod(float(gl_VertexID),2.);
        float t=fract(position.z+clock);
        float z=36.-t*35.+end*(.25+thrust*6.);
        gl_Position=projectionMatrix*vec4(position.xy*2.,-z-1.,1.);
        light=thrust*(1.-end)*smoothstep(0.,.48,t)*(.2+position.z);
      }
    `,
    fragmentShader: `
      varying float light;
      void main(){ gl_FragColor=vec4(.54,.82,1.,light); }
    `,
  })
  const streaks = new T.LineSegments(trails, shader)
  streaks.frustumCulled = false
  scene.add(streaks)
  return (dt, power) => {
    uniforms.clock.value = (uniforms.clock.value + dt * (0.28 + power * 1.44)) % 1
    uniforms.thrust.value = T.MathUtils.damp(uniforms.thrust.value, power, 6, dt)
    streaks.visible = uniforms.thrust.value > 0.01
  }
}
