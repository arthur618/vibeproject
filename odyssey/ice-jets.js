import * as THREE from 'three'
import { hash } from './surface-terrain.js'

// All three populations originate in the same group of narrow fissures.
// The fastest grains escape, while larger pieces fall back to the surface.
const vertex = `
  uniform float time,jetPower;
  uniform vec3 sun;
  attribute vec4 launch,grain;
  varying vec2 st,seed;
  varying vec4 tint;
  void main(){
    float age=fract(launch.w+time*launch.z);
    float power=.48+.52*jetPower;
    float height=grain.z*power;
    float radius=grain.w;
    vec2 slope=launch.xy;
    vec2 offset=grain.xy;
    float t=age;
    float h=t;
    float dy=1.;
    #ifdef FALL
      h=4.*t*(1.-t);
      dy=4.-8.*t;
    #endif
    vec3 local=vec3(offset.x,height*h,offset.y);
    local.xz+=height*t*slope;
    vec3 eye=(modelViewMatrix*vec4(local,1.)).xyz;
    vec3 tangent=mat3(viewMatrix)*vec3(slope.x,dy,slope.y);
    float d=length(eye);
    float light=max(0.,dot(mat3(viewMatrix)*sun,eye/max(.01,d)));
    float fade=smoothstep(.6,3.,d)*(1.-smoothstep(405.,605.,d));
    // Align the motion blur to the projected trajectory, including the
    // change of perspective in a steep bank or a flight up the shaft.
    vec2 projected=tangent.xy+tangent.z*eye.xy/max(.01,-eye.z);
    float speed=length(projected);
    vec2 along=projected/max(speed,.00001);
    vec2 across=vec2(along.y,-along.x);
    st=position.xy;
    seed=offset;
    float launchTime=time-age/launch.z;
    // Use emission time so a burst travels up each ray instead of flashing
    // along the full length of a vent at once.
    float beat=.5+.5*sin(launchTime*2.7+offset.x);
    float pulse=.31+beat*beat*(.78+.41*sin(1.31*launchTime+offset.y));
    vec2 span;
    #ifdef VAPOUR
      // Packets expand along diverging rays. Project the long axis of
      // each packet and limit overdraw when the pilot enters the cloud.
      float size=radius*(.19+.88*t)*power;
      float stretch=1.+min(speed,1.3)*min(4.4,.12*grain.z/radius);
      span=min(vec2(size,size*stretch),vec2(.18,.31)*d);
      float density=fade*smoothstep(.8,3.7,d/size)*smoothstep(.0,.04,t);
      density*=pulse*(.5+.83*jetPower)*(1.-smoothstep(.25,1.,t));
      float filament=1.-smoothstep(.026,.076,radius/grain.z);
      vec3 c=mix(vec3(.43,.80,1.),vec3(.095,.31,.72),smoothstep(.11,.94,t));
      c+=vec3(.26,.15,.075)*filament;
      density*=.74+filament*1.68;
      c+=vec3(.28,.14,.06)*light*light;
      tint=vec4(c,density*.44);
    #elif defined(FALL)
      float spin=offset.x+time*(1.+abs(offset.y));
      along=vec2(cos(spin),sin(spin));
      across=vec2(along.y,-along.x);
      float glint=pow(.5+.5*sin(spin*2.3),14.);
      span=vec2(.49+.39*abs(cos(spin*.81)),1.)*max(radius,d*.00325)*(1.+.67*glint);
      float alpha=fade*(1.-smoothstep(59.,198.,d))*(.12+.88*jetPower);
      tint=vec4(.57+.41*glint,.86+.14*glint,1.,alpha*(.45+.84*glint));
    #else
      float width=max(radius,d*.00169);
      span=vec2(width,width+min(.078*d,height*launch.z*(.005+.11*radius)*speed));
      float alpha=fade*pulse*(1.-smoothstep(.32,1.,t))*smoothstep(0.,.025,t);
      tint=vec4(.66+.31*light,.91,1.,alpha*(.17+.62*jetPower));
    #endif
    eye.xy+=along*st.y*span.y+across*st.x*span.x;
    gl_Position=tint.a<.003 ? vec4(2.,2.,2.,1.) : projectionMatrix*vec4(eye,1.);
  }
`

