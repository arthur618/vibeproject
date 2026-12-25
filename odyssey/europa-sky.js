import * as T from 'three'

// The globe shares the orbital Jupiter texture, but the illumination vector
// is fixed in local sky coordinates even when the pilot turns around.
export function europaSky(root) {
  const globe = root.children[0]
  const original = globe.material
  root.rotation.set(0.18, 0, -0.18, 'ZXY')
  globe.scale.y = 0.94
  for (const child of root.children.slice(1)) child.visible = false
  const clock = { value: 0 }
  const shader = new T.ShaderMaterial({
    uniforms: { albedo: original.uniforms.albedo, ready: original.uniforms.ready, clock },
    vertexShader: `
      varying vec2 v;
      varying vec3 n, eye;
      void main(){
        v=uv;
        n=mat3(modelMatrix)*normal;
        vec4 p=modelMatrix*vec4(position,1.);
        eye=cameraPosition-p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader: `
      varying vec2 v;
      varying vec3 n,eye;
      uniform sampler2D albedo;
      uniform bool ready;
      uniform float clock;
      void main(){
        vec3 N=normalize(n);
        float day=dot(N,normalize(vec3(-.71,.38,.64)));
        float limb=1.-max(0.,dot(normalize(eye),N));
        float stripe=sin(v.y*83.);
        float u=fract(v.x+clock*.003+.0025*stripe*sin(clock*.21));
        vec3 map=ready?texture2D(albedo,vec2(u,v.y)).rgb:vec3(.85,.68,.52)*(.84+.15*stripe);
        map=pow(map,vec3(1.12,1.16,1.23));
        vec3 color=map*(.065+1.13*sqrt(max(day,0.)))+vec3(.014,.025,.06);
        color+=vec3(.4,.62,.9)*pow(limb,5.)*(.27+smoothstep(-.4,.55,day));
        float arc=abs(v.y-.166-.009*sin(u*37.7+clock*.6)-.004*sin(u*113.));
        color+=vec3(.04,.83,1.)*exp(-arc*125.)*(.48+.26*sin(u*251.+clock*1.8))*(1.-smoothstep(-.32,.36,day));
        gl_FragColor=vec4(color,1.);
      }`,
  })
  globe.material = shader
  function update(dt, parent, camera, aspect) {
    clock.value += dt
    const wide = T.MathUtils.smoothstep(aspect, 0.48, 1.25)
    parent.position
      .set(0.065 + 0.2 * wide, 0.292, -1)
      .multiplyScalar(355)
      .add(camera.position)
    parent.scale.setScalar(47 + 28 * wide)
  }
  update.dispose = () => shader.dispose()
  return update
}
