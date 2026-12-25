import * as T from 'three'
import { europaShaft, shaftCenter, SHAFT_LENGTH } from './europa-shaft.js'
import { aperture } from './ice-aperture.js'

const { damp, clamp, smoothstep } = T.MathUtils
export const cores = [
  {
    name: '封存气泡',
    note: '冰中封闭的气泡可能保留冻结时的气体成分。',
    depth: 75,
    x: 3.7,
    y: 1.8,
    tint: 0x68fff7,
  },
  {
    name: '浓盐水囊',
    note: '水结冰时会排出盐分，残余液体的凝固点可能更低。',
    depth: 179,
    x: -4,
    y: -1,
    tint: 0xffad45,
  },
  {
    name: '再冻结冰晶',
    note: '裂隙中的水再次冻结时，生长方向可能留下热流的痕迹。',
    depth: 286,
    x: 2.7,
    y: -3.1,
    tint: 0xc09aff,
  },
]

// Suspended inclusions, with a rotating pair of broken sonar arcs.
// Fade before reaching the lens so that a close pass never fills the viewport.
function specimen(core, i) {
  const group = new T.Group(),
    sample = new T.Group()
  shaftCenter(core.depth, group.position)
  group.position.x += core.x
  group.position.y += core.y
  const geometry = new T.IcosahedronGeometry(1, i === 2 ? 0 : 2)
  const shell = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { hue: { value: new T.Color(core.tint) }, gain: { value: 0 } },
    vertexShader: `
      varying vec3 n;
      varying vec3 v;
      void main(){
        n=normalize(normalMatrix*normal);
        vec4 eye=modelViewMatrix*vec4(position,1.);
        v=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec3 n;
      varying vec3 v;
      uniform vec3 hue;
      uniform float gain;
      void main(){
        vec3 normal=normalize(n);
        float rim=pow(1.-abs(dot(normalize(v),normal)),2.);
        float lamp=pow(max(dot(normal,normalize(vec3(-.42,.55,.75))),0.),18.);
        gl_FragColor=vec4(hue*(.52+rim*1.8)+vec3(lamp+.38*rim),gain*(.32+.64*rim+.45*lamp));
        #include <colorspace_fragment>
      }`,
  })
  for (let j = 0; j < 14; j++) {
    const m = new T.Mesh(geometry, shell)
    const a = j * 2.4,
      r = 0.29 * Math.sqrt(j)
    m.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.52 * Math.sin(j * 1.45))
    m.scale.setScalar(j === 0 ? 0.61 : 0.14 + 0.19 * (0.5 + 0.5 * Math.cos(j * 1.37)))
    if (i === 1) m.scale.y *= 1.65
    if (i === 2) {
      m.scale.y *= 3.2
      m.scale.x *= 0.65
      m.rotation.z = a
    }
    sample.add(m)
  }
  group.add(sample)
  const arc = new T.TorusGeometry(2, 0.045, 5, 52, 2.62)
  const light = new T.MeshBasicMaterial({ color: core.tint, transparent: true, depthWrite: false })
  const ring = new T.Group()
  for (const angle of [0, Math.PI]) {
    const m = new T.Mesh(arc, light)
    m.rotation.z = angle
    ring.add(m)
  }
  group.add(ring)
  return {
    group,
    update(time, d, seen, pulse) {
      const fade = smoothstep(d, 3, 10) * (1 - smoothstep(d, 44, 79))
      group.visible = fade > 0
      sample.rotation.set(time * 0.28, time * 0.59, i + 0.14 * time)
      sample.position.y = 0.17 * Math.sin(1.5 * time)
      shell.uniforms.gain.value = fade * (seen ? 0.54 : 1)
      ring.rotation.z = time * 0.85
      ring.scale.setScalar(1 + pulse * 1.2 + 0.045 * Math.sin(time * 3))
      light.opacity = fade * (seen ? pulse : 1)
    },
    dispose() {
      group.removeFromParent()
      for (const o of [geometry, shell, arc, light]) o.dispose()
    },
  }
}

