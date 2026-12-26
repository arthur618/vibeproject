import * as T from 'three'
import { hash } from './surface-terrain.js'

const { smoothstep, clamp } = T.MathUtils
export const deposits = [
  { x: 28, z: -305, name: '明亮冰斑', note: '水星极区部分冷阱的高反射表层与裸露水冰相符。', tint: 0x69dafa },
  { x: 1, z: -329, name: '覆尘冰层', note: '较暗的覆盖物能够隔热，下面仍可能保存水冰。', tint: 0x94aeff },
  {
    x: 60,
    z: -320,
    name: '混合冻土',
    note: '冰与细碎岩屑混杂的样本可帮助研究挥发物的埋藏过程。',
    tint: 0x73ffe7,
  },
]

// Fit irregular, overlapping frost plates to the crater. Most of the
// outcrop stays below knee height, with bare ground at the drill point.
function frost(site, i, height, time, scan) {
  const group = new T.Group()
  group.position.copy(site)
  const uniforms = {
    time,
    scan,
    tint: { value: new T.Color(deposits[i].tint) },
    emphasis: { value: 0 },
    dust: { value: [0.08, 0.74, 0.43][i] },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 n,p,eye;
      void main(){
        p=(instanceMatrix*vec4(position,1.)).xyz;
        n=normalize(mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),
          dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));
        vec4 world=modelMatrix*vec4(p,1.);
        eye=cameraPosition-world.xyz;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      varying vec3 n,p,eye;
      uniform float time,scan,emphasis,dust;
      uniform vec3 tint;
      void main(){
        vec3 N=normalize(n),V=normalize(eye);
        float rim=pow(1.-abs(dot(N,V)),2.);
        float a=sin(p.x*1.9+p.z*.5)+sin(p.z*3.2-p.x*.3);
        float veins=1.-smoothstep(.02,.17,abs(sin(21.*p.y+a)));
        float face=clamp(dot(N,normalize(vec3(-.52,.7,.38))),0.,1.);
        float glint=pow(max(0.,dot(reflect(-V,N),normalize(vec3(.37,.6,-.54)))),32.);
        float mask=smoothstep(.29,.9,dust+.22*a+.19*N.z);
        vec3 ice=tint*(.047+face*.19+rim*.36+veins*.113);
        vec3 stone=vec3(.068,.052,.045)*(.38+face+veins*.6);
        vec3 col=mix(ice,stone,mask)+glint*.9;
        col+=tint*emphasis*(.19*rim+.25*exp(-.8*length(p)));
        float ring=abs(length(p.xz)-mod(time*4.,10.));
        col+=tint*scan*(.09+.54*exp(-3.2*ring)+.12*veins);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  })
  const count = 430
  const mesh = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), mat, count)
  const obj = new T.Object3D()
  for (let j = 0; j < count; j++) {
    const rnd = (k) => hash(j + 633 * i, k + 91)
    const angle = j * 2.39996
    const r = 0.61 + Math.sqrt(rnd(1)) * 7.2
    let dx = Math.cos(angle) * r,
      dz = Math.sin(angle) * r
    if (i === 1) dz *= 0.64
    if (i === 2) dx *= 0.69
    const size = (0.24 + 0.96 * rnd(2)) * (1.2 - 0.088 * r)
    const ridge = smoothstep(r, 2, 4) * (1 - smoothstep(r, 5, 7.2))
    obj.position.set(dx, height(site.x + dx, site.z + dz) - site.y - 0.08, dz)
    obj.scale.set(
      size * (0.58 + rnd(3)),
      size * (0.24 + ridge * rnd(4) * [1.41, 0.48, 0.93][i]),
      size * (0.55 + rnd(5)),
    )
    obj.rotation.set(0.17 - rnd(6) * 0.34, angle * 0.13, rnd(7) * 0.64 - 0.32)
    obj.updateMatrix()
    mesh.setMatrixAt(j, obj.matrix)
  }
  group.add(mesh)
  return { group, uniforms }
}

