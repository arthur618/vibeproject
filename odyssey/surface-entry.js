import * as THREE from 'three'
import { hash } from './surface-terrain.js'

// A local band of stratified vapour. Integrate the ray inside its actual
// altitude interval so that the same banks move past the windows on ascent.
// The terrain and the volumetric pass sample the same travelling field.
// Its reference level is fixed in the world rather than tied to the pilot.
export const cloudField = `
  float bankDensity(vec2 p,float h){
    vec2 q=p*vec2(.000038,.000065)+vec2(.00021,-.00005)*time+h*vec2(.0012,.0007);
    float n=.57*texture2D(grit,q).r+.31*texture2D(grit,q*2.77+.17).r+.12*texture2D(grit,q*9.1).r;
    return smoothstep(.45,.68,n+.09*weather.x);
  }
`

function banks(shared) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, strength: { value: 0 } },
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
      }`,
    fragmentShader: `
      varying vec3 ray;
      uniform vec3 sun,haze,weather;
      uniform float time,strength,polar;
      uniform sampler2D grit;
      ${cloudField}
      void main(){
        vec3 d=normalize(ray);
        float vertical=(d.y<0.?-1.:1.)*max(abs(d.y),.0001);
        vec2 hits=(vec2(60.,153.)-cameraPosition.y)/vertical;
        float start=clamp(min(hits.x,hits.y),0.,695.);
        float end=clamp(max(hits.x,hits.y),0.,695.);
        if(start>=end) discard;
        float stride=(end-start)/9.;
        float transmission=1.,scatter=0.;
        for(int i=0;i<9;i++){
          float dist=start+(float(i)+.5)*stride;
          vec3 p=cameraPosition+dist*d;
          float h=clamp((p.y-60.)/93.,0.,1.);
          float a=bankDensity(p.xz,h)*4.*h*(1.-h)*(1.-smoothstep(290.,695.,dist));
          float absorb=1.-exp(-a*stride*(.029+.021*weather.x));
          // Front-to-back integration, with deeper self-shadow at the base.
          scatter+=transmission*absorb*(.24+.89*h);
          transmission*=1.-absorb;
        }
        float silver=pow(max(0.,dot(sun,d)),9.);
        float opacity=1.-transmission;
        vec3 colour=mix(haze,vec3(1.,.94,.86),.32+.49*silver);
        colour*=scatter/max(.001,opacity)+.38*silver;
        colour*=1.-.48*weather.x;
        colour+=vec3(.67,.74,1.)*weather.z;
        colour=mix(colour,colour*vec3(.083,.17,.27),polar);
        gl_FragColor=vec4(colour,strength*opacity*(1.-.55*polar));
        #include <colorspace_fragment>
      }`,
  })
  const shell = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat)
  shell.frustumCulled = false
  shell.renderOrder = 5
  return shell
}

// World-space grains provide parallax on sterile moons as well as in dust.
// A path-aligned short exposure stretches nearby grains into fine streaks.
function grains(shared) {
  const count = 920,
    positions = new Float32Array(count * 6)
  for (let i = 0; i < count; i++)
    for (let axis = 0; axis < 3; axis++)
      positions[6 * i + axis] = positions[6 * i + axis + 3] = hash(i, axis + 432) * 76
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, trail: { value: new THREE.Vector3() }, strength: { value: 0 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      uniform vec3 trail;
      uniform float time,strength;
      varying float alpha;
      void main(){
        float t=mod(float(gl_VertexID),2.);
        vec3 p=mod(position-cameraPosition+38.+vec3(.85,-.4,.17)*time,76.)-38.;
        float r=length(p);
        alpha=strength*smoothstep(2.,7.,r)*(1.-smoothstep(14.,37.,r))*(1.-.96*t);
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*(p+t*trail),1.);
      }`,
    fragmentShader: `
      varying float alpha;
      uniform float ice,air;
      void main(){
        vec3 c=mix(vec3(.61,.78,1.),vec3(1.,.73,.47),air*(1.-ice));
        gl_FragColor=vec4(c,alpha);
      }`,
  })
  const dust = new THREE.LineSegments(geo, mat)
  dust.frustumCulled = false
  dust.renderOrder = 6
  return dust
}

export function surfaceEntry(scene, camera, shared) {
  const air = shared.air.value
  const vapor = air > 0.5 && !shared.radar ? banks(shared) : null
  if (vapor) scene.add(vapor)
  const dust = grains(shared)
  scene.add(dust)
  const lastPosition = new THREE.Vector3()
  let lastTime = 0
  // Camera offsets only. The pilot and uncollected relics remain on the
  // original tile, independent of how often a flight reverses direction.
  return (t, yaw, basePitch, floor, height) => {
    const envelope = Math.sin(Math.PI * t)
    const u = t ** 1.4
    const reach = 152 * u
    const sideways = 24 * envelope * u
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw)
    const p = camera.position
    const base = p.y
    const clearance = Math.max(0, base - floor - 1.85)
    // A ship already above the clouds needs only a short climb to orbit.
    const lift = 194 - 155 * THREE.MathUtils.smoothstep(clearance, 30, 260)
    p.x += sideways * cos - reach * sin
    p.z += sideways * sin + reach * cos
    if (t > 0) p.y = Math.max(base + lift * u, height(p.x, p.z) + 1.85)
    const turn = yaw - Math.atan2(sideways, reach + 52)
    const tilt = THREE.MathUtils.lerp(
      basePitch,
      -Math.atan2(p.y - base + Math.max(0, clearance - 17), reach + 52),
      THREE.MathUtils.smoothstep(t, 0, 0.53),
    )
    camera.rotation.set(tilt, -turn, -0.087 * envelope, 'YXZ')
    const altitude = p.y - floor - 1.85
    const blend = THREE.MathUtils.smoothstep(altitude, 31, 88)
    shared.climb.value = THREE.MathUtils.smoothstep(altitude, 31, 188)
    if (vapor) {
      vapor.visible = blend > 0
      vapor.material.uniforms.strength.value = blend * (shared.methaneRain ? 0.18 : 0.52 + 0.36 * air)
    }
    const dt = shared.time.value - lastTime
    const trail = dust.material.uniforms.trail.value
    if (dt > 0) {
      trail
        .subVectors(lastPosition, p)
        .multiplyScalar(0.008 / dt)
        .clampLength(0, 0.86)
    }
    lastPosition.copy(p)
    lastTime = shared.time.value
    dust.material.uniforms.strength.value = blend * Math.min(0.53, trail.length())
    dust.visible = dust.material.uniforms.strength.value > 0.01
    return p.y - base
  }
}
