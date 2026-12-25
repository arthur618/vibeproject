// Sky and water sample the same angular field. Ribbons run all the way
// around the horizon, with periodic harmonics to hide the azimuth wrap.
export const polarGlow = `
  float polarNoise(float a, float t){
    return texture2D(grit,vec2(a*.15915494,t)).r;
  }
  vec3 curtain(float angle,float h,float t,float layer){
    float a=angle+layer*2.3;
    a+=.09*sin(a*3.+t*.12)+.072*sin(a*7.-t*.17)+.019*sin(a*17.+t*.44);
    float u=a+.05*t;
    float folds=.065*sin(a*3.+.28*t)+.041*sin(a*8.-.19*t)+.014*sin(a*17.+.27*t);
    float height=.224+layer*.121+folds*1.23+.034*(polarNoise(u,.15+t*.007)-.5);
    float reach=h-height;
    float band=exp(-abs(reach)*45.);
    float beam=polarNoise(u*5.,.35-t*.011);
    float fine=polarNoise(u*13.,.24+t*.021);
    float energy=.44+.56*sin(u*5.+sin(a*11.-.18*t))*.72+.21*sin(2.*a-.36*t);
    float filament=.26+beam*beam*1.48+.64*fine*fine;
    float lift=max(0.,reach);
    float rays=smoothstep(-.021,.023,reach)*exp(-lift*(5.4+4.*beam))*filament;
    vec3 spectral=mix(vec3(.028,1.04,.48),vec3(.016,.45,.62),smoothstep(.005,.15,lift));
    spectral=mix(spectral,vec3(.75,.079,.77),smoothstep(.085,.23,lift));
    vec3 emission=spectral*(.24*band+.87*rays);
    emission+=vec3(.042,.23,.16)*exp(-abs(reach)*14.);
    return emission*max(.035,energy)*(1.-.46*layer);
  }
  vec3 aurora(vec3 d,float t){
    if(d.y<.01||d.y>.89) return vec3(0.);
    float h=d.y/max(.01,length(d.xz));
    float a=atan(d.x,-d.z)+.127*h;
    return (curtain(a,h,t,0.)+curtain(a,h,t,1.))*smoothstep(.01,.10,d.y);
  }
`