const fragment = `
  uniform sampler2D grit;
  varying vec2 st,seed;
  varying vec4 tint;
  void main(){
    #ifdef VAPOUR
      vec2 uv=st*vec2(.018,.011)+seed;
      float f=texture2D(grit,uv).r+.42*texture2D(grit,uv*3.5).g;
      float soft=max(0.,1.-dot(st,st));
      float a=soft*soft*(.16+1.2*smoothstep(.32,1.15,f));
    #elif defined(FALL)
      vec2 p=abs(st);
      float facet=1.-smoothstep(.33,.39,max(.79*p.x+.42*p.y,.78*p.y+.08*p.x));
      float halo=max(0.,1.-dot(st,st));
      float a=facet*(.72+.43*sign(st.x)+.23*sign(st.y))+.28*halo*halo;
    #else
      float a=(1.-smoothstep(.0,.75,abs(st.x)))*(1.-st.y*st.y);
    #endif
    gl_FragColor=vec4(tint.rgb,a*tint.a);
  }
`

// Build the quads once. A static batch per vent lets Three cull each
// fountain separately and skips per-instance submission on software WebGL.
function particles(kind, material, vent, count, rand) {
  const geo = new THREE.BufferGeometry()
  const corners = new Float32Array(count * 12)
  const triangles = new Uint16Array(count * 6)
  const launches = new Float32Array(count * 16)
  const grains = new Float32Array(count * 16)
  const { x, y, z, height } = vent
  const fall = kind === 'FALL'
  const mist = kind === 'VAPOUR'
  for (let i = 0; i < count; i++) {
    const n = 1000 + i * 10
    // One vertical ray and two angled across the fault keep the
    // spray legible along the canyon. The others vary with the vent.
    const ray = i % 9
    const group = ray * 8
    const a = rand(group) * Math.PI * 2
    const spread = ray === 0 ? 0.01 : 0.14 + 0.58 * rand(group + 1)
    const b = rand(n) * Math.PI * 2
    const wide = mist && Math.floor(i / 9) % 3 === 0
    const scatter = fall ? 0.11 + 1.52 * rand(n + 1) ** 2 : 0.01 + rand(n + 1) ** 2 * (wide ? 0.68 : 0.062)
    const dx = (ray === 1 ? -0.39 : ray === 2 ? 0.31 : spread * Math.cos(a)) + scatter * Math.cos(b)
    const dz = 0.84 * spread * Math.sin(a) + scatter * Math.sin(b)
    const reach = height * (1 - spread * 0.66) * (0.88 + 0.32 * rand(n + 2))
    const h = fall ? height * (0.07 + 0.72 * rand(n + 3)) : reach * (mist ? 1.21 : 0.86)
    const rate = fall ? 0.88 / Math.sqrt(h) : (mist ? 0.21 : 0.54) * (0.8 + 0.4 * rand(n + 4))
    const width = mist
      ? h * (wide ? 0.137 : 0.013 + 0.029 * rand(n + 5))
      : (fall ? 0.08 : 0.025) + (fall ? 0.18 : 0.09) * rand(n + 5) ** 4
    const u = (rand(group + 2) - 0.5) * 4 + rand(n + 7) - 0.5
    const v = (rand(group + 3) - 0.5) * 7 + rand(n + 8) - 0.5
    const j = i * 4
    corners.set([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], j * 3)
    triangles.set([j, j + 1, j + 2, j, j + 2, j + 3], i * 6)
    const launch = [dx, dz, rate, (i + rand(n + 6)) / count]
    const grain = [u, v, h, width]
    for (let k = 0; k < 4; k++) {
      launches.set(launch, (j + k) * 4)
      grains.set(grain, (j + k) * 4)
    }
  }
  geo.setIndex(new THREE.BufferAttribute(triangles, 1))
  geo.setAttribute('position', new THREE.BufferAttribute(corners, 3))
  geo.setAttribute('launch', new THREE.BufferAttribute(launches, 4))
  geo.setAttribute('grain', new THREE.BufferAttribute(grains, 4))
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, height * 0.6, 0), height * 2.2)
  const mesh = new THREE.Mesh(geo, material)
  mesh.renderOrder = mist ? 3 : 4
  mesh.position.set(x, y - 0.65, z)
  return mesh
}

export function addIceJets(scene, shared, vents) {
  const materials = new Map()
  vents.forEach((vent, index) => {
    const primary = index < 3
    const rand = (i) => hash(i, 641 + index)
    function add(kind, count) {
      if (!materials.has(kind))
        materials.set(
          kind,
          new THREE.ShaderMaterial({
            uniforms: shared,
            defines: { [kind]: 1 },
            vertexShader: vertex,
            fragmentShader: fragment,
            depthWrite: false,
            transparent: true,
            blending: kind === 'VAPOUR' ? THREE.NormalBlending : THREE.AdditiveBlending,
          }),
        )
      scene.add(particles(kind, materials.get(kind), vent, count, rand))
    }
    add('VAPOUR', primary ? 524 : 287)
    add('SPRAY', primary ? 1150 : 416)
    if (primary) add('FALL', 2360)
  })
}
