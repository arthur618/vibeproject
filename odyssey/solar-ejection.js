// An expanding flux rope and a diffuse front above an active region.
// Each strand has two edges in 3D. Positions, twists and emissivity are
// evaluated on the GPU, so the pilot can pass through the whole structure.
import * as T from 'three'
export function ejecta(disk, source, euv) {
  const up = source.clone().normalize()
  const east = new T.Vector3(up.z, 0, -up.x).normalize()
  const north = new T.Vector3().crossVectors(up, east)
  const positions = [],
    strands = [],
    indices = []
  let seed = 9781
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 344; i++) {
    const curtain = i < 25
    const trail = i >= 224
    const steps = trail ? 16 : 84
    const phase = rand() * 6.283,
      layer = rand(),
      shift = rand()
    const width = curtain ? 0.049 + rand() * 0.041 : 0.0012 + rand() ** 3 * 0.0055
    const strength = (curtain ? 0.078 : trail ? 0.73 : 0.48) * (0.42 + 0.58 * rand())
    for (let j = 0; j <= steps; j++) {
      const k = positions.length / 3
      for (const side of [-1, 1]) {
        positions.push(j / steps, side * width, trail ? 1 : 0)
        strands.push(phase, layer, shift, side * strength)
      }
      if (j > 0) indices.push(k - 2, k - 1, k, k, k - 1, k + 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('strand', new T.Float32BufferAttribute(strands, 4))
  geo.setIndex(indices)
  const age = { value: 0 },
    time = { value: 0 }
  const material = new T.ShaderMaterial({
    uniforms: { age, time, euv },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float age,time;
      attribute vec4 strand;
      varying vec4 flow; varying float radiance;
      void main(){
        float s=position.x, a=strand.x, l=strand.y, m=strand.z;
        float twist=18.*s+a+time*.85;
        float u=clamp(age*.13,0.,1.);
        float scale=.09+1.23*u;
        float fade=smoothstep(0.,.72,age)*(1.-smoothstep(5.7,9.5,age));
        float rise=sin(3.141593*s);
        float sweep=cos(3.141593*s);
        float w=position.y;
        vec3 p;
        if(position.z<.5){
          // The bright outer rim uncoils from two diverging footpoints.
          float rope=l*.135;
          float kink=.034*sin(11.*s+time*1.6+a*.14)+.013*sin(37.*s-time);
          float crown=.72+.23*m+rope*sin(twist)+kink;
          float span=.21+(.23+.11*m)*rise+.08*cos(twist)*l;
          p=vec3((m-.5)*.49*rise+rope*cos(twist)+kink,
                 (span+w)*sweep+.092*rise*sin(7.*s+time*.3),
                 (crown+w)*rise-.037);
          p.x+=.18*p.z;
        }else{
          // Plasma packets travel outward along bent field lines.
          float packet=fract(m+age*(.23+.26*l));
          float h=packet*(.76+.22*l)+s*.12;
          p=vec3((.063+.24*h)*sin(a)+w+.038*sin(h*4.+a),
                 (.14+.36*h)*cos(a)+w+.06*sin(h*6.+a),h);
          fade*=sin(packet*3.141593)*rise;
        }
        p=vec3(p.xy*scale,1.+scale*p.z);
        flow=vec4(sign(strand.w),s,fade/(.8+.35*scale),a); radiance=abs(strand.w);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec4 flow; varying float radiance;
      uniform float euv,time;
      void main(){
        float f=flow.y*46.+flow.w-3.3*time;
        float bright=.5+.5*sin(f+sin(1.7*f));
        vec3 warm=vec3(1.,.17+.38*bright,.042+.13*bright);
        vec3 cool=vec3(.12+.39*bright,.62+.31*bright,1.);
        float profile=1.-abs(flow.x);
        float intensity=(.26+.74*bright)*flow.z*radiance*profile*profile;
        gl_FragColor=vec4(mix(warm,cool,euv),max(0.,intensity));
      }`,
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geo, material)
  mesh.frustumCulled = false
  mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(east, north, up))
  disk.add(mesh)
  return (dt, phase, near) => {
    time.value += dt
    age.value = phase
    mesh.visible = near && phase > 0 && phase < 9.5
    return (
      Math.exp(-Math.abs(phase - 0.88) * 2.6) * 0.68 +
      T.MathUtils.smoothstep(phase, 0, 0.8) * (1 - T.MathUtils.smoothstep(phase, 2.9, 7.6)) * 0.32
    )
  }
}
