// Magnified solar detail and corona for the low Sun over a polar crater.
// Use a tangent frame rather than the screen plane so the limb tracks the
// solar direction when the camera rolls, zooms or pans.
export const mercurySky = `
  vec3 galaxyLight=texture2D(galaxy,uv).rgb;
  vec3 c=galaxyLight*(.18+.37*(1.-min(weather.y,1.)))+vec3(.0006,.0013,.003);
  vec3 lateral=normalize(cross(sun,vec3(0.,1.,0.)));
  vec2 p=vec2(dot(d,lateral),dot(d,cross(lateral,sun)));
  float radius=.047;
  float r=length(d-sun)/radius;
  float theta=atan(p.y,p.x+.00001);
  float edge=1.-smoothstep(.968,1.018,r);
  vec3 gold=vec3(1.,.49,.13);
  float corona=smoothstep(1.,1.38,weather.y);
  float glow=exp(-.59*r)*.78+.088/(.24+r*r*.05);
  if(r<10.){
    vec2 q=vec2(theta*.159155,time*.005);
    float ray=texture2D(grit,q+vec2(0.,.02*r)).g;
    float thread=texture2D(grit,vec2(q.x*4.,.04*r+q.y)).b;
    float beams=pow(abs(cos(theta*3.+.28)),38.);
    glow+=exp(-.95*abs(r-1.))*(.55*ray+1.17*thread*ray)*(.8+corona*2.);
    glow+=beams*exp(-.5*r)*.38;
    float spots=texture2D(grit,p*1.2+time*.004).r;
    c+=edge*mix(vec3(1.5,.71,.25),vec3(2.6,2.1,1.48),sqrt(max(0.,1.-r*r)))*(.91+.12*spots);
    float loop=abs(r-1.-.074-.083*sin(8.*theta+time*.5)-.044*sin(29.*theta-.66*time));
    c+=vec3(1.,.15,.032)*exp(-29.*loop)*(thread+.1)*(.16+corona);
  }
  c+=gold*glow*(.68+.58*corona);
  c+=vec3(.49,.62,1.)*exp(-3.6*r)*.53;
  c+=vec3(.7,.49,.23)*exp(-abs(p.y)*315.-r*.7);
  c+=vec3(.034,.017,.006)*exp(-abs(d.y)*18.)*weather.y;
`

export function polarSun(sun, dt, weather, time, aspect) {
  const high = weather === '日冕辉光',
    low = weather === '晨昏线'
  // Frame the Sun inside the initial field of view on portrait displays.
  const framing = Math.max(0.32, Math.min(1, aspect - 0.12))
  const azimuth = ((high ? 0.16 : low ? 0.55 : 0.365) + 0.032 * Math.sin(0.21 * time)) * framing
  const elevation = (high ? 0.235 : low ? 0.046 : 0.155) + 0.014 * Math.sin(0.24 * time)
  const mix = 1 - Math.exp(-1.25 * dt)
  sun.x += (Math.sin(azimuth) * Math.cos(elevation) - sun.x) * mix
  sun.y += (Math.sin(elevation) - sun.y) * mix
  sun.z += (-Math.cos(azimuth) * Math.cos(elevation) - sun.z) * mix
  sun.normalize()
}
