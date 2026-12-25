import * as T from 'three'
import { showers } from './diamond-flight.js'

// A repeating volume of falling crystals. Both passes use the same world
// positions, so turning, zooming and free flight retain parallax.
const vertex = `
attribute vec4 seed;
uniform float clock, opacity, wave;
varying vec3 tint;
varying float visibility;
#ifdef GLARE
 varying vec2 xy,up;
 varying float spark;
#else
 varying vec3 point, localEye;
 varying mat3 axes;
#endif
mat2 turn(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
 float k=seed.w;
 float speed=10.+16.*fract(k*38.);
 vec3 offset=vec3(2.6*sin(clock*.74+seed.x),-clock*speed,1.8*cos(clock*.52+seed.y));
 vec3 center=mod(seed.xyz*70.+offset-cameraPosition+35.,70.)-35.;
 float r=length(center);
 float size=.086+.74*pow(k,5.);
 float depth=-(cameraPosition.y+center.y)/1250.;
 tint=mix(vec3(.13,.79,1.),vec3(.73,.4,1.),smoothstep(${showers[0].center},${showers[1].center},depth));
 tint=mix(tint,vec3(1.,.51,.12),smoothstep(${showers[1].center},${showers[2].center},depth));
 float pulse=(1.-smoothstep(0.,5.,abs(r-wave)));
 visibility=opacity*smoothstep(2.,6.,r)*(1.-smoothstep(23.,35.,r))*(.9+pulse);
 vec3 p=(viewMatrix*vec4(center,0.)).xyz;
 #ifdef GLARE
   xy=position.xy*2.;
   up=normalize((mat3(viewMatrix)*vec3(-.05,1.,.05)).xy+vec2(.0001));
   spark=pow(max(0.,sin(seed.x*54.+clock*(2.+k))),7.)+pulse;
   p.xy+=xy*size*(4.5+spark*1.5);
 #else
   mat2 a=turn(seed.z*59.+clock*(.42+k));
   mat2 b=turn(seed.y*35.+clock*.58);
   axes=mat3(a[0].x,0.,a[0].y, 0.,1.,0., a[1].x,0.,a[1].y)*mat3(1.,0.,0.,0.,b[0],0.,b[1]);
   point=position;
   localEye=center*axes/size+point;
   p+=mat3(viewMatrix)*axes*position*size;
 #endif
 gl_Position=projectionMatrix*vec4(p,1.);
}`

// Trace the nearest exit face analytically inside an octahedron. Distinct
// reflection directions across the back facets suggest internal reflections
// without needing a second scene render or screen-space texture lookup.
const crystal = `
varying vec3 tint,point,localEye;
varying mat3 axes;
varying float visibility;
vec3 light(vec3 ray){
 float f=ray.y+.21*sin(ray.z*9.+ray.x*6.);
 float band=.92*exp(-abs(f)*9.)+smoothstep(.2,.92,f)*.63;
 float glint=pow(max(0.,dot(ray,normalize(vec3(.63,.42,-.68)))),12.);
 return tint*(.09+band)+vec3(.91,.97,1.)*(glint*2.2+band*band*.39);
}
void main(){
 vec3 n=sign(point)*.57735027;
 vec3 v=normalize(localEye);
 vec3 ray=refract(v,n,.535);
 float dist=10.;
 vec3 back=-n;
 for(int i=0;i<8;i++){
   vec3 m=vec3(i&1,(i>>1)&1,(i>>2)&1)*2.-1.;
   float h=dot(m,ray);
   if(h>.001){
     float t=(1.-dot(m,point))/h;
     if(t<dist){dist=t;back=m*.57735027;}
   }
 }
 vec3 q=point+dist*ray;
 float edge=min(min(abs(point.x),abs(point.y)),abs(point.z));
 float rim=1.-smoothstep(.0,.034,edge);
 float inner=1.-smoothstep(.0,.085,min(min(abs(q.x),abs(q.y)),abs(q.z)));
 vec3 ref=axes*reflect(ray,back);
 vec3 c=light(ref)*(.38+.48*abs(q.y))+.39*light(axes*reflect(v,n));
 c+=.22*cos(ref.zxy*12.+q*5.)+.21*tint;
 c+=.42*inner*tint+.68*rim;
 gl_FragColor=vec4(c,visibility*.97);
}`
const glare = `
varying vec3 tint;
varying vec2 xy,up;
varying float visibility,spark;
void main(){
 float r=length(xy);
 float spike=exp(-min(abs(xy.x),abs(xy.y))*58.)*max(0.,1.-r);
 float halo=max(0.,exp(-r*4.5)-.012);
 float along=dot(xy,up);
 float width=abs(dot(xy,vec2(-up.y,up.x)));
 float wake=smoothstep(.05,.16,along)*max(0.,1.-along)*exp(-width*37.);
 gl_FragColor=vec4(tint+.27*spark,visibility*(.36*halo+(.45+spark)*wake+spark*(1.23*spike+.7*halo)));
}`

export function diamondRain(scene) {
  const count = 2600
  const data = new Float32Array(count * 4)
  let state = 82
  for (let i = 0; i < data.length; i++) {
    state = (state * 16807) % 2147483647
    data[i] = state / 2147483647
  }
  const seed = new T.InstancedBufferAttribute(data, 4)
  const uniforms = { clock: { value: 0 }, opacity: { value: 0 }, wave: { value: 50 } }
  const meshes = [false, true].map((glow) => {
    const base = glow ? new T.PlaneGeometry() : new T.OctahedronGeometry(1)
    const geometry = new T.InstancedBufferGeometry().copy(base)
    geometry.setAttribute('seed', seed)
    const material = new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: glow ? glare : crystal,
      defines: glow ? { GLARE: 1 } : {},
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: glow ? T.AdditiveBlending : T.NormalBlending,
    })
    const mesh = new T.Mesh(geometry, material)
    mesh.frustumCulled = false
    mesh.renderOrder = glow ? 5 : 4
    scene.add(mesh)
    return mesh
  })
  return {
    capture() {
      uniforms.wave.value = 0
    },
    update(dt, depth, quality, aspect) {
      uniforms.clock.value += dt
      uniforms.wave.value += dt * 46
      uniforms.opacity.value =
        T.MathUtils.smoothstep(depth, 0.395, 0.46) * (1 - T.MathUtils.smoothstep(depth, 0.83, 0.875))
      for (const m of meshes) {
        m.visible = uniforms.opacity.value > 0
        m.geometry.instanceCount =
          aspect < 0.85 ? (quality === 'low' ? 1800 : count) : quality === 'low' ? 950 : 1750
      }
    },
    dispose() {
      for (const m of meshes) {
        scene.remove(m)
        m.geometry.dispose()
        m.material.dispose()
      }
    },
  }
}
