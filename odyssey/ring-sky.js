import * as T from 'three'

// In this local view a ray meets the oblate globe, a thin annulus, or
// the stars. Share the orbital textures without duplicating GPU storage.
const skyFragment = `
varying vec3 ray;
uniform sampler2D stars,globe;
uniform vec3 sun,center;
uniform float time,daylight;
uniform bool ready;
const float R=1780.;
const vec3 squash=vec3(1.,1.075,1.);
float band(float x,float a,float b,float w){
  return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));
}
float belts(float r,float w){
  float A=band(r,2.013,2.266,w)*(1.-.91*band(r,2.207,2.213,w));
  float B=band(r,1.525,1.94,w)*(1.-.36*band(r,1.63,1.659,w));
  float C=band(r,1.239,1.525,w);
  float gaps=band(r,1.94,2.013,w)*.09+band(r,2.316,2.321,w)*.45;
  float grain=.11*cos(r*157.)+.052*sin(r*636.)+.04*sin(r*408.)+.026*sin(1225.*r);
  return clamp((A*.73+B*.96+C*.27+gaps)*(1.+grain),0.,1.);
}
vec3 saturn(vec3 v,vec3 d,float limb){
  vec3 n=normalize(v*squash*squash);
  float lat=asin(clamp(v.y*squash.y,-1.,1.));
  float longitude=atan(v.z,v.x);
  vec2 uv=vec2(fract(.5+longitude*.159155+time*.00077),.5+lat*.31831);
  vec3 base=ready?texture2D(globe,uv).rgb:vec3(.94,.79,.57);
  float w=lat+.0021*sin(longitude*18.+lat*34.+time*.18)+.0007*sin(63.*longitude-lat*86.);
  float banding=.018*sin(210.*w)+.009*sin(389.*w)+.026*cos(97.*w)+.05*sin(23.*w);
  base=pow(base,vec3(1.52,1.62,1.66))+banding*vec3(1.,.81,.68);
  float l=dot(n,sun);
  float ao=1.;
  // Trace the sunlight back to the rings for their shadows on the globe.
  float t=-v.y/max(.001,sun.y);
  if(t>0.)ao-=.72*belts(length(v+t*sun),.004);
  vec3 dusk=base*vec3(.075,.094,.154)+vec3(.012,.023,.049);
  vec3 c=mix(dusk,base*(.12+.90*pow(max(0.,l),.47))*ao,smoothstep(-.14,.16,l));
  float fres=1.-max(0.,dot(n,-d));
  c+=vec3(.24,.29,.32)*pow(fres,3.)*smoothstep(-.21,.25,l);
  c+=mix(vec3(.08,.17,.31),vec3(1.,.79,.5),smoothstep(-.12,.12,l))*exp(-limb*64.)*.72;
  return c;
}
void main(){
  vec3 d=normalize(ray),origin=(cameraPosition-center)/R;
  vec3 o=origin*squash,v=d*squash;
  float b=dot(o,v)/dot(v,v);
  float impact=length(o-b*v);
  float t=-b-sqrt(max(0.,1.-impact*impact)/dot(v,v));
  float edge=impact-1.;
  vec2 uv=vec2(.5+atan(d.x,-d.z)*.159155,.5+asin(d.y)*.31831);
  vec3 c=pow(texture2D(stars,uv).rgb,vec3(.455))*.79;
  float sd=length(d-sun);
  float alignment=dot(d,normalize(-origin));
  if(b<0.){
    float light=smoothstep(-.13,.17,dot(normalize(o-b*v),sun));
    c+=mix(vec3(.04,.13,.24),vec3(1.,.83,.58),light)*exp(-abs(edge)*57.)*.71;
    c+=vec3(.43,.37,.3)*light*exp(-abs(edge)*13.)*.35;
    if(edge<0.)c=saturn(origin+d*t,d,-edge);
  }
  // The Sun can graze Saturn's limb. Glare fades independently of the
  // disc so it remains visible at the start and end of occultation.
  vec3 starRay=sun*squash;
  float sep=length(o-starRay*min(0.,dot(o,starRay))/dot(starRay,starRay));
  float corona=smoothstep(.965,1.04,sep);
  vec3 gold=vec3(1.,.769,.424);
  if(b>=0.||edge>=0.)c+=gold*exp(-sd*17.)*.79+vec3(1.3)*(1.-smoothstep(.005,.009,sd));
  c+=corona*gold*(.0038/(.002+sd*sd)+.26*exp(-sd*6.));
  // Resolve the far rings beyond the individual fragments. The ring
  // plane remains in the scene even when the pilot turns or flies below.
  float plane=-origin.y/(abs(d.y)>.000001?d.y:.000001);
  if(plane>0. && (t<=0. || edge>0. || plane<t)){
    vec3 q=origin+plane*d;
    float r=length(q);
    float filterWidth=min(.018,.00036+.00013*plane/max(.001,abs(d.y)));
    float optics=belts(r,filterWidth);
    float umbra=smoothstep(.978,1.025,length(q-min(0.,dot(q,sun))*sun));
    float glint=.15*sin(138.*r)+.056*sin(612.*r)+.06*cos(75.*r);
    vec3 particles=mix(vec3(.53,.46,.41),vec3(1.,.91,.73),.48+.29*sin(14.*r))+glint;
    particles=mix(vec3(.18,.22,.31)+.41*glint,particles,umbra*(origin.y>0.?1.:.54));
    c=mix(c,particles,optics*smoothstep(445.,945.,plane*R));
  }
  // A faint forward-scattering dust veil fills the edge-on plane.
  float horizon=exp(-abs(d.y+origin.y*.52)*117.);
  c+=mix(vec3(.075,.115,.197),vec3(.242,.208,.157),daylight)*exp(-abs(origin.y)*85.)*horizon*(.57+.33*alignment);
  gl_FragColor=vec4(c,1.);
}`
export function ringSky(scene, sky, material, sun) {
  const globe = material.uniforms
  const uniforms = {
    stars: { value: sky },
    globe: globe.albedo,
    ready: globe.ready,
    sun: { value: sun },
    center: { value: new T.Vector3(-0.48, 0, -0.87726849).multiplyScalar(3863) },
    time: { value: 0 },
    daylight: { value: 1 },
  }
  const dome = new T.Mesh(
    new T.SphereGeometry(1, 48, 24),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms,
      fragmentShader: skyFragment,
      vertexShader: `varying vec3 ray;void main(){ray=position;
     vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
     gl_Position=p.xyww;}`,
    }),
  )
  dome.renderOrder = -10
  dome.frustumCulled = false
  scene.add(dome)
  const base = new T.Vector3(0.78, 0.49, 0.39).normalize(),
    axis = new T.Vector3(),
    limb = new T.Vector3(),
    normal = new T.Vector3(),
    arc = new T.Vector3()
  return {
    update(time, position, eclipse) {
      uniforms.time.value = time
      axis.subVectors(uniforms.center.value, position)
      const distance = axis.length()
      axis.normalize()
      normal.set(-axis.z, 0, axis.x).normalize()
      arc.crossVectors(normal, axis)
      // Tilt the grazing ray upward to frame a bead of sunlight above the ice.
      const angle = Math.asin(Math.min(0.99, 1780 / distance)) - 0.008
      limb
        .copy(axis)
        .multiplyScalar(Math.cos(angle))
        .addScaledVector(normal, 0.8773 * Math.sin(angle))
        .addScaledVector(arc, 0.48 * Math.sin(angle))
        .normalize()
      sun.lerpVectors(base, limb, eclipse).normalize()
      const daylight = 1 - 0.93 * T.MathUtils.smoothstep(eclipse, 0.48, 1)
      uniforms.daylight.value = daylight
      return daylight
    },
    dispose() {
      dome.geometry.dispose()
      dome.material.dispose()
    },
  }
}