// Remote corer with independently rotating chuck, extending screw and
// lights. No dependence on the ship overlay or third-person viewpoint.
function rig() {
  const root = new T.Group(),
    drill = new T.Group()
  const metal = new T.MeshStandardMaterial({ color: 0x9faec0, metalness: 0.32, roughness: 0.4 })
  const gold = new T.MeshStandardMaterial({ color: 0xff9428, metalness: 0.18, roughness: 0.51 })
  const dark = new T.MeshStandardMaterial({ color: 0x1d2b44, metalness: 0.26, roughness: 0.61 })
  const lamp = new T.MeshBasicMaterial({ color: 0x97ffff })
  // Use a local fixed key light on the probe. Planet materials use their
  // own terrain shadows and are not affected by this light.
  const light = new T.HemisphereLight(0xfffaff, 0x89b6ee, 2.6)
  root.add(light)
  const box = new T.BoxGeometry(),
    cylinder = new T.CylinderGeometry(1, 1, 1, 24)
  function part(owner, geo, mat, x, y, z, w, h, d) {
    const mesh = new T.Mesh(geo, mat)
    mesh.position.set(x, y, z)
    mesh.scale.set(w, h, d)
    owner.add(mesh)
    return mesh
  }
  part(root, cylinder, dark, 0, 0, 0, 0.94, 0.55, 0.94)
  part(root, cylinder, gold, 0, 0.24, 0, 0.84, 0.33, 0.84)
  part(root, cylinder, metal, 0, 0.5, 0, 0.48, 0.21, 0.48)
  part(root, cylinder, lamp, 0, -0.13, 0, 0.96, 0.07, 0.96)
  const arm = new T.Group()
  root.add(arm)
  for (let j = 0; j < 4; j++) {
    const bracket = new T.Group()
    bracket.rotation.y = (j * Math.PI) / 2 + 0.5
    arm.add(bracket)
    part(bracket, box, metal, 1, 0, 0, 1.15, 0.14, 0.22)
    part(bracket, cylinder, gold, 1.47, 0, 0, 0.34, 0.52, 0.34)
    part(bracket, cylinder, dark, 1.47, -0.32, 0, 0.27, 0.15, 0.27)
    part(bracket, cylinder, lamp, 1.47, -0.43, 0, 0.21, 0.1, 0.21)
    part(bracket, box, dark, 0.85, 0.26, 0, 0.31, 0.32, 0.16)
  }
  root.add(drill)
  part(drill, cylinder, metal, 0, -0.5, 0, 0.116, 1, 0.116)
  for (let j = 0; j < 14; j++)
    part(drill, cylinder, j % 3 ? gold : dark, 0, -0.04 - j * 0.071, 0, 0.18, 0.028, 0.18).rotation.z = 0.15
  const halo = new T.Mesh(
    new T.RingGeometry(0.25, 1.7, 40),
    new T.MeshBasicMaterial({
      color: 0x6ddfff,
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  halo.rotation.x = -Math.PI / 2
  const chips = new T.InstancedMesh(new T.OctahedronGeometry(0.055), lamp, 90)
  chips.frustumCulled = false
  const dot = new T.Object3D()
  const group = new T.Group()
  group.add(root, halo, chips)
  group.visible = false
  function animate(t, origin, site) {
    group.visible = true
    const drop = smoothstep(t, 0, 1.12),
      rise = smoothstep(t, 3.3, 4.2)
    root.position.lerpVectors(origin, site, drop - rise)
    root.position.y += 2.36 + Math.sin(t * 4) * 0.06 + Math.sin(Math.PI * (drop - rise)) * 3
    root.rotation.y = 0.25 * t
    const power = smoothstep(t, 0.94, 1.52) * (1 - smoothstep(t, 2.87, 3.27))
    drill.scale.y = 0.37 + power * 2.36
    drill.rotation.y = t * 13
    halo.position.copy(site)
    halo.position.y += 0.19
    halo.material.opacity = power * (0.36 + 0.21 * Math.sin(t * 19))
    chips.visible = power > 0.05
    if (!chips.visible) return
    for (let j = 0; j < 90; j++) {
      const a = j * 2.4,
        v = (t * 1.2 + j * 0.618) % 1
      const r = 0.24 + v * (0.5 + hash(j, 8) * 1.6)
      dot.position
        .set(Math.cos(a) * r, 4 * v * (1 - v) * (0.42 + hash(j, 30) * 1.6), Math.sin(a) * r)
        .add(site)
      dot.scale.setScalar((1 - v) * power)
      dot.rotation.set(t * 3, a, v)
      dot.updateMatrix()
      chips.setMatrixAt(j, dot.matrix)
    }
    chips.instanceMatrix.needsUpdate = true
  }
  return { group, animate }
}

export function mercuryIce(scene, shared, height, collected) {
  const sites = deposits.map(({ x, z }) => new T.Vector3(x, height(x, z), z))
  const fields = sites.map((s, i) => frost(s, i, height, shared.time, shared.mercuryScan))
  for (const field of fields) scene.add(field.group)
  const bot = rig(),
    origin = new T.Vector3()
  scene.add(bot.group)
  let active = -1,
    elapsed = 0,
    selected = -1
  return {
    select(id) {
      selected = id
    },
    drill(status, position) {
      if (active >= 0 || !status?.ready || collected.has(status.id)) return false
      active = status.id
      origin.copy(position)
      elapsed = 0
      return true
    },
    update(dt, player, yaw) {
      const range = (site) => Math.hypot(site.x - player.x, site.z - player.z)
      const distance = range({ x: 30, z: -310 })
      const exposure = 1 - smoothstep(distance, 65, 138)
      shared.mercuryScan.value = exposure
      let finished = -1
      if (active !== -1) {
        elapsed += dt
        bot.animate(elapsed, origin, sites[active])
        if (elapsed >= 4.2) {
          bot.group.visible = false
          finished = active
          collected.add(active)
          active = selected = -1
        }
      }
      let id = active !== -1 ? active : collected.has(selected) ? -1 : selected
      if (id < 0)
        sites.forEach((s, i) => {
          if (!collected.has(i) && (id < 0 || range(s) < range(sites[id]))) id = i
        })
      fields.forEach((field, i) => {
        field.group.visible = distance < 510
        field.uniforms.emphasis.value = Number(i === id) * exposure
      })
      if (id === -1) return { id, distance, finished }
      const site = sites[id],
        dx = site.x - player.x,
        dz = site.z - player.z
      const angle = Math.atan2(dx, -dz) - yaw
      const horizontal = range(site)
      const delta = site.y - player.y
      return {
        id,
        finished,
        distance,
        horizontal,
        delta,
        angle: Math.atan2(Math.sin(angle), Math.cos(angle)),
        ready: active < 0 && horizontal <= 24 && Math.abs(delta) < 19,
        drilling: active >= 0,
        progress: active >= 0 ? elapsed / 4.2 : 0,
        site,
      }
    },
  }
}

// Approach from the current heading, braking before the coring site so
// the sampler is in view. Reuse the flight model and terrain lookahead.
export function locateIce(id) {
  let initial = 0
  const guide = (dt, state, yaw, pitch) => {
    const target = deposits[id],
      dx = target.x - state.x,
      dz = target.z - state.z
    const distance = Math.hypot(dx, dz)
    if (!initial) initial = Math.max(16, distance)
    const error = Math.atan2(dx, -dz) - state.heading
    const angle = Math.atan2(Math.sin(error), Math.cos(error))
    const turn = clamp(angle * 2.4, -1, 1)
    const aim = -0.55
    const clearance = 7 + smoothstep(distance, 40, 130) * 38
    const done = distance < 15 && Math.abs(angle) < 0.06 && state.altitude < 11
    return {
      yaw: yaw + turn * dt * 1.45,
      pitch: pitch + (aim - pitch) * (1 - Math.exp(-dt * 3)),
      turn,
      clearance,
      forward: Math.max(0, Math.cos(angle)) ** 3 * clamp((distance - 13) / 21, 0, 0.64),
      progress: clamp(100 * (1 - (distance - 13) / Math.max(initial - 13, 1)), 0, 100),
      done,
    }
  }
  guide.deposit = id
  return guide
}
