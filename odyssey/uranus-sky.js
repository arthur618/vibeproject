// Display colours for a long exposure above the polar cloud deck.
export const uranusSky = `
  vec3 iceSky(vec3 rd,float s){
    float h=max(0.,rd.y);
    vec3 night=mix(vec3(.056,.071,.153),vec3(.093,.185,.338),exp(-h*4.));
    vec3 dusk=mix(vec3(.32,.49,.62),vec3(.64,.49,.42),exp(-s*3.));
    vec3 c=mix(night,dusk,exp(-h*15.));
    if(rd.y<0.) return mix(dusk,vec3(.085,.245,.38),1.-exp(rd.y*5.));
    // Project stars onto a cube to keep their angular scale near the zenith.
    vec3 a=abs(rd);
    vec2 face=a.y>max(a.x,a.z)?rd.xz/a.y:a.x>a.z?rd.zy/a.x:rd.xy/a.z;
    vec2 cell=face*143.;
    vec2 id=floor(cell);
    float seed=fract(sin(dot(id,vec2(35.45,74.23)))*4317.);
    vec2 offset=.5+.24*sin(vec2(17.,67.)*seed);
    float r=length(fract(cell)-offset);
    float star=smoothstep(.945,1.,seed)*exp(-r*r*38.);
    c+=star*smoothstep(.03,.28,h)*vec3(.67,.78,.9);
    float k=abs(dot(rd,normalize(vec3(-.41,1.,.36))));
    float dust=.28*exp(-k*36.)+.63*exp(-k*505.)+.2*exp(-abs(k-.023)*640.)
               +.39*exp(-abs(k-.051)*511.);
    c+=vec3(.56,.54,.45)*dust*smoothstep(.035,.19,h);
    c+=vec3(1.,.76,.55)*(.00051/(s*s+.001)+.25*exp(-s*42.));
    return c+1.-smoothstep(.006,.009,s);
  }`