export function iceCrossing(log, returning = false) {
  const shaft = europaShaft(),
    portal = aperture()
  const specimens = cores.map(specimen)
  for (const s of specimens) shaft.scene.add(s.group)
  const camera = new T.PerspectiveCamera(69, 1, 0.08, 480)
  let turn = Number(returning),
    time = 0,
    flash = -1,
    pulse = 0
  const offset = new T.Vector2(),
    aim = new T.Vector3(),
    backward = new T.Object3D()
  const flight = {
    camera,
    offset,
    guide: true,
    paused: false,
    slow: false,
    dir: returning ? -1 : 1,
    depth: returning ? SHAFT_LENGTH : 0,
    speed: 0,
    bank: 0,
    done: false,
    get progress() {
      return this.depth / SHAFT_LENGTH
    },
    stopAt: null,
    locate(i) {
      if ((cores[i].depth - this.depth) * this.dir < 0) this.reverse()
      this.guide = true
      this.stopAt = i
      this.paused = false
    },
    get index() {
      if (this.stopAt !== null) return this.stopAt
      let best = -1
      for (let i = 0; i < cores.length; i++) {
        const delta = (cores[i].depth - this.depth) * this.dir
        if (log.has(i) || delta < -9) continue
        if (best === -1 || delta < (cores[best].depth - this.depth) * this.dir) best = i
      }
      return best
    },
    get ready() {
      const c = cores[this.index]
      return !!c && Math.abs(c.depth - this.depth) <= 32 && Math.hypot(c.x - offset.x, c.y - offset.y) <= 2.4
    },
    sample() {
      if (!this.ready) return
      flash = this.index
      this.stopAt = null
      log.add(flash)
      pulse = 1
      return cores[flash]
    },
    reverse() {
      this.stopAt = null
      this.dir *= -1
      this.paused = false
    },
    move(x, y) {
      if (!x && !y) return
      this.stopAt = null
      this.guide = false
      offset.x += x * this.dir
      offset.y += y
      offset.clampLength(0, 5.6)
    },
    update(dt, { aspect, right = 0, vertical = 0, forward = 0, boost = false }) {
      time += dt
      pulse = Math.max(0, pulse - dt * 1.6)
      shaft.update(time)
      const goal = Number(this.dir < 0)
      turn += clamp(goal - turn, -dt * 1.25, dt * 1.25)
      const c = cores[this.index],
        distance = c ? Math.abs(c.depth - this.depth) : Infinity
      this.move(right * dt * 7, vertical * dt * 7)
      const old = offset.x
      if (this.guide) {
        const weight = 1 - smoothstep(distance, 34, 74)
        offset.x = damp(offset.x, (c?.x || 0) * weight, 3, dt)
        offset.y = damp(offset.y, (c?.y || 0) * weight, 3, dt)
      }
      this.bank = damp(
        this.bank,
        clamp(right * 0.29 + (offset.x - old) * this.dir * 0.45, -0.36, 0.36),
        5,
        dt,
      )
      const cruise = 24 - (this.guide ? 13 * (1 - smoothstep(distance, 21, 41)) : 0)
      this.speed =
        this.paused || turn !== goal
          ? 0
          : (this.slow ? 0.32 : 1) * (boost ? 58 : cruise + forward * (forward > 0 ? 24 : cruise * 0.79))
      this.depth = clamp(this.depth + this.speed * this.dir * dt, 0, SHAFT_LENGTH)
      if (this.stopAt !== null && turn === goal && (c.depth - this.depth) * this.dir <= 17) {
        // A journal request stops at the selected core. Let the lateral
        // autopilot finish aligning even if the player arrived at full boost.
        this.paused = true
        this.speed = 0
        this.stopAt = null
      }
      this.done = this.speed > 0 && (this.dir > 0 ? this.depth >= SHAFT_LENGTH : this.depth <= 0)
      shaftCenter(this.depth, camera.position)
      camera.position.x += offset.x
      camera.position.y += offset.y
      // Solve both tangents at the same cross-section, then ease the
      // half-turn without snapping to the opposite bend on the first frame.
      shaftCenter(this.depth + 21, aim)
      aim.x += offset.x * 0.69
      aim.y += offset.y * 0.69
      camera.lookAt(aim)
      if (turn > 0) {
        shaftCenter(this.depth - 21, aim)
        aim.x += offset.x * 0.69
        aim.y += offset.y * 0.69
        backward.position.copy(camera.position)
        // Object3D faces +Z, camera faces -Z.
        backward.lookAt(aim)
        const blend = smoothstep(turn, 0, 1)
        camera.quaternion.slerp(backward.quaternion, blend)
        camera.rotateY(blend * Math.PI)
      }
      camera.rotateZ(-this.bank * 0.26)
      if (camera.aspect !== aspect) {
        camera.aspect = aspect
        camera.updateProjectionMatrix()
      }
      specimens.forEach((s, i) =>
        s.update(time, (cores[i].depth - this.depth) * this.dir, log.has(i), i === flash ? pulse : 0),
      )
    },
    render(renderer, surface, ocean) {
      portal.draw(
        renderer,
        shaft.scene,
        camera,
        this.progress < 0.5 ? surface : ocean,
        Math.min(this.depth, SHAFT_LENGTH - this.depth) / 32,
        this.progress < 0.5,
        time,
      )
    },
    dispose() {
      for (const s of specimens) s.dispose()
      portal.dispose()
      shaft.dispose()
    },
  }
  return flight
}
