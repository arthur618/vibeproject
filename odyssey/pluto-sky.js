import { MathUtils, Vector3 } from 'three'

export const charon = new Vector3(0.05, 0.275, -1).normalize()
export const eclipseStages = ['入影', '全食', '出影'].map((name) => ({ name }))
const radius = 0.14
// Charon is synchronously locked. Move the light, not the satellite.
// Successive replays run in opposite directions to keep the sky continuous.
export function plutoSky(shared, dome) {
  dome.defines.PLUTO = 1
  const event = (shared.occultation = dome.uniforms.occultation = { value: new Vector3() })
  dome.uniforms.charon = { value: charon }
  const point = new Vector3()
  const right = new Vector3(-charon.z, 0, charon.x).normalize()
  const cyan = { r: 0.053, g: 0.32, b: 0.66 }
  const dawn = { r: 0.308, g: 0.391, b: 0.538 }
  let t = 12,
    sign = -1
  return (dt, start, camera) => {
    if (start) {
      if (t >= 6) sign *= -1
      t = 0
    }
    t = Math.min(t + dt, 12)
    const offset = sign * (t - 6) * 0.07
    const shade = 1 - MathUtils.smoothstep(Math.abs(offset), radius - 0.018, radius + 0.018)
    event.value.set(offset, shade, radius)
    shared.sun.value.copy(charon).multiplyScalar(Math.cos(offset)).addScaledVector(right, Math.sin(offset))
    const weather = shared.weather.value
    const mist = shared.haze.value
    mist.copy(dawn).lerp(cyan, weather.x * 2.64)
    mist.multiplyScalar((0.025 + weather.y * weather.y * 1.45) * (1 - 0.919 * shade))
    camera.updateMatrixWorld()
    point.copy(charon).multiplyScalar(400).add(camera.position).project(camera)
    return {
      stage: t < 12 ? Math.floor(t / 4) : -1,
      seconds: t,
      shade,
      framed: Math.abs(point.x) < 0.9 && Math.abs(point.y) < 0.92 && point.z < 1,
    }
  }
}

