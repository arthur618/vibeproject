import * as T from 'three'
import { $, label } from './hud.js'

const { clamp, lerp, smoothstep } = T.MathUtils
const air = { earth: '#c4e6ff', venus: '#ffcb7c', titan: '#f5b178', mars: '#e59065' }
const handoffStart = 0.345,
  handoffEnd = 0.555

// Only the short overlap needs two views. The near-orbit image dissolves
// unevenly across the local terrain through sunlit wisps or a moving limb.
function blendPass(body) {
  const target = new T.WebGLRenderTarget(1, 1)
  const scene = new T.Scene()
  const camera = new T.Camera()
  const uniforms = {
    globe: { value: target.texture },
    tint: { value: new T.Color(air[body.id] || body.color).convertLinearToSRGB() },
    texel: { value: new T.Vector2() },
    fraction: { value: 0 },
    aspect: { value: 1 },
    air: { value: air[body.id] ? 1 : 0 },
  }
  const layer = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      uniforms,
      vertexShader: `
      varying vec2 st;
      void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
      fragmentShader: `
      varying vec2 st;
      uniform float fraction,aspect,air;
      uniform sampler2D globe;
      uniform vec2 texel;
      uniform vec3 tint;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 q=floor(p), f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(q),hash(q+vec2(1.,0.)),f.x),
                   mix(hash(q+vec2(0.,1.)),hash(q+1.),f.x),f.y);
      }
      void main(){
        vec2 v=(st-.5)*vec2(aspect,1.);
        float pulse=4.*fraction*(1.-fraction);
        vec2 q=v*(4.3-2.8*fraction)+vec2(.4,fraction*.85);
        float cloud=.54*noise(q)+.28*noise(q*2.6)+.13*noise(q*6.)+.05*noise(q*15.);
        float f=fraction+pulse*((cloud-.5)*(.24+.36*air)-v.y*.32);
        float ground=smoothstep(.015,.98,f);
        // Smooth the bright limb locally even on devices rendering at low
        // pixel ratios. Leave the surface texture sharp away from the edge.
        vec2 e=texel*.82;
        vec3 a=texture2D(globe,st+e).rgb, b=texture2D(globe,st-e).rgb;
        vec3 c=texture2D(globe,st+vec2(e.x,-e.y)).rgb;
        vec3 d=texture2D(globe,st+vec2(-e.x,e.y)).rgb;
        float edge=smoothstep(.09,.46,max(length(a-b),length(c-d)));
        vec3 color=mix(texture2D(globe,st).rgb,.25*(a+b+c+d),edge*.66);
        color+=tint*edge*air*.09;
        float mist=pulse*pulse*(.18+.72*air)*smoothstep(.02,.93,cloud);
        vec3 glow=tint*(.82+.48*cloud)+vec3(.19,.14,.085)*air;
        float alpha=1.-ground*(1.-mist);
        vec3 rgb=(color*(1.-ground)*(1.-mist)+glow*mist)/max(alpha,.0001);
        gl_FragColor=vec4(rgb,alpha);
      }
    `,
    }),
  )
  layer.frustumCulled = false
  scene.add(layer)
  const size = new T.Vector2()
  return {
    capture(renderer, space, cam) {
      renderer.getDrawingBufferSize(size)
      const scale = Math.min(1, 1600 / Math.max(size.x, size.y))
      target.setSize(Math.round(size.x * scale), Math.round(size.y * scale))
      uniforms.texel.value.set(1 / target.width, 1 / target.height)
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(space, cam)
      renderer.setRenderTarget(null)
    },
    draw(renderer, progress, aspect) {
      uniforms.fraction.value = (progress - handoffStart) / (handoffEnd - handoffStart)
      uniforms.aspect.value = aspect
      renderer.render(scene, camera)
    },
    dispose() {
      target.dispose()
      layer.geometry.dispose()
      layer.material.dispose()
    },
  }
}

// The camera arcs about the body's centre. Its up axis follows the local
// vertical at the horizon, including approaches starting above a pole.
function orbitArc(body, initial) {
  const cam = initial.clone()
  const start = cam.position.clone().sub(body.pos)
  const height = start.length() / body.r - 1
  start.normalize()
  const axis = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion).projectOnPlane(start)
  if (axis.lengthSq() < 1e-6) axis.set(0, 1, 0).applyQuaternion(cam.quaternion).projectOnPlane(start)
  axis.normalize().negate()
  const vertical = new T.Vector3(),
    tangent = new T.Vector3(),
    look = new T.Vector3()
  const orientation = cam.quaternion.clone()
  cam.near = 0.018
  return function sample(progress, aspect) {
    const t = smoothstep(progress, 0, handoffEnd)
    const distance = 1 + 0.012 + Math.max(0, height - 0.012) * (1 - t) ** 2
    vertical.copy(start).applyAxisAngle(axis, 0.33 * t * t)
    tangent.crossVectors(axis, vertical)
    cam.position.copy(body.pos).addScaledVector(vertical, body.r * distance)
    const lookAngle =
      (Math.asin(1 / distance) - 0.16) * smoothstep(progress, 0.025, 0.325) -
      0.66 * smoothstep(progress, 0.33, 0.555)
    cam.up.copy(tangent).multiplyScalar(Math.cos(lookAngle)).addScaledVector(vertical, Math.sin(lookAngle))
    look
      .copy(cam.position)
      .addScaledVector(vertical, -Math.cos(lookAngle))
      .addScaledVector(tangent, Math.sin(lookAngle))
    cam.lookAt(look)
    cam.quaternion.slerp(orientation, 1 - smoothstep(progress, 0, 0.21))
    cam.rotateZ(0.105 * Math.sin(t * Math.PI * 2))
    cam.aspect = aspect
    cam.fov = lerp(initial.fov, 69, smoothstep(progress, 0, 0.39))
    cam.updateProjectionMatrix()
    return cam
  }
}

export function createPassage({
  body,
  orbitalWeather,
  ascending,
  initial,
  hover,
  renderer,
  space,
  surface,
  ship,
  drawCraft,
  trails,
  yaw,
  pitch,
}) {
  let progress = ascending ? 1 : 0
  let direction = ascending ? -1 : 1
  let paused = false
  let attitude = direction
  const cameraAt = orbitArc(body, initial)
  const composite = blendPass(body)
  const atmospheric = air[body.id] !== undefined
  const route = $('route')
  document.body.classList.add('transit')
  label('routeName', body.name + ' · ' + body.region)
  function reverse() {
    direction = -direction
    if (paused) pause()
  }
  function pause() {
    paused = !paused
    label('routeHold', paused ? '继续' : '悬停')
  }
  function skip() {
    progress = direction > 0 ? 1 : 0
  }
  $('routeReverse').onclick = reverse
  $('routePause').onclick = pause
  $('routeSkip').onclick = skip
  label('routeHold', '悬停')
  function update(dt, aspect, boost) {
    if (!paused) progress = clamp(progress + (direction * dt * (boost ? 2.5 : 1)) / 5.2, 0, 1)
    const p = progress
    const ground = p >= handoffStart
    const orb = p <= handoffEnd
    const down = direction > 0
    const local = 1 - smoothstep(p, handoffStart, 1)
    const phase =
      p < 0.33
        ? down
          ? '近轨切入'
          : '返回近轨'
        : p < handoffEnd
          ? atmospheric
            ? down
              ? '穿越大气'
              : '冲出大气'
            : '掠过地平线'
          : down
            ? hover
              ? '低空拉平'
              : '着陆进场'
            : '爬升离场'
    label('routePhase', phase)
    route.style.setProperty('--progress', 100 * p + '%')
    if (orb) {
      const cam = cameraAt(p, aspect)
      orbitalWeather?.(paused ? 0 : dt, cam, false)
      if (ground) composite.capture(renderer, space, cam)
      else renderer.render(space, cam)
    }
    if (ground) {
      surface.update(paused ? 0 : dt, { aspect, yaw, pitch, hover, approach: local })
      renderer.render(surface.scene, surface.camera)
      if (orb) composite.draw(renderer, p, aspect)
    }
    attitude = T.MathUtils.damp(attitude, direction, 8, dt)
    const glide = smoothstep(p, 0.36, 0.92)
    const bend = Math.sin(Math.PI * p)
    const walk = hover ? 0 : smoothstep(p, 0.83, 1)
    const range = lerp(Math.max(31, 18 / aspect), Math.max(35, 20 / aspect), glide)
    ship.model.position.set(0, range * (lerp(-0.197, -0.179, glide) - walk * 0.48), -range)
    ship.model.rotation.set(
      0.21 + 0.07 * glide + (0.305 * attitude - 0.045) * bend,
      -0.15 * (1 - glide),
      -0.055 * (1 - glide) + 0.32 * Math.sin(2 * Math.PI * p),
    )
    ship.update(dt, 0.18 + 0.82 * bend, !down || bend > 0.72)
    trails(dt, paused ? 0 : 0.26 * bend * bend)
    drawCraft(0, 0.18 + 0.82 * bend, !down || bend > 0.72, {
      walk,
      transit: { p, down, roll: ship.model.rotation.z },
    })
    return down && p === 1 ? 'surface' : !down && p === 0 ? 'orbit' : null
  }
  return {
    get paused() {
      return paused
    },
    update,
    skip,
    pause,
    reverse,
    dispose() {
      document.body.classList.remove('transit')
      $('routeReverse').onclick = $('routePause').onclick = $('routeSkip').onclick = null
      composite.dispose()
    },
  }
}
