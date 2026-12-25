import * as T from 'three'

// Each instance is a folded sheet of emission, with rays along the local
// vertical. Use integer harmonics around the oval so its seam stays closed.
const curtain = {
  vertexShader: `
   varying vec3 ribbon;
   varying float facing;
   void main(){
     float id=float(gl_InstanceID), k=mod(id,5.);
     float a=uv.x*6.2831853, h=uv.y;
     float t=clock*.36+id*2.53;
     float x=a+.02*sin(a*9.+t)+.009*sin(17.*a-t);
     float fold=.041*sin(5.*x+t*.39)+.021*sin(13.*x-t*.58)
               +.008*sin(38.*x+t)+.0015*sin(65.*x-t*1.4);
     float lat=1.052+.046*k+fold-storm*(.087-.014*k);
     float top=.044+.012*sin(x*7.+t)+.006*sin(x*23.-t)+storm*.025;
     float r=1.012+h*top;
     ribbon=vec3(x,h,id);
     vec3 point=vec3(cos(lat)*cos(a),sin(lat)*sign(4.5-id),-cos(lat)*sin(a));
     // Interpolate the signed view angle across folds. Using a face
     // normal here breaks the luminous bands into sharp vertical panels.
     float slope=(.205*cos(5.*x+t*.39)+.273*cos(13.*x-t*.58)
                 +.304*cos(38.*x+t)+.0975*cos(65.*x-t*1.4))
                 *(1.+.18*cos(a*9.+t)+.153*cos(17.*a-t));
     vec3 east=vec3(-sin(a),0.,-cos(a));
     vec3 north=cross(point,east)*sign(4.5-id);
     vec3 n=normalize(normalMatrix*(cos(lat)*north-slope*east));
     facing=dot(n,normalize((modelViewMatrix*vec4(r*point,1.)).xyz));
     emit(point,r);
   }`,
  fragmentShader: `
   varying vec3 ribbon;
   varying float facing;
   void main(){
     float h=ribbon.y,id=ribbon.z,t=.65*clock+id*14.;
     float x=ribbon.x+.004*sin(ribbon.x*46.+t)+.002*sin(ribbon.x*101.-t);
     float q=8.*x+t*.24;
     float veil=.52+.28*sin(q)+.20*sin(21.*x-t*.48);
     float rays=.70+.21*sin(x*83.-t)+.14*sin(174.*x+t*1.4)
               +(.18*sin(457.*x-t*1.5)+.14*sin(761.*x+t*1.1))*(1.-smoothstep(.001,.007,fwidth(x)));
     // Fade grazing folds instead of exposing the edges of the mesh.
     float glow=smoothstep(.0,.18,h)*(1.-smoothstep(.13,.98,h))*smoothstep(.035,.68,abs(facing));
     vec3 base=mix(vec3(.065,1.,.29),vec3(.015,.92,.96),.4+.42*sin(q*1.875+id));
     vec3 crown=mix(vec3(.42,.14,.88),vec3(1.,.12,.45),storm);
     vec3 color=mix(base,crown,smoothstep(.24,.83,h));
     gl_FragColor=vec4(color,night*glow*veil*rays*(.95+storm*.26));
   }`,
}

// Localised lightning in a belt of storms. Only a few small cloud patches
// flash at any time. Their centres follow the spinning globe.
const thunder = {
  vertexShader: `
   varying vec2 p;
   varying float flash;
   float rand(float id){return fract(sin(id)*1365.68);}
   void main(){
     float i=float(gl_InstanceID)+1.;
     float t=fract(clock*(.26+.24*rand(21.*i))+rand(i*4.7));
     flash=exp(-42.*t)+.67*exp(-abs(t-.074)*95.);
     p=uv*2.-1.;
     float lon=(i<40.?1.+rand(i)*1.56:6.283*rand(i));
     float lat=rand(7.2*i)*1.11-.42;
     float span=.013+.019*rand(i*5.);
     lon+=p.x*span;
     lat+=p.y*span;
     emit(vec3(cos(lat)*cos(lon),sin(lat),-cos(lat)*sin(lon)),1.003);
   }`,
  fragmentShader: `
   varying vec2 p;
   varying float flash;
   void main(){
     float r=length(p);
     float vapor=.88+.12*sin(p.x*41.+sin(32.*p.y))+ .09*sin(29.*p.y+sin(27.*p.x));
     float arc=abs(p.x+.065*sin(p.y*19.)+.035*sin(p.y*54.));
     float hot=exp(-arc*52.-abs(p.y)*8.);
     vec3 color=vec3(.32,.64,1.)*exp(-r*r*6.)*vapor+vec3(.78,.94,1.)*(exp(-r*6.)+hot);
     gl_FragColor=vec4(color,night*flash);
   }`,
}

