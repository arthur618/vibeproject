import * as T from 'three'

// Display colours for an instrument view through opaque matter. The final
// number tilts the illustrative dipole relative to the local vertical.
const styles = {
  jupiter: [0x330f20, 0xff5016, 0xffed97, 0xffbf62, 10],
  saturn: [0x35143f, 0xff9147, 0xfff8ce, 0xffdfab, 0],
  uranus: [0x052046, 0x09bcad, 0xceffff, 0x59ffba, 59],
  neptune: [0x140b47, 0x346aff, 0x98faff, 0xd096ff, -47],
}
const vertexShader = `
  varying vec3 point;
  void main(){
    point=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
  }`

// The proxy has no visible surface. March the chord from its near endpoint
// or the eye (when inside), through warped shells of different composition.
const fluid = `
  precision highp sampler3D;
  uniform sampler3D field;
  uniform vec3 center,low,heat,peak;
  uniform float radius,clock,opacity,tilt,ice,scan;
  uniform int steps;
  varying vec3 point;
  mat2 spin(float a){
    float c=cos(a),s=sin(a);
    return mat2(c,s,-s,c);
  }
  void main(){
    vec3 ro=(cameraPosition-center)/radius;
    vec3 rd=normalize(point-cameraPosition);
    float b=dot(ro,rd);
    float d2=max(0.,dot(ro,ro)-b*b);
    float chord=sqrt(max(0.,1.96-d2));
    float nearT=max(0.,-b-chord), farT=-b+chord;
    if(farT<=nearT)discard;
    float stride=(farT-nearT)/float(steps);
    float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
    float t=nearT+stride*(.45+.1*grain);
    float trans=1.;
    vec3 color=vec3(0.);
    float time=clock*.09;
    for(int i=0;i<22;i++){
      if(i>=steps || trans<.018)break;
      vec3 p=ro+rd*t;
      float r=length(p);
      p.xy=spin(-tilt)*p.xy;
      p.xz=spin(time+.79*r-.55*p.y)*p.xz;
      vec3 q=p*vec3(.28,.4,.28)+vec3(.255,-time*.04,.73+tilt);
      vec4 billow=texture(field,q);
      vec4 roll=texture(field,2.5*q+.37*billow.bra+time*.048);
      vec4 fine=texture(field,6.2*q+.32*roll.abr+.19*billow.bra);
      float h=.59*(billow.b-.5)+.39*(roll.r-.5)+.23*(fine.r-.5);
      float shell=r-h*mix(.8,.46,ice);
      float fill=1.-smoothstep(.79,1.23,shell);
      float fringe=exp(-9.*abs(shell-1.));
      float band=2.2*p.y+3.4*h+.22*fine.a-.29*time;
      float fold=mix(band,3.*r+1.2*band,ice);
      float vein=pow(.5+.5*cos(7.*fold),9.);
      float thread=pow(.5+.5*cos(30.*fold+fine.g*3.),7.);
      float cell=smoothstep(.25,.77,.4*roll.b+.32*billow.g+.28*fine.g);
      float power=cell*(.48+1.02*vein+.56*thread)+.32*fringe+.21*h;
      power*=.64+.70*smoothstep(-.3,.5,h-.31*p.x+.23*p.y);
      float a=1.-exp(-stride*(fill*(2.3+7.*cell)+fringe*1.35));
      vec3 c=low+heat*(power*1.12+.035)+peak*(.44*power*power*power+.12*fringe);
      c+=peak*scan*max(0.,1.-abs(r-fract(clock*.83)*1.45)*19.);
      color+=trans*a*c;
      trans*=1.-a;
      t+=stride;
    }
    float alpha=1.-trans;
    color/=max(.001,alpha);
    // The denser central current is resolved on two interior isosurfaces.
    // The forward intersections move independently as the pilot flies by.
    float inside=1.-smoothstep(.46,.86,length(ro));
    if(inside>.0){
      color*=1.-.48*inside;
      for(int i=0;i<2;i++){
        float k=float(i);
        vec3 p=ro+rd*(sqrt(max(.001,.76+.49*k-d2))-b);
        p.xy=spin(tilt+.22*k+time*.21)*p.xy;
        p.xz=spin(-time*.48)*p.xz;
        vec3 q=p*.32+vec3(.23,clock*.018,.54);
        vec4 w=texture(field,q);
        vec4 f=texture(field,2.6*q+.40*w.bra);
        vec4 m=texture(field,6.*q+.37*f.abr);
        float vein=4.*p.y+2.*p.x+6.*w.b+2.1*f.r+.53*m.a;
        float fold=pow(.5+.5*cos(vein*3.),5.);
        float thread=pow(.5+.5*cos(vein*18.+m.g),7.);
        float light=smoothstep(.22,.82,.34*w.b+.42*f.g+.24*m.r);
        color+=inside*light*(heat*(1.63*fold+.34*thread)+peak*(2.3*thread+.3)*fold*fold);
      }
    }
    color=1.-exp(-color*1.39);
    gl_FragColor=vec4(color,alpha*opacity);
  }`

