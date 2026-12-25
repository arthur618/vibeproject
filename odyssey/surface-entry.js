import * as THREE from 'three'
import { hash } from './surface-terrain.js'

// A local band of stratified vapour. Integrate the ray inside its actual
// altitude interval so that the same banks move past the windows on ascent.
function banks(shared) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...shared, floorY: { value: 0 }, strength: { value: 0 } },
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
      uniform float time,floorY,strength;
      uniform sampler2D grit;
      void main(){
        vec3 d=normalize(ray);
        float vertical=(d.y<0.?-1.:1.)*max(abs(d.y),.0001);
        vec2 hits=(floorY+vec2(61.,142.)-cameraPosition.y)/vertical;
        float start=clamp(min(hits.x,hits.y),0.,295.);
        float end=clamp(max(hits.x,hits.y),0.,295.);
        if(start>=end) discard;
        float stride=(end-start)/7.;
        float optical=0.,scatter=0.;
        for(int i=0;i<7;i++){
          float dist=start+(float(i)+.5)*stride;
          vec3 p=cameraPosition+dist*d;
          float h=(p.y-floorY-61.)/81.;
          vec2 q=p.xz*vec2(.000055,.000093)+vec2(.00021,-.00005)*time+h*vec2(.0012,.0007);
          float n=.56*texture2D(grit,q).r+.31*texture2D(grit,q*2.77+.17).r+.13*texture2D(grit,q*9.1).r;
          float a=smoothstep(.39,.68,n)*4.*h*(1.-h)*(1.-smoothstep(200.,295.,dist));
          optical+=a;
          scatter+=h*a;
        }
        float silver=pow(max(0.,dot(sun,d)),7.);
        vec3 colour=mix(haze,vec3(1.,.94,.86),.27+.53*silver);
        colour*=.53+.62*scatter/max(.001,optical);
        colour*=1.-.53*weather.x;
        gl_FragColor=vec4(colour,strength*(1.-exp(-.035*optical*stride)));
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
  const vapor = air > 0.5 ? banks(shared) : null
  if (vapor) scene.add(vapor)
  const dust = grains(shared)
  scene.add(dust)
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
    p.x += sideways * cos - reach * sin
    p.z += sideways * sin + reach * cos
    if (t > 0) p.y = Math.max(base + 194 * u, height(p.x, p.z) + 1.85)
    const turn = yaw - Math.atan2(sideways, reach + 52)
    const tilt = THREE.MathUtils.lerp(
      basePitch,
      -Math.atan2(p.y - base, reach + 52),
      THREE.MathUtils.smoothstep(t, 0, 0.53),
    )
    camera.rotation.set(tilt, -turn, -0.087 * envelope, 'YXZ')
    if (vapor) {
      vapor.visible = t > 0.035
      vapor.material.uniforms.floorY.value = floor
      vapor.material.uniforms.strength.value = 0.81 * air * THREE.MathUtils.smoothstep(t, 0.035, 0.26)
    }
    dust.visible = t > 0.025
    dust.material.uniforms.strength.value = 0.57 * THREE.MathUtils.smoothstep(t, 0.025, 0.43)
    dust.material.uniforms.trail.value.set(-sin, 1.28, cos).multiplyScalar(0.17 + 0.6 * t)
    return p.y - base
  }
}