function layer(uniforms, effect, count, w, h) {
  const geo = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1, w, h))
  geo.instanceCount = count
  const common = `uniform float clock,storm,fade;varying float night;`
  const mesh = new T.Mesh(
    geo,
    new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader:
        common +
        `
     uniform vec3 sun;
     void emit(vec3 n,float r){
       float d=dot(sun,normalize(mat3(modelMatrix)*n));
       night=fade*(1.-smoothstep(-.31,.08,d));
       gl_Position=projectionMatrix*modelViewMatrix*vec4(r*n,1.);
     }` +
        effect.vertexShader,
      fragmentShader: common + effect.fragmentShader,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  return mesh
}

function sunrise(sun) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.ShaderMaterial({
      uniforms: { gain: { value: 0 } },
      vertexShader: `
     varying vec2 p;
     void main(){
       p=position.xy*2.;
       vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.);
       v.xy+=p*3000.;
       gl_Position=projectionMatrix*v;
     }`,
      fragmentShader: `
     varying vec2 p;
     uniform float gain;
     void main(){
       float r=length(p);
       float halo=exp(-r*5.)*.6+exp(-r*r*93.);
       float streak=exp(-abs(p.y)*117.-abs(p.x)*3.);
       float rays=pow(abs(cos(atan(p.y,p.x)*5.)),32.)*exp(-r*9.);
       vec3 light=vec3(1.,.52,.19)*halo+vec3(1.,.88,.68)*(streak+.53*rays);
       gl_FragColor=vec4(light,gain*(1.-smoothstep(.62,1.,r)));
     }`,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending: T.AdditiveBlending,
    }),
  )
  mesh.position.copy(sun.pos)
  mesh.frustumCulled = false
  mesh.renderOrder = 3
  return mesh
}

export function earthWeather(scene, earth, sun) {
  const group = new T.Group()
  group.position.copy(earth.pos)
  group.scale.setScalar(earth.r)
  group.rotation.z = earth.mesh.rotation.z
  const uniforms = {
    sun: { value: sun.pos.clone().sub(earth.pos).normalize() },
    clock: { value: 0 },
    storm: { value: 0 },
    fade: { value: 0 },
  }
  const clouds = layer(uniforms, thunder, 85, 4, 4)
  group.add(clouds, layer(uniforms, curtain, 10, 2048, 1))
  const light = sunrise(sun)
  group.visible = light.visible = false
  scene.add(group, light)
  const down = new T.Vector3(),
    ray = new T.Vector3()
  const { smoothstep, damp } = T.MathUtils
  return (dt, camera, magnetic) => {
    const r = down.copy(earth.pos).sub(camera.position).length() / earth.r
    light.visible = false
    group.visible = r < 7
    if (!group.visible) return
    clouds.rotation.y = earth.mesh.children[0].rotation.y
    uniforms.fade.value = 1 - smoothstep(r, 3, 7)
    uniforms.clock.value += dt
    uniforms.storm.value = damp(uniforms.storm.value, Number(magnetic), 3, dt)
    // Signed angular clearance of the actual solar disc above the limb.
    const alt = down.angleTo(ray.copy(sun.pos).sub(camera.position)) - Math.asin(Math.min(1, 1 / r))
    const gain = smoothstep(alt, -0.022, 0.032) * (1 - smoothstep(alt, 0.15, 0.38)) * uniforms.fade.value
    light.visible = gain > 0
    light.material.uniforms.gain.value = gain
  }
}
