// A narrow drowned estuary opens into a broader methane sea. Negative
// distance is offshore. Keep the same cross section for the survey and
// collision meshes so that the reflections and the shoreline agree.
const ramp = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export function kraken(x, north, n) {
  const cut = n(28) * 15 + n(10) * 5 + n(4) * 1.9
  const mouth = ramp(125, 283, north)
  const width = 40 + 122 * mouth + 9 * Math.sin(north * 0.062) + 38 * n(107)
  const axis = -13 + 12 * Math.cos((north - 71) * 0.037) + 52 * mouth
  const channel = Math.abs(x - axis) - width
  const shore = Math.max(channel, north - 505 + 58 * n(95), -north - 145 + 32 * n(44))
  // A chain of steep, undercut islands, with navigable channels on both sides.
  const rock = (u, v, a, b) => Math.sqrt((x - u) ** 2 + ((north - v) * b) ** 2) - a
  const islands = Math.min(
    rock(23, 213, 24, 0.59),
    rock(-81, 296, 25, 0.67),
    rock(38, 380, 32, 0.74),
    rock(145, 275, 30, 0.56),
    rock(-26, 450, 29, 1.5),
  )
  const d = Math.max(shore, -islands) + cut
  const lip = ramp(-3, 9, d)
  const shelf = ramp(7, 16, d + 3 * n(8))
  const inland = ramp(15, 107, shore)
  const ridge = Math.abs(n(47)) * 46 + Math.abs(n(92)) * 57
  let h = -10 + 9 * ramp(-23, 0, d) + 4 * lip
  h += (9 + n(24) * 10) * ramp(2, 6, d) + (14 + 13 * n(23)) * shelf
  h += inland * (3 + ridge + n(15) * 7)
  h += lip * (3.2 * n(7) + n(2) * 1.4 + 2 * Math.sin(north * 0.17 + x * 0.065))
  return h
}

// The coast is traced in the rolling 10 m survey. Filter out short ripples
// at a distance so the reflected skyline stays legible from the cockpit.
export const hydrocarbon = `
  uniform vec3 saturn;
  uniform float methaneRain;
  uniform vec4 waves[6], hull;
  vec3 methane(vec2 p, vec3 v, float dist, vec3 a, vec3 b, vec3 wave){
    float near=1.-smoothstep(16.,100.,dist);
    float rain=mix(weather.x,methaneRain,near);
    vec2 slope=(a.xy+b.yz+wave.zx-1.5)*vec2(.061,.146)*(.58+rain)*(.43+.57*near);
    slope+=vec2(.004,.009)*sin(p.y*1.7-p.x*.3+time*1.4+wave.y*3.);
    float wake=0.;
    if(dist<24.){
      for(int i=0;i<6;i++){
        vec2 delta=p-waves[i].xy;
        float age=time-waves[i].z;
        float r=length(delta);
        float offset=r-age*5.-.46;
        float front=waves[i].w*(1.-smoothstep(0.,2.1,age))*exp(-abs(offset)*2.8);
        slope+=front*.17*delta/max(.01,r)*sin(8.*offset);
        wake+=front;
      }
      // Spray pushed out from the two foils when planing. The aft ripples
      // above stay where they were generated even while the ship turns.
      vec2 flow=hull.zw;
      float speed=length(flow);
      flow/=max(.01,speed);
      float across=abs(dot(p-hull.xy,vec2(flow.y,-flow.x)));
      float along=dot(p-hull.xy,flow);
      float bow=abs(across-1.25-(6.5-along)*.63+.7*(b.x-.5));
      wake+=smoothstep(2.,24.,speed)*smoothstep(-6.,2.,along)*(1.-smoothstep(5.,6.8,along))*exp(-2.7*bow)*1.65;
      vec2 cell=floor(p*1.7);
      vec2 phase=texture2D(grit,(cell+.5)/512.).rg;
      vec2 drop=fract(p*1.7)-.5+(phase-.5)*.32;
      float age=fract(time*1.79+phase.r*7.);
      float ring=length(drop)-age*.42;
      slope+=drop*rain*exp(-abs(ring)*22.)*(1.-age)*2.*sin(ring*61.)*(1.-smoothstep(7.,22.,dist));
    }
    vec3 N=normalize(vec3(slope.x,1.,slope.y));
    vec3 R=reflect(-v,N);
    float wall=-1., reach=8.;
    for(int i=0;i<8;i++){
      wall=max(wall,(elevation(p+R.xz*reach)-seaLevel)/reach-R.y);
      reach*=1.66;
    }
    vec3 sky=mix(haze,vec3(.24,.075,.061),smoothstep(.06,.76,R.y));
    float glow=max(0.,dot(R,sun));
    sky+=(1.-.92*weather.x)*vec3(1.,.65,.25)*(.29*pow(glow,12.)+2.1*pow(glow,180.)+8.*pow(glow,1120.));
    float disc=1.-smoothstep(.121,.154,distance(R,saturn));
    sky=mix(sky,vec3(.12,.081,.065)+vec3(.72,.5,.29)*smoothstep(-.04,.09,R.y-saturn.y),disc*(1.-weather.x));
    sky=reflectStorm(sky,wp,R);
    vec3 cliff=mix(vec3(.042,.026,.026),haze*.36,exp(-max(0.,wall)*3.));
    vec3 reflection=mix(sky,cliff,smoothstep(-.043,.069,wall));
    float fresnel=.088+.87*pow(1.-clamp(dot(v,N),0.,1.),4.);
    vec3 c=mix(vec3(.009,.019,.029)*(.68+.48*wave.y),reflection,fresnel);
    return c+vec3(.71,.57,.36)*wake*(.18+b.r);
  }
`
