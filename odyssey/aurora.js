import * as T from 'three'
import { arcs, auroraZone } from './aurora-flight.js'

// Three folded sheets, in the same storm-relative coordinates as the
// flight path. The luminous fringe undulates below the diffuse rays.
const curtainVertex = `
uniform float clock,seed;
varying vec2 st;
varying float fade;
void main(){
 st=uv;
 float u=(uv.x-.5)*420.;
 float w=seed*3.+clock*.31;
 float h=uv.y*192.;
 float bend=sin(.035*u+w)+.56*sin(.082*u-w)+.22*sin(.147*u+w);
 vec3 p=vec3(u-.26*h,h-40.+6.*bend+12.*sin(.019*u+w),
             22.*bend+u*(seed-1.)*.31+h*.08);
 vec4 eye=modelViewMatrix*vec4(p,1.);
 // Attenuate near-tangent views. Otherwise an edge-on fold becomes
 // an abrupt bright stripe when both sides project onto one pixel.
 float slope=.035*cos(.035*u+w)+.04592*cos(.082*u-w)+.03234*cos(.147*u+w);
 vec3 tangent=vec3(1.,6.*slope+.228*cos(.019*u+w),22.*slope+(seed-1.)*.31);
 vec3 n=normalize(cross(tangent,vec3(-.26,1.,.08)));
 float facing=abs(dot(normalMatrix*n,normalize(eye.xyz)));
 fade=smoothstep(.015,.5,facing)*smoothstep(4.,40.,-eye.z)*(1.-smoothstep(95.,460.,length(eye.xyz)));
 gl_Position=projectionMatrix*eye;
}`
const curtainFragment = `
uniform float clock,seed,age,strength;
uniform vec3 low,high;
varying vec2 st;
varying float fade;
float rnd(float x){return fract(sin(x*132.154)*4172.8);}
float threads(float x){float i=floor(x);return mix(rnd(i),rnd(i+1.),smoothstep(.0,1.,fract(x)));}
void main(){
 float x=st.x,y=st.y,t=clock*.28+seed;
 float q=x*15.+.17*sin(x*37.-t)+.32*sin(x*13.+t);
 float ripples=threads(3.*q+t)+.4*threads(18.*q-2.*t)+.15*threads(58.*q-t);
 float flutes=.095+pow(ripples,2.)*.48;
 float base=.125+.028*sin(3.*q-t)+.02*threads(q*4.+t);
 float h=y-base;
 float fringe=exp(-abs(h)*42.)*.57;
 float glow=smoothstep(-.12,.02,h)*exp(-max(0.,h)*6.);
 float ray=flutes*smoothstep(-.024,.06,h)*exp(-max(0.,h)*3.);
 float mask=smoothstep(.0,.22,min(x,1.-x))*smoothstep(.0,.20,1.-y)*smoothstep(.0,.075,y);
 float wave=exp(-abs(abs(x-.5)-max(0.,age-.33)*.26)*28.)*smoothstep(.1,.4,age);
 vec3 c=mix(low,high,smoothstep(.03,.44,h))*(ray+.26*glow+.16*fringe);
 c+=low*fringe*flutes+vec3(.67,.88,1.)*wave*(fringe+ray*2.+glow);
 gl_FragColor=vec4(c*mask*fade*strength,1.);
}`

const additive = { transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending }

function charge() {
  const geometry = new T.BufferGeometry()
  const points = []
  for (let j = 0; j < 24; j++) for (let k = 0; k < 58; k++) points.push(k / 58, j / 24, (j * 1.618) % 1)
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  const material = new T.ShaderMaterial({
    ...additive,
    uniforms: {
      start: { value: new T.Vector3() },
      end: { value: new T.Vector3() },
      age: { value: 10 },
      tint: { value: new T.Color() },
    },
    vertexShader: `
 uniform vec3 start,end;
 uniform float age;
 varying float intensity;
 void main(){
 float t=age*1.58-position.x*.7-position.z*.34;
 float a=position.y*6.283+6.*t;
 vec3 p=mix(start,end,clamp(t,0.,1.));
 p+=vec3(sin(a)*17.,sin(3.14*t)*7.+cos(a)*12.,cos(a)*12.)*t;
 vec4 eye=viewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*eye;
 gl_PointSize=clamp(150./max(1.,-eye.z),1.,6.);
 intensity=(1.-position.x)*smoothstep(0.,.08,t)*(1.-smoothstep(.77,1.,t));
 }`,
    fragmentShader: `
 varying float intensity;
 uniform vec3 tint;
 void main(){
 vec2 d=gl_PointCoord-.5;
 gl_FragColor=vec4((tint+.24)*exp(-dot(d,d)*16.)*intensity,1.);
 }`,
  })
  return new T.Points(geometry, material)
}

export function auroraField(scene, site) {
  const group = new T.Group(),
    top = 1250 * site.depth
  const palette = [
    [
      [0.035, 1, 0.64],
      [0.08, 0.62, 1],
    ],
    [
      [1, 0.19, 0.51],
      [0.74, 0.12, 0.72],
    ],
    [
      [0.28, 0.53, 1],
      [0.74, 0.17, 1],
    ],
  ]
  const clock = { value: 0 },
    strength = { value: 1 }
  const curtains = arcs.map((a, i) => {
    const material = new T.ShaderMaterial({
      ...additive,
      side: T.DoubleSide,
      uniforms: {
        clock,
        strength,
        seed: { value: i },
        age: { value: 10 },
        low: { value: new T.Vector3(...palette[i][0]) },
        high: { value: new T.Vector3(...palette[i][1]) },
      },
      vertexShader: curtainVertex,
      fragmentShader: curtainFragment,
    })
    material.forceSinglePass = true
    const sheet = new T.Mesh(new T.PlaneGeometry(1, 1, 336, 14), material)
    sheet.frustumCulled = false
    sheet.position.set(site.x + a.x, a.y - top, site.z + a.z)
    group.add(sheet)
    return sheet
  })
  const particles = charge(),
    burst = particles.material.uniforms
  particles.frustumCulled = false
  particles.visible = false
  group.add(particles)
  scene.add(group)
  function zone(x, z, depth, rise) {
    return auroraZone(x - site.x, top - depth * 1250 + rise, z - site.z)
  }
  return {
    zone,
    get cooling() {
      return burst.age.value < 1.9
    },
    launch(id, camera) {
      if (id < 0 || this.cooling) return false
      const sheet = curtains[id]
      sheet.material.uniforms.age.value = burst.age.value = 0
      // Keep the fan in the forward hemisphere even if the pilot
      // fires just after crossing the brightest part of the curtain.
      burst.end.value
        .set(0, 10, -58)
        .applyQuaternion(camera.quaternion)
        .add(camera.position)
        .lerp(sheet.position, 0.24)
      burst.tint.value.set(arcs[id].color)
      return true
    },
    update(dt, camera) {
      clock.value += dt
      burst.age.value += dt
      particles.visible = burst.age.value < 1.34
      if (particles.visible)
        burst.start.value.set(0, -1.3, -4).applyQuaternion(camera.quaternion).add(camera.position)
      strength.value = 0.72 * T.MathUtils.smoothstep(camera.position.y + top, -39, 53)
      group.visible = strength.value > 0
      for (const sheet of curtains) sheet.material.uniforms.age.value += dt
    },
    dispose() {
      scene.remove(group)
      for (const mesh of group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
      }
    },
  }
}
