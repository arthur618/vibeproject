import * as T from 'three'
import { polarZone, zones, windAt } from './polar-flight.js'

// A salvo of three luminous sondes. Each leaves a ribbon in world space.
// Substepping keeps the curve smooth even during a long frame.
const samples = 58,
  step = 1 / 40
function ribbon() {
  const geometry = new T.BufferGeometry()
  const points = new T.BufferAttribute(new Float32Array(samples * 6), 3)
  const indices = [],
    uv = []
  for (let i = 0; i < samples; i++) {
    const n = 2 * i
    uv.push(0, i / (samples - 1), 1, i / (samples - 1))
    if (i) indices.push(n - 2, n - 1, n, n, n - 1, n + 1)
  }
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('position', points)
  geometry.setIndex(indices)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    uniforms: { color: { value: new T.Color() }, alpha: { value: 1 } },
    vertexShader: `varying vec2 pos;
    void main(){
      pos=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader: `varying vec2 pos;
    uniform vec3 color;
    uniform float alpha;
    void main(){
      float width=abs(pos.x-.5)*2.;
      float core=1.-smoothstep(.0,.18,width);
      gl_FragColor=vec4(color+core*.55,(core+.57*pow(1.-width,2.))*alpha*pow(1.-pos.y,1.3));
      #include <colorspace_fragment>
    }`,
  })
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}

export function polarTracers(scene, site) {
  const origin = new T.Vector3(site.x, -site.depth * 1250, site.z)
  const geometry = new T.IcosahedronGeometry(0.25, 1)
  const housing = new T.CylinderGeometry(0.29, 0.32, 0.33, 10)
  housing.rotateX(Math.PI / 2)
  const plate = new T.BoxGeometry(0.33, 0.14, 0.19)
  const metal = new T.MeshBasicMaterial({ color: 0x273143 })
  const foil = new T.MeshBasicMaterial({ color: 0xffb349 })
  const beacon = new T.TorusGeometry(0.32, 0.027, 6, 20)
  const flow = new T.Vector3(),
    delta = new T.Vector3(),
    side = new T.Vector3()
  const cameraLocal = new T.Vector3()
  const group = new T.Group()
  group.position.copy(origin)
  scene.add(group)
  const probes = Array.from({ length: 6 }, () => {
    const trail = ribbon()
    const lamp = new T.MeshBasicMaterial({ transparent: true, depthWrite: false })
    const head = new T.Mesh(geometry, lamp)
    const shell = new T.Mesh(housing, metal)
    shell.position.z = -0.19
    const ring = new T.Mesh(beacon, lamp)
    for (const sign of [-1, 1]) {
      const panel = new T.Mesh(plate, foil)
      panel.position.set(sign * 0.45, 0, -0.19)
      panel.rotation.y = 0.17 * sign
      head.add(panel)
    }
    head.add(shell, ring)
    group.add(head, trail)
    trail.visible = head.visible = false
    return {
      head,
      trail,
      history: Array.from({ length: samples }, () => new T.Vector3()),
      impulse: new T.Vector3(),
      age: 0,
    }
  })
  let clock = 0,
    slot = 0,
    carry = 0,
    cooldown = 0
  return {
    get cooling() {
      return cooldown > 0
    },
    zone(x, z, depth) {
      return polarZone(x - origin.x, -depth * 1250 - origin.y, z - origin.z)
    },
    wind(x, z, depth) {
      windAt(x - origin.x, -depth * 1250 - origin.y, z - origin.z, clock, flow)
      return Math.round(flow.length())
    },
    launch(x, z, depth, yaw, pitch) {
      const id = this.zone(x, z, depth)
      if (id < 0 || cooldown > 0) return
      cooldown = 1.5
      const color = zones[id].color
      for (let i = -1; i <= 1; i++) {
        const probe = probes[slot]
        slot = (slot + 1) % probes.length
        const { head, trail, impulse, history } = probe
        head.visible = trail.visible = true
        head.material.color.set(color)
        trail.material.uniforms.color.value.set(color)
        probe.age = 0
        const angle = yaw + i * 0.19,
          elevation = pitch + 0.07 - i * 0.045
        impulse.set(
          Math.cos(elevation) * Math.sin(angle),
          Math.sin(elevation),
          -Math.cos(elevation) * Math.cos(angle),
        )
        head.position.set(x - origin.x, -depth * 1250 - origin.y, z - origin.z).addScaledVector(impulse, 7)
        head.position.y -= 1.4
        impulse.multiplyScalar(71)
        for (const point of history) point.copy(head.position)
      }
      return id
    },
    update(dt, camera) {
      cooldown = Math.max(0, cooldown - dt)
      carry += dt
      while (carry >= step) {
        clock += step
        carry -= step
        for (const p of probes) {
          if (!p.head.visible) continue
          const point = p.head.position
          p.age += step
          if (p.age >= 3) {
            p.head.visible = p.trail.visible = false
            continue
          }
          windAt(point.x, point.y, point.z, clock, flow)
          point
            .addScaledVector(flow, step * (1 - Math.exp(-p.age * 2)))
            .addScaledVector(p.impulse, step * Math.exp(-p.age * 1.45))
          const tail = p.history.pop()
          p.history.unshift(tail.copy(point))
        }
      }
      cameraLocal.copy(camera.position).sub(origin)
      for (const { head, trail, history, age } of probes) {
        if (!head.visible) continue
        head.quaternion.copy(camera.quaternion)
        head.rotateZ(age * 1.8)
        head.scale.setScalar(
          (0.47 + 0.73 * T.MathUtils.smoothstep(age, 0, 0.5)) * (1 - T.MathUtils.smoothstep(age, 1.8, 3)),
        )
        const fade = 1 - T.MathUtils.smoothstep(age, 1.8, 3)
        trail.material.uniforms.alpha.value = head.material.opacity = fade
        const attr = trail.geometry.attributes.position
        for (let i = 0; i < samples; i++) {
          const a = history[i]
          delta.subVectors(history[Math.max(i - 1, 0)], history[Math.min(i + 1, samples - 1)])
          side
            .subVectors(cameraLocal, a)
            .cross(delta)
            .normalize()
            .multiplyScalar(0.46 + i * 0.009)
          attr.setXYZ(i * 2, a.x - side.x, a.y - side.y, a.z - side.z)
          attr.setXYZ(i * 2 + 1, a.x + side.x, a.y + side.y, a.z + side.z)
        }
        attr.needsUpdate = true
      }
    },
    dispose() {
      group.removeFromParent()
      geometry.dispose()
      beacon.dispose()
      metal.dispose()
      foil.dispose()
      housing.dispose()
      plate.dispose()
      for (const p of probes) {
        p.trail.material.dispose()
        p.trail.geometry.dispose()
        p.head.material.dispose()
      }
    },
  }
}
