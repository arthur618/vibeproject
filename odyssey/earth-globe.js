// The three maps are display-referred. The sun direction stays fixed in
// world space through every turn.
import * as T from 'three'

const vertexShader = `
  varying vec2 st;
  varying vec3 radial, eye, pole;
  void main(){
    vec4 mv=modelViewMatrix*vec4(position,1.);
    eye=-mv.xyz*mat3(viewMatrix);
    radial=mat3(modelMatrix)*normal;
    pole=normalize(modelMatrix[1].xyz);
    st=uv;
    gl_Position=projectionMatrix*mv;
  }
`

const air = `
  uniform vec3 sun;
  varying vec3 radial,eye;
  float gaussian(float x){return exp(-x*x);}
  // The low red band follows the terminator. The brightest part is where
  // the pilot looks through it, along the direction of the incoming light.
  vec3 horizon(float elevation,float forward,float height){
    float day=smoothstep(-.16,.19,elevation);
    float dusk=gaussian((elevation+.026)/.118);
    float scatter=pow(forward,12.);
    vec3 blue=mix(vec3(.023,.047,.096),vec3(.19,.55,1.12),day);
    vec3 rim=blue*exp(-height*.46);
    rim+=day*vec3(.53,.43,.32)*exp(-height*2.);
    rim+=dusk*(vec3(1.12,.3,.036)+scatter*vec3(.84,.77,.32))*exp(-height*1.45);
    rim+=dusk*vec3(.3,.055,.072)*exp(-height*.64);
    return rim;
  }
`

const atmosphere = `
  ${air}
  void main(){
    vec3 N=normalize(radial),V=normalize(eye);
    // At the rear intersection with the shell, project the radius onto
    // the plane normal to the ray to find its closest pass to the Earth.
    vec3 tangent=N-V*dot(N,V);
    float h=max(0.,length(tangent)*1.042-1.);
    float d=dot(normalize(tangent),sun);
    vec3 glow=horizon(d,max(0.,-dot(V,sun)),h*295.);
    // Faint, elevated airglow above the night limb.
    glow+=vec3(.09,.17,.135)*gaussian((h-.014)/.002)*(1.-smoothstep(-.36,-.06,d));
    gl_FragColor=vec4(glow,1.-smoothstep(.03,.042,h));
  }
`

