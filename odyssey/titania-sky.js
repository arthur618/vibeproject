// A magnified view from the canyon. The thin rings share one plane,
// with the front half visible across the unlit limb.
export const titaniaSky = `
uniform vec4 uranus;
vec3 messinaSky(vec3 d, vec2 uv){
  float light=weather.y;
  float night=1.-smoothstep(.26,.7,light);
  float dawn=1.-smoothstep(.05,.25,abs(light-.74));
  vec3 c=texture2D(galaxy,uv).rgb*vec3(.52,.66,1.)*(1.52-light);
  float s=distance(d,sun);
  float halo=exp(-abs(d.y)*10.);
  c+=halo*mix(vec3(.016,.043,.09),vec3(.36,.13,.042),dawn*exp(-s*2.));
  c+=vec3(1.,.73,.47)*light*(.0012/(.001+s*s)+1.-smoothstep(.007,.011,s));
  vec3 center=uranus.xyz;
  float r=uranus.w;
  vec3 pole=normalize(vec3(-.37,.93,.11));
  float axis=dot(center,d);
  float b=length(cross(d,center))/r;
  float width=max(.002,fwidth(b));
  if(axis>0.){
    float disc=1.-smoothstep(1.-width,1.+width,b);
    float t=axis-r*sqrt(max(0.,1.-b*b));
    vec3 n=normalize(d*t-center);
    float lat=dot(n,pole);
    float lon=atan(dot(n,cross(pole,center)),dot(n,cross(cross(pole,center),pole)));
    float shine=dot(n,normalize(vec3(-.86,.46,.43-night*.93)));
    float terminator=smoothstep(-.15,.12,shine);
    float limb=pow(1.-max(0.,dot(n,-d)),3.);
    vec3 cyan=vec3(.09,.64,.72);
    c+=cyan*(.18*exp(-52.*abs(b-1.))+.028*exp(-8.*abs(b-1.)))*(.28+.72*terminator);
    if(b<1.06){
      vec2 p=vec2(cos(lon+time*.012),lat*13.);
      float streak=texture2D(grit,p*.051).b;
      float band=lat+.004*(streak-.5);
      float belt=sin(band*93.)+.7*sin(band*37.)+.45*sin(band*311.);
      float edge=smoothstep(.54,.76,abs(band));
      vec3 albedo=mix(vec3(.058,.55,.7),vec3(.53,.84,.89),edge);
      albedo+=vec3(.055,.11,.12)*(.18*belt+.74*streak+.32*lat);
      albedo+=vec3(.34,.49,.42)*exp(-abs(band-.56)*137.);
      vec3 body=mix(vec3(.002,.008,.024)+albedo*.013,albedo*(.22+sqrt(max(0.,shine))),terminator);
      body+=cyan*limb*(.09+.81*terminator);
      float polar=exp(-abs(abs(lat)-.81-.028*sin(8.*lon+time*.6))*56.);
      body+=vec3(.022,.44,.31)*polar*(.59+.41*sin(lon*41.+time*2.))*night;
      c=mix(c,body,disc);
    }
    float q=dot(d,pole);
    if(abs(q)>.0001){
      float h=dot(center,pole)/q;
      float radius=length(h*d-center)/r;
      float blur=max(.004,fwidth(radius));
      float lines=exp(-abs(radius-1.99)/blur)+.57*exp(-abs(radius-1.82)/blur)+.32*exp(-abs(radius-1.66)/blur);
      float dust=exp(-abs(radius-1.87)*17.);
      float front=step(0.,h)*(h<t?1.:1.-disc);
      c+=vec3(.52,.67,.78)*front*(lines*min(.82,.014/blur)+.066*dust);
    }
  }
  return c;
}
`
export function titaniaBackdrop(sky, parent) {
  sky.defines.TITANIA = 1
  if (parent) parent.visible = false
  const dir = sky.uniforms.sun.value.clone()
  const view = (sky.uniforms.uranus = { value: [0, 0, -1, 0.2] })
  return (aspect) => {
    const wide = Math.min(1, Math.max(0, (aspect - 0.48) / 0.92))
    dir.set(0.019 + wide * 0.034, 0.307, -1).normalize()
    dir.toArray(view.value)
    view.value[3] = 0.155 + 0.092 * wide
  }
}
