// A ray-sphere intersection holds Neptune fixed in the local sky. The
// equatorial plane intersects each sight line separately, so the rings
// can pass both behind and in front of the limb.
export const tritonSky = `
  uniform vec3 neptuneDir;
  uniform float neptuneRadius;
  uniform sampler2D neptuneMap;
  uniform bool neptuneReady;
  vec3 southernSky(vec3 d, vec2 uv){
    vec3 centre=normalize(neptuneDir);
    float radius=neptuneRadius;
    float storm=weather.x;
    float rim=exp(-max(0.,d.y)*8.);
    float twilight=exp(-abs(d.y-.07)*16.);
    float glow=length(d-sun);
    vec3 c=texture2D(galaxy,uv).rgb*vec3(.47,.61,.88);
    c+=vec3(.008,.014,.052)*exp(-abs(d.y-.27)*3.);
    c+=vec3(1.,.67,.39)*(.0013/(glow*glow+.00055)+.05*exp(-glow*7.));
    c+=vec3(2.,1.4,.98)*(1.-smoothstep(.012,.014,glow));
    float axial=dot(centre,d);
    vec3 axis=normalize(vec3(-.37,.91,.03));
    float offset=length(cross(d,centre))/radius;
    if(axial>0.){
      float face=length(d-centre);
      float width=max(.002,fwidth(offset));
      float disc=1.-smoothstep(1.-width,1.+width,offset);
      vec3 blue=vec3(.058,.37,.91);
      c+=blue*(.25*exp(-38.*abs(offset-1.))+.036*exp(-5.*abs(offset-1.)));
      float t=axial-radius*sqrt(max(0.,1.-offset*offset));
      if(offset<1.03){
        vec3 n=normalize(d*t-centre);
        vec3 eq=normalize(cross(axis,centre));
        float lat=dot(n,axis);
        float y=asin(clamp(lat,-1.,1.))*.31831+.5;
        float lon=atan(dot(n,eq),dot(n,cross(axis,eq)))*.159155+.5;
        vec2 st=vec2(fract(lon+time*.004+.003*sin(lat*13.+time*.12)),y);
        vec3 deck=neptuneReady?texture2D(neptuneMap,st).rgb:vec3(.18,.42,.83);
        vec2 belt=vec2(st.x*.53,st.y*1.45);
        float eddy=texture2D(grit,belt*.033+time*.00031).r;
        belt.y+=eddy*.034;
        float cloud=texture2D(grit,belt*.17).r;
        float streaks=smoothstep(.52,.84,cloud)*(.42+.58*sin(belt.y*137.));
        float day=dot(n,normalize(vec3(-.87,.54,.32)));
        float depth=max(0.,dot(n,-d));
        float limb=pow(1.-depth,3.);
        vec3 albedo=pow(deck,vec3(1.92,1.43,1.34))*vec3(.76,1.18,1.);
        albedo+=vec3(.045,.13,.16)*(.26+streaks+eddy*.38)+.017*sin(belt.y*83.);
        vec3 body=mix(vec3(.002,.008,.037)+albedo*.037,albedo*(.18+.97*sqrt(max(0.,day))),smoothstep(-.21,.13,day));
        body+=vec3(.14,.62,1.)*limb*(.16+.77*smoothstep(-.35,.4,day));
        c=mix(c,body,disc);
      }
      float q=dot(d,axis);
      if(q>.001){
        float plane=dot(centre,axis)/q;
        float r=length(plane*d-centre)/radius;
        float w=max(.006,fwidth(r));
        float bands=exp(-abs(r-2.52)/w)+.48*exp(-abs(r-2.14)/w)+.19*exp(-abs(r-1.95)/.09);
        float visible=plane<t?1.:1.-disc;
        c+=vec3(.18,.33,.52)*bands*visible*min(1.,.009/w);
      }
    }
    vec3 dusk=mix(vec3(.6,.255,.212),vec3(.18,.22,.47),smoothstep(.44,1.72,glow));
    c+=dusk*twilight*.39+vec3(.09,.135,.29)*rim;
    float bands=texture2D(grit,vec2(uv.x*.29+time*.00052,d.y*.38)).r;
    c=mix(c,haze,(.29+.55*storm)*rim*(.71+.39*bands));
    return c;
  }
`

export function tritonBackdrop(sky, planet) {
  const material = planet?.children[0]?.material
  sky.defines.TRITON = 1
  const u = sky.uniforms
  u.neptuneDir = { value: u.sun.value.clone() }
  u.neptuneRadius = { value: 0.194 }
  u.neptuneMap = material?.uniforms?.albedo ?? { value: null }
  u.neptuneReady = material?.uniforms?.ready ?? { value: false }
  if (planet) planet.visible = false
  return (aspect) => {
    const wide = Math.min(1, Math.max(0, (aspect - 0.46) / 0.88))
    u.neptuneDir.value.set(0.067 + 0.344 * wide, 0.254 + 0.028 * wide, -1).normalize()
    u.neptuneRadius.value = 0.137 + 0.066 * wide
  }
}