export const charonSky = `
  uniform vec3 charon;
  vec2 seedRock(vec2 c){
    vec3 p=fract(vec3(c.xyx)*vec3(.1531,.1237,.1573));
    p+=dot(p,p.yzx+19.19);
    return fract((p.xx+p.yz)*p.zy);
  }
  // Individual bowls with an asymmetric rim. The aperture is spherical
  // so the limb and crater aspect ratios survive free look and zoom.
  vec2 bowls(vec2 q){
    vec2 cell=floor(q),st=fract(q);
    vec2 hash=seedRock(cell);
    vec2 v=(st-.27-.46*hash)/(.06+.17*fract(hash.x*31.));
    float r=length(v);
    float wall=exp(-abs(r-.89)*8.);
    return vec2(wall-.47*(1.-smoothstep(.72,.94,r)),v.x*wall);
  }
  vec3 twilight(vec3 d, vec2 uv){
    vec3 right=normalize(cross(charon,vec3(0.,1.,0.)));
    vec3 up=cross(right,charon);
    float shift=occultation.x,black=occultation.y,rad=occultation.z;
    float night=1.-smoothstep(.25,.54,weather.y);
    float blue=smoothstep(.0,.34,weather.x);
    float day=(1.-night)*(1.-black);
    vec3 solar=normalize(charon*cos(shift)+right*sin(shift));
    float r=distance(solar,d);
    float h=max(.0,d.y+.03*climb);
    float high=smoothstep(.01,.28,h);
    vec3 field=texture2D(galaxy,uv).rgb;
    vec3 c=vec3(.001,.003,.012)+field*vec3(.62,.8,1.14)*(.42+high*.36)*(1.32-.93*day);
    c+=vec3(.003,.009,.028)*exp(-h*4.7)*day;
    // Thin, stratified haze. Advect the lateral variations at different
    // rates so that separate levels drift through each other in the wind.
    vec2 coord=vec2(dot(d.xz,vec2(.36,.26))+.00064*time,h*.34);
    float g=texture2D(grit,coord).r-.5;
    float k=h+.012*g+.0028*sin(17.*d.x+2.*h+.1*time);
    float bands=.46+.29*sin(k*174.+g*2.)+.25*sin(k*383.+g*5.-.17*time);
    float veil=exp(-h*(13.-6.*blue))*(1.-.28*climb);
    vec3 ice=mix(vec3(.06,.32,.83),vec3(.07,.5,.87),blue);
    c+=ice*veil*(.29+.81*blue)*(.55+.61*bands)*(.44+.56*day);
    float stripe=exp(-abs(h-.157-.036*g)*14.)+.32*exp(-abs(k-.294)*48.);
    c+=ice*(.024+.19*blue)*(.16+.84*day)*stripe*(.41+.59*bands);
    c+=day*vec3(1.,.4,.18)*(.07+.4*exp(-r*3.6))*exp(-h*16.);
    c=mix(c,haze,1.-smoothstep(.0,.096,h));

    vec2 disk=vec2(dot(d,right),dot(d,up))/sin(rad);
    float l=length(disk);
    float front=step(.0,dot(d,charon));
    float edge=max(.002,fwidth(l));
    float mask=front*(1.-smoothstep(1.-edge,1.+edge,l));
    if(mask>0.){
      vec3 n=vec3(disk,sqrt(max(0.,1.-dot(disk,disk))));
      vec2 q=disk*.44+.5+n.z*vec2(.16,.04);
      vec3 rock=texture2D(grit,q*.19).rgb;
      float detail=texture2D(grit,q*.71).r;
      vec2 pits=bowls(q*14.)+.63*bowls(q*33.)+.33*bowls(q*88.);
      float rift=abs(q.y-.44-.21*(q.x-.5)+.043*(rock.r-.5)+.01*sin(q.x*39.));
      float band=exp(-rift*79.);
      float plain=smoothstep(.015,.1,.46-q.y);
      float alb=.68+1.18*(rock.r-.5)+.72*(detail-.5)+.19*(rock.b-.5)
                +(.33*pits.x+.55*pits.y)*(1.-.7*plain)-.33*band+.11*plain;
      vec3 base=mix(vec3(.61,.65,.74),vec3(.45,.16,.09),smoothstep(.49,.84,n.y+.5*(rock.r-.5)));
      float rim=max(0.,n.x*sin(shift)-n.z*cos(shift));
      vec3 fill=base*max(.11,alb)*(.066+.09*n.z+.04*dot(n,vec3(-.5,-.4,.3)));
      vec3 diskColor=fill*(1.-.91*black)+base*pow(rim,.48)*1.65*day;
      diskColor+=vec3(.055,.15,.27)*(.4+blue)*veil;
      c=mix(c,diskColor,mask);
    }
    // The visible fraction of the photosphere controls glare. The
    // silicate/ice limb is opaque even when the sky is brightly lit.
    float arc=front*exp(-abs(l-1.)*86.);
    float contact=exp(-abs(abs(shift)-rad)*28.)*(1.-night);
    c+=vec3(.28,.61,1.)*arc*(.045+.238*black+.36*contact*exp(-r*7.));
    vec2 a=vec2(dot(d-solar,right),dot(d-solar,up));
    float glint=exp(-abs(a.y)*365.-abs(a.x)*9.)+.38*exp(-abs(a.x)*409.-abs(a.y)*16.);
    float core=1.-smoothstep(.008,.0115,r);
    float bloom=.00054/(r*r+.00022)+.12*exp(-r*11.);
    c+=vec3(1.,.78,.52)*(core*4.*(1.-mask)*(1.-night)+day*(bloom+front*glint*(.19+contact*2.4)));
    return c;
  }`