const fragmentShader = `
  ${air}
  varying vec2 st;
  varying vec3 pole;
  uniform sampler2D albedo,clouds,lights;
  uniform bool ready,detailed;
  uniform float clock;

  // Tile the mid-latitude part of the cloud texture for fine detail,
  // avoiding the horizontal streaks of its polar caps.
  float detail(vec2 p){
    p.y=.16+.68*abs(2.*fract(.72*p.y)-1.);
    return texture2D(clouds,p).r;
  }

  // Scatter bright neighbourhoods inside the city footprints only. Hash
  // the geographic cell rather than the screen so lights never swim.
  float neighbourhoods(vec2 p){
    vec3 seed=fract(floor(p).xyx*vec3(.1031,.1030,.0973));
    seed+=dot(seed,seed.yzx+33.33);
    vec3 rnd=fract((seed.xxy+seed.yzz)*seed.zyx);
    vec2 delta=fract(p)-.2-.6*rnd.xy;
    return rnd.z*rnd.z*exp(-dot(delta,delta)*16.);
  }

  void main(){
    vec3 N=normalize(radial),V=normalize(eye);
    float d=dot(N,sun),mu=max(0.,dot(N,V));
    float day=smoothstep(-.115,.125,d);
    float dusk=gaussian((d-.022)/.134);
    vec3 land=ready?texture2D(albedo,st).rgb:vec3(.09,.23,.47);
    float water=smoothstep(.025,.20,land.b-max(land.r,land.g));
    float cloud=0.,shadow=0.,relief=0.,grain=0.;
    vec3 city=vec3(0.);
    if(detailed){
      // Intersect the eye and solar rays with a thin, independently moving
      // cloud deck. Convert east/north displacements to equirectangular UV.
      vec3 east=cross(pole,N);
      float parallel=max(.028,length(east));
      east/=parallel;
      vec3 north=cross(N,east);
      vec2 units=vec2(.159155/parallel,.31831);
      vec2 parallax=vec2(dot(east,V),dot(north,V))*.0042/(mu+sqrt(mu*mu+.0042));
      vec2 shade=vec2(dot(east,sun),dot(north,sun))*.002/max(.21,d);
      float wind=.00028*clock;
      vec2 weather=st+vec2(-wind,.0014*sin(st.x*50.265+clock*.19)*parallel);
      vec2 top=weather+units*parallax;
      // Two nested scales of filaments keep the cloud banks ragged
      // when a single base texel spans several pixels in low orbit.
      float cirrus=detail(top*8.+vec2(-wind*2.,.04));
      float fleck=detail(top*41.+vec2(wind*7.,.29));
      float wisps=(.8*cirrus+.48*fleck-.29)*smoothstep(.02,.15,parallel);
      vec2 curl=vec2(fleck-.28,cirrus-.24)*.00064;
      float mass=texture2D(clouds,top+curl).r;
      shadow=texture2D(clouds,weather+units*shade+curl).r;
      float lightSide=texture2D(clouds,top+units*shade*.65).r;
      grain=detail(st*34.+vec2(0.,.05));
      cloud=clamp(mass*(1.37+wisps)+.12*cirrus+.05*fleck,0.,1.);
      relief=clamp(mass-lightSide+wisps*cloud,-.6,.6);

      // Resolve the largest urban clusters into smaller lights as the
      // footprint of a pixel falls below the resolution of the night map.
      float zoom=1.-smoothstep(.00012,.0005,length(fwidth(st)));
      float light=max(0.,texture2D(lights,st).r-.063);
      float halo=max(0.,texture2D(lights,st,2.3).r-.059);
      float clusters=neighbourhoods(st*vec2(12288.,6144.));
      float lamps=light*mix(3.1,.48+grain*1.48+clusters*13.,zoom);
      city=vec3(1.,.56,.2)*lamps+vec3(.67,.82,1.)*lamps*lamps*.19;
      city+=vec3(2.1,.73,.21)*halo*(1.-.76*zoom);
      city*=1.-.52*cloud;
    }
    // Sun glitter on open water. The sharp reflection sits within a wider
    // lobe of light scattered by wave facets, and is tinted at low sun.
    float gloss=max(0.,dot(reflect(-sun,N),V));
    float glitter=.32*pow(gloss,16.)+.93*pow(gloss,125.);
    vec3 solar=mix(vec3(1.,.5,.2),vec3(1.,.94,.82),smoothstep(-.04,.33,d));
    vec3 ocean=land*vec3(.24,.72,1.04)+vec3(.002,.034,.063)*grain;
    vec3 ground=mix(land*vec3(1.07,1.05,.99)*(.96+.18*grain),ocean,water);
    vec3 lit=ground*(.26+1.07*sqrt(max(0.,d)))*mix(solar,vec3(1.),.52);
    lit+=water*glitter*solar*(.8+.86*grain);
    lit*=1.-.56*shadow;
    vec3 white=vec3(.9,.958,1.)*(.41+.73*sqrt(max(0.,d))+.55*relief);
    lit=mix(lit,white*solar,cloud);
    vec3 dark=vec3(.006,.017,.049)+ground*vec3(.056,.081,.109);
    dark+=cloud*vec3(.075,.111,.167)+city;
    vec3 color=mix(dark,lit,day);
    color+=dusk*(vec3(.11,.032,.036)+cloud*vec3(.38,.122,.029));

    // Extinction and in-scatter along the last few degrees of sightline.
    float forward=max(0.,-dot(V,sun));
    float limb=exp(-mu*9.);
    float haze=(1.-mu)*(1.-mu)*day;
    color=mix(color,vec3(.33,.63,.98),haze*.51);
    color=mix(color,horizon(d,forward,0.),limb);
    gl_FragColor=vec4(color,1.);
  }
`

export function createEarth(sphere, loader, sunlight) {
  const group = new T.Group()
  const uniforms = {
    sun: { value: sunlight },
    albedo: { value: null },
    clouds: { value: null },
    lights: { value: null },
    ready: { value: false },
    detailed: { value: false },
    clock: { value: 0 },
  }
  const globe = new T.Mesh(sphere, new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader }))
  const shell = new T.Mesh(
    sphere,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: atmosphere,
      side: T.BackSide,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  )
  shell.scale.setScalar(1.042)
  group.rotation.z = -0.409
  globe.rotation.y = -2.1
  group.add(globe, shell)

  // Keep the original composite at interplanetary distances. Acquire the
  // separate 4K maps on approach, swapping all three together when ready.
  const path = './assets/planets/earth'
  loader.load(path + '.jpg', (tex) => {
    if (uniforms.detailed.value) return tex.dispose()
    tex.wrapS = T.RepeatWrapping
    uniforms.albedo.value = tex
    uniforms.ready.value = true
  })
  let requested = false
  group.userData.advance = (dt, distance) => {
    uniforms.clock.value += dt
    if (distance > 32 || requested) return
    requested = true
    Promise.all(['day', 'clouds', 'lights'].map((name) => loader.loadAsync(path + '-' + name + '.jpg')))
      .then(([day, clouds, lights]) => {
        day.wrapS = clouds.wrapS = lights.wrapS = T.RepeatWrapping
        clouds.format = lights.format = T.RedFormat
        uniforms.albedo.value?.dispose()
        uniforms.albedo.value = day
        uniforms.clouds.value = clouds
        uniforms.lights.value = lights
        uniforms.ready.value = uniforms.detailed.value = true
      })
      .catch(() => {
        // Keep the composite available if a high-resolution map is missing.
      })
  }
  return group
}