// Each ribbon follows r = L sin²(theta). Neighbouring ribbons have a slight
// twist and carry pulses along the field. Fade the occluded arc analytically
// since neither the fluid nor the field writes to the depth buffer.
const ribbonVertex = `
  uniform vec3 center;
  uniform float radius,clock;
  varying vec4 strand;
  void main(){
    float v=position.x, seed=position.z;
    float theta=.39+v*2.36;
    float a=uv.x+.056*clock+.11*sin(3.*theta+seed+.36*clock);
    float r=uv.y*pow(sin(theta),2.);
    vec3 p=r*vec3(cos(a)*sin(theta),cos(theta),sin(a)*sin(theta));
    vec3 world=(modelMatrix*vec4(p,1.)).xyz;
    vec3 origin=(cameraPosition-center)/radius;
    vec3 ray=(world-cameraPosition)/radius;
    vec3 nearP=origin+ray*clamp(-dot(origin,ray)/max(.001,dot(ray,ray)),0.,1.);
    float fade=smoothstep(.79,1.08,length(nearP))*smoothstep(.89,1.11,r);
    vec4 mv=viewMatrix*vec4(world,1.);
    vec3 tangent=vec3(cos(a)*(3.*cos(theta)*cos(theta)-1.),-3.*sin(theta)*cos(theta),sin(a)*(3.*cos(theta)*cos(theta)-1.));
    vec3 along=mat3(modelViewMatrix)*tangent;
    vec3 across=cross(normalize(mv.xyz),along);
    mv.xyz+=across/max(.001,length(across))*position.y*radius*.031;
    gl_Position=projectionMatrix*mv;
    strand=vec4(v,position.y,seed,fade);
  }`
const ribbonFragment = `
  uniform vec3 arc,peak;
  uniform float clock,opacity;
  varying vec4 strand;
  void main(){
    float stroke=abs(strand.y);
    float pulse=pow(.5+.5*cos(15.*strand.x+strand.z-clock*2.4),9.);
    float wisps=.5+.5*sin(strand.z+clock*.44+6.*strand.x);
    float alpha=(.21*exp(-3.*stroke)+.81*exp(-10.*stroke))*(.24+.45*wisps+1.65*pulse);
    gl_FragColor=vec4(mix(arc,peak,pulse*.8),opacity*alpha*strand.w);
  }`

function ribbons() {
  const xyz = [],
    uv = [],
    indices = []
  for (let j = 0; j < 32; j++) {
    const family = Math.floor(j / 4)
    const angle = family * 2.4 + 0.056 * (j % 4)
    const r = 1.48 + 0.54 * (0.5 + 0.5 * Math.sin(family * 4.3)) + 0.082 * (j % 4)
    for (let k = 0; k <= 84; k++) {
      const i = xyz.length / 3
      for (const side of [-1, 1]) {
        xyz.push(k / 84, side, family * 6.71 + (j % 4) * 0.37)
        uv.push(angle, r)
      }
      if (k) indices.push(i - 2, i - 1, i, i - 1, i + 1, i)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  return geometry
}

export function createDynamo(scene, effect, id, volume, core) {
  const [low, heat, peak, arc, angle] = styles[id]
  const tint = (hex) => ({ value: new T.Color(hex).convertLinearToSRGB() })
  const uniforms = {
    clock: { value: 0 },
    opacity: { value: 0 },
    scan: { value: 0 },
    steps: { value: 14 },
    center: { value: new T.Vector3(core.x, core.y, core.z) },
    radius: { value: core.radius },
    field: { value: volume },
    low: tint(low),
    heat: tint(heat),
    peak: tint(peak),
    arc: tint(arc),
    ice: { value: +(id === 'neptune' || id === 'uranus') },
    tilt: { value: T.MathUtils.degToRad(angle) },
  }
  const orb = new T.Mesh(
    new T.SphereGeometry(1.41, 56, 40),
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader: fluid,
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.BackSide,
    }),
  )
  const lines = new T.Mesh(
    ribbons(),
    new T.ShaderMaterial({
      vertexShader: ribbonVertex,
      fragmentShader: ribbonFragment,
      uniforms,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending,
    }),
  )
  lines.rotation.z = uniforms.tilt.value
  lines.frustumCulled = false
  orb.renderOrder = -4
  lines.renderOrder = -3
  for (const mesh of [orb, lines]) {
    mesh.position.copy(uniforms.center.value)
    mesh.scale.setScalar(core.radius)
    scene.add(mesh)
  }
  function update(time, depth, quality, scanning) {
    // On slower GPUs march the dense fluid into the same bounded target
    // as the convection field. Keep ribbons and sparks at screen resolution.
    const layer = quality === 'low' ? effect : scene
    if (orb.parent !== layer) layer.add(orb)
    orb.visible = lines.visible = depth > 0.48
    uniforms.clock.value = time
    uniforms.opacity.value = T.MathUtils.smoothstep(depth, 0.48, 0.76)
    uniforms.steps.value = quality === 'high' ? 22 : quality === 'low' ? 10 : 15
    uniforms.scan.value = +scanning
  }
  function dispose() {
    for (const item of [orb, lines]) {
      item.removeFromParent()
      item.geometry.dispose()
      item.material.dispose()
    }
  }
  return { update, dispose }
}
