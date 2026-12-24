import * as T from 'three'

// A probe renders two slices of the illuminated sample volume, not a
// claim that the mantle or the core contains a navigable open cave.
function field(seed) {
  const size = 256,
    pixels = new Uint8Array(size * size * 4)
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
  for (let i = 0; i < pixels.length; i++) pixels[i] = random() * 256
  const texture = new T.DataTexture(pixels, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipMapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}
const rockVertex = `
uniform sampler2D field;
uniform float clock,phase,side,liquid;
varying vec3 wp;
varying float elevation;
float ridge(vec2 p){
  vec4 n=texture2D(field,p/256.);
  return abs(n.x*2.-1.)*.67+n.y*.33;
}
void main(){
  vec2 pos=position.xy + floor(cameraPosition.xz*.5890411)*1.6976744;
  vec2 uv=pos*.019+vec2(phase*7.,side*11.);
  uv+=vec2(liquid*.17*clock,.4*sin(uv.x+phase));
  float h= .61*ridge(uv)+.27*ridge(uv*2.3)+.08*ridge(uv*6.)+.04*ridge(uv*17.);
  float amp=mix(38.,13.,liquid);
  elevation=h;
  wp=vec3(pos.x,side*(8.+amp*h*h+4.*sin(pos.y*.08+pos.x*.05+clock*liquid)),pos.y);
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const rockFragment = `
uniform sampler2D field;
uniform vec3 stone,haze;
uniform float side,clock,heat,ice,liquid,scanT;
varying vec3 wp;
varying float elevation;
void main(){
  vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
  vec3 eye=cameraPosition-wp;
  float d=length(eye);
  vec2 uv=(wp.xz+vec2(wp.y*.8,wp.y*.35))*.0016;
  uv.y+=side*.4;
  uv.x+=clock*liquid*.0014;
  vec4 coarse=texture2D(field,uv*.15);
  vec4 grain=texture2D(field,uv+coarse.xy*.002);
  vec4 fine=texture2D(field,uv*6.);
  float rock=.55*coarse.r+.3*grain.g+.15*fine.b;
  float strata=sin(wp.y*1.7+coarse.b*8.+grain.r+fine.b*.17);
  float seam=abs(rock-.48);
  float vein=exp(-seam*57.);
  vec3 key=normalize(vec3(.54,-side,.24));
  float light=.11+.34*max(0.,dot(n,key))+.9*max(0.,dot(n,normalize(eye)))/(1.+d*d*.002);
  vec3 c=stone*(.44+rock*.9+strata*.08+grain.g*.15+fine.g*.13)*light;
  float shine=pow(max(0.,dot(reflect(-normalize(eye),n),key)),12.);
  c+=shine*stone*(.18+ice+liquid*.5);
  c+=vec3(.21,.68,.93)*ice*(vein*.82+pow(coarse.g,6.)*.45);
  c=mix(c,vec3(1.,.24,.012)*(.18+1.45*vein+pow(1.-elevation,4.)+grain.b*.17)+vec3(.34,.38,.14)*pow(vein,2.),heat*.84);
  float glow=pow(max(0.,.6-elevation),2.);
  c+=glow*stone*.55;
  c=mix(haze,c,exp(-d*.022));
  float ping=1.-smoothstep(.3,2.5,abs(d-scanT));
  c+=vec3(.13,.84,1.)*ping;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`

export function createProbe(body, profile) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(55, 1, 0.08, 280)
  const seed = body.id.split('').reduce((v, c) => v * 31 + c.charCodeAt(0), 1)
  const texture = field(seed)
  const uniforms = {
    field: { value: texture },
    stone: { value: new T.Color(body.color) },
    haze: { value: new T.Color() },
    phase: { value: 0 },
    clock: { value: 0 },
    heat: { value: 0 },
    ice: { value: 0 },
    liquid: { value: 0 },
    scanT: { value: -1 },
  }
  scene.background = uniforms.haze.value
  const geo = new T.PlaneGeometry(292, 292, 172, 172)
  const walls = [-1, 1].map((side) => {
    const mesh = new T.Mesh(
      geo,
      new T.ShaderMaterial({
        vertexShader: rockVertex,
        fragmentShader: rockFragment,
        side: T.DoubleSide,
        uniforms: { ...uniforms, side: { value: side } },
      }),
    )
    mesh.frustumCulled = false
    scene.add(mesh)
    return mesh
  })
  const pos = new Float32Array(2100 * 3)
  for (let i = 0; i < pos.length; i++) pos[i] = Math.random() * 2 - 1
  const dust = new T.Points(
    new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(pos, 3)),
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
    uniform float phase,clock,heat;
    varying float a;
    void main(){
      vec3 bounds=vec3(86.,25.,86.);
      vec3 p=position*bounds+vec3(clock*.32,phase*260.+clock*(.25+heat*3.),0.);
      p=mod(p-cameraPosition+bounds*.5,bounds)-bounds*.5;
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
      gl_PointSize=clamp(22./max(1.,length(p)),1.,6.);
      a=(1.-smoothstep(12.,40.,length(p)))*(.3+.28*sin(clock+position.x*67.));
    }`,
      fragmentShader: `
    varying float a; uniform float heat;
    void main(){
      gl_FragColor=vec4(mix(vec3(.64,.94,1.),vec3(1.,.64,.2),heat),a*(1.-smoothstep(.25,.5,distance(gl_PointCoord,vec2(.5)))));
    }`,
    }),
  )
  dust.frustumCulled = false
  scene.add(dust)
  const tones = profile.layers.map((l) => {
    // Distinguish the dominant phase from trace material (for example
    // small amounts of ice in Martian soil do not make it an ice shell).
    const ice = /冰|海洋|卤水|含液|裂谷/.test(l.name)
    const melt = /海洋|卤水|液态|含液|熔融/.test(l.name)
    const heat = ice
      ? 0
      : /金属|内核|外核|富铁|熔融/.test(l.name)
        ? 0.95
        : /地幔|岩幔|火山/.test(l.name)
          ? 0.36
          : 0
    const color = new T.Color(l.color)
    const haze = color.clone().multiplyScalar(0.18)
    if (ice) haze.lerp(new T.Color('#0d94ba'), 0.62)
    if (heat) haze.lerp(new T.Color('#f57b38'), heat * 0.84)
    return { color, haze, heat, ice: +ice, liquid: +melt }
  })
  let ping = -3
  function update(dt, { x, z, layer, yaw, pitch, aspect, depth, scan }) {
    const tone = tones[layer]
    const blend = uniforms.clock.value === 0 ? 1 : 1 - Math.exp(-dt * 6)
    uniforms.stone.value.lerp(tone.color, blend)
    uniforms.haze.value.lerp(tone.haze, blend)
    for (const key of ['ice', 'heat', 'liquid'])
      uniforms[key].value = T.MathUtils.lerp(uniforms[key].value, tone[key], blend)
    ping = scan ? Math.max(ping, 0) + dt * 82 : -3
    uniforms.scanT.value = ping
    uniforms.clock.value += dt
    uniforms.phase.value = depth
    camera.position.set(x, 0, z)
    camera.rotation.set(pitch - 0.077, -yaw, 0, 'YXZ')
    if (camera.aspect !== aspect) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    }
  }
  function dispose() {
    texture.dispose()
    geo.dispose()
    walls.forEach((w) => w.material.dispose())
    dust.geometry.dispose()
    dust.material.dispose()
    scene.clear()
  }
  return { scene, camera, update, dispose }
}
