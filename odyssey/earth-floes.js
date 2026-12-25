import * as THREE from 'three'
import { hash } from './surface-terrain.js'

// Fragments collect in quiet coves. A single draw call covers the inlet.
// The tallest exposed slab stays below eye level even when walking.
export function floes(scene, height, shared) {
  const coves = [
    [-16, -34],
    [17, -70],
    [-65, -129],
    [-20, -163],
    [-30, -220],
    [39, -273],
    [67, -314],
    [22, -364],
    [56, -378],
    [-6, -421],
    [9, -453],
    [-37, -461],
    [-16, -486],
    [-40, -493],
  ]
  const ice = new THREE.IcosahedronGeometry(1, 0)
  const material = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `
      uniform float time;
      varying vec3 wp;
      varying float shade;
      void main(){
        wp=(instanceMatrix*vec4(position,1.)).xyz;
        shade=instanceColor.x;
        wp.y+=.037*sin(.7*time+shade*32.);
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `
      uniform float seaLevel,polar,climb;
      uniform vec3 haze,weather;
      varying vec3 wp;
      varying float shade;
      void main(){
        vec3 n=normalize(cross(dFdx(wp),dFdy(wp)));
        float cap=smoothstep(.03,.42,wp.y-seaLevel+.2*n.y);
        float light=.52+.7*max(0.,dot(n,normalize(vec3(.54,.47,-1.))));
        vec3 c=mix(vec3(.042,.37,.44),vec3(.78,.93,1.),cap)*shade*light;
        c*=mix(vec3(1.),vec3(.113,.29,.45),polar)*(1.-.62*weather.x);
        float dist=length(wp-cameraPosition);
        float fog=1.-exp(-dist*(.004*(1.-.76*climb)+.032*weather.x*weather.x));
        c=mix(c,haze,max(fog,smoothstep(315.,510.,dist)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  })
  const count = 26
  const slabs = new THREE.InstancedMesh(ice, material, count * coves.length)
  const obj = new THREE.Object3D()
  const tint = new THREE.Color()
  let used = 0
  for (const [east, z] of coves) {
    for (let i = 0; i < count; i++) {
      const x = east + 16 * (hash(i, z) - 0.5)
      const north = z + 25 * (hash(east, i) - 0.5)
      const r = 0.12 + hash(i + east, z) ** 5 * 1.86
      if (height(x, north) > shared.seaLevel.value - r) continue
      obj.position.set(x, shared.seaLevel.value - 0.018, north)
      obj.scale.set(r, r * (0.19 + 0.32 * hash(i, z + 2)), r * 0.75)
      obj.rotation.set(0.23 * hash(i, z + 3), i * 2.4, 0.42 * (hash(i, east) - 0.5))
      obj.updateMatrix()
      slabs.setMatrixAt(used, obj.matrix)
      slabs.setColorAt(used++, tint.setScalar(0.55 + 0.55 * hash(east, z + i)))
    }
  }
  slabs.count = used
  slabs.name = 'floes'
  scene.add(slabs)
}
