import * as T from 'three'
import { deepLight, solarInterior } from './solar-interior.js'
import { orbitalSun } from './solar-disk.js'
import { solarAltitude } from './solar-route.js'
import { plasmaArches, closeSurface, solarRadius, granulation } from './solar-plasma.js'

const globeVert = `
  varying vec3 point,normalV,view;
  void main(){
    point=position;
    normalV=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    view=-p.xyz;
    gl_Position=projectionMatrix*p;
  }
`
const starMap = new T.TextureLoader().load('./assets/planets/sun.jpg')
starMap.wrapS = starMap.wrapT = T.RepeatWrapping
const clock = { value: 0 }

export function createSun() {
  return orbitalSun(globeVert, clock, starMap)
}

// This is a false-colour volume visualisation. At the photosphere we
// transition from looking out across the limb to travelling inside plasma.
export function createSolarFlight() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.1, 6000)
  const globe = new T.Mesh(
      new T.SphereGeometry(1, 128, 88),
      new T.ShaderMaterial({
        uniforms: { albedo: { value: starMap }, seconds: clock, granulesMap: { value: granulation() } },
        vertexShader: globeVert,
        fragmentShader: closeSurface,
      }),
    ),
    arcs = plasmaArches(clock, starMap)
  globe.add(arcs)
  scene.add(globe)
  globe.scale.setScalar(solarRadius)
  globe.position.y = -solarRadius
  const u = {
    seconds: clock,
    plasma: { value: starMap },
    depth: { value: 0 },
    axes: { value: new T.Matrix3() },
    ratio: { value: 1 },
    extent: { value: 0.543 },
    pulse: { value: 0 },
  }
  const interior = solarInterior(scene, camera, u)
  const volume = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
    ${deepLight}
    uniform sampler2D plasma;
    void main(){
      vec3 ray=direction();
      vec2 p=ray.xy*.34+ray.z*vec2(.23,.15);
      float t=seconds*.014;
      vec2 wander=cameraPosition.xz*.00045+vec2(-t,t*.24);
      float gas=texture2D(plasma,p*.5+wander).g;
      float flare=pow(max(0.,dot(ray,normalize(vec3(.31,.11,-1.)))),30.);
      float horizon=exp(-abs(ray.y+.16)*4.);
      float glow=horizon*(.34+gas*.65)+flare*.77;
      vec3 upper=vec3(.114,.007,.025)+vec3(.96,.33,.064)*glow;
      float chrom=smoothstep(.08,.225,depth);
      upper+=chrom*vec3(.44,.036,.055)*(.6+gas);
      float veil=.32*smoothstep(.02,.22,depth);
      veil+=.52*smoothstep(-.46,.02,ray.y)*(1.-smoothstep(.19,.255,depth));
      if(depth<=.23){
        gl_FragColor=vec4(upper,veil);
        return;
      }
      vec3 c=interior(ray);
      float blend=smoothstep(.23,.312,depth);
      gl_FragColor=vec4(mix(upper,c,blend),mix(veil,1.,blend));
    }`,
    }),
  )
  volume.renderOrder = 4
  volume.frustumCulled = false
  scene.add(volume)
  const geom = new T.BufferGeometry()
  const starts = new Float32Array(3200 * 3)
  for (let i = 0; i < starts.length; i++) starts[i] = (Math.random() - 0.5) * 132
  geom.setAttribute('position', new T.BufferAttribute(starts, 3))
  const sparks = new T.Points(
    geom,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      uniform float seconds,depth;
      varying float a;
      void main(){
        vec3 axis=position+seconds*vec3(.9,1.2+fract(position.z)*7.,-1.);
        vec3 p=mod(axis-cameraPosition+66.,132.)-66.;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
        gl_PointSize=min(10.,(50.+40.*fract(position.x))/max(2.,length(p)));
        a=(1.-smoothstep(25.,65.,length(p)))*(.56+.4*sin(position.y+seconds*2.));
      }`,
      fragmentShader: `
      varying float a;uniform float depth;
      void main(){gl_FragColor=vec4(mix(vec3(1.,.58,.14),vec3(.74,.9,1.),smoothstep(.5,.72,depth)),
         a*(1.-smoothstep(.06,.5,distance(gl_PointCoord,vec2(.5)))));}
    `,
    }),
  )
  sparks.renderOrder = 6
  sparks.frustumCulled = false
  scene.add(sparks)
  function update(
    dt,
    { depth, x, z, yaw, pitch, aspect, scan, view, quality, frameDt, fusionTime, eruption = 0 },
  ) {
    clock.value += dt
    const alt = solarAltitude(depth)
    // Follow a curved path, without ever driving off the surface patch.
    const a = z / solarRadius,
      b = x / solarRadius
    camera.position.set(x, alt, z)
    globe.position.set(x, -solarRadius, z)
    globe.rotation.set(-a, 0, b)
    globe.visible = depth < 0.312
    arcs.material.uniforms.eruption.value = eruption
    arcs.material.uniforms.fade.value = 1 - T.MathUtils.smoothstep(depth, 0.22, 0.31)
    camera.rotation.set(pitch - 0.16 * (1 - T.MathUtils.smoothstep(depth, 0.17, 0.34)), -yaw, 0, 'YXZ')
    if (camera.aspect !== aspect) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    }
    view?.(camera)
    camera.updateMatrixWorld()
    u.axes.value.setFromMatrix4(camera.matrixWorld)
    u.depth.value = depth
    u.ratio.value = aspect
    u.extent.value = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom
    u.pulse.value = scan ? 1 : 0
    interior.update(frameDt ?? dt, quality, fusionTime)
  }
  function dispose() {
    interior.dispose()
    globe.material.uniforms.granulesMap.value.dispose()
    scene.traverse((obj) => {
      if (!obj.isMesh && !obj.isPoints) return
      obj.geometry.dispose()
      obj.material.dispose()
    })
    scene.clear()
  }
  return { scene, camera, update, dispose }
}
