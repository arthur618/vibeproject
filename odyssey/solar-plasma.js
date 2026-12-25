import * as T from 'three'
import { solarGates } from './solar-route.js'

export const solarRadius = 1150

// Use the same spherical coordinates as the pilot. The inverse of the
// globe's rotation places each strand at its local height on the flight map.
function radial(x, z, alt, out = new T.Vector3()) {
  const a = z / solarRadius,
    b = x / solarRadius
  return out
    .set(Math.sin(b) * Math.cos(a), Math.cos(b) * Math.cos(a), Math.sin(a))
    .multiplyScalar(1 + alt / solarRadius)
}

// A periodic tile of convection cells. Store the distance to the intergranular
// lanes once, then let the animated flow fields stir the tile on the GPU.
export function granulation() {
  const n = 256
  const pixels = new Uint8Array(n * n)
  const centers = new Float32Array(16 * 16 * 3)
  let seed = 618
  for (let i = 0; i < centers.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    centers[i] = 0.08 + (0.84 * seed) / 4294967296
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const u = x / 16,
        v = y / 16
      let d1 = 4,
        d2 = 4,
        value = 0
      for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
        for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
          const k = ((i & 15) + 16 * (j & 15)) * 3
          const d = (i + centers[k] - u) ** 2 + (j + centers[k + 1] - v) ** 2
          if (d < d1) {
            d2 = d1
            d1 = d
            value = centers[k + 2]
          } else if (d < d2) d2 = d
        }
      }
      const edge = T.MathUtils.smoothstep(Math.sqrt(d2) - Math.sqrt(d1), 0, 0.25)
      pixels[x + y * n] = 255 * edge * (0.46 + 0.54 * value)
    }
  const cells = new T.DataTexture(pixels, n, n, T.RedFormat)
  cells.minFilter = T.LinearMipmapLinearFilter
  cells.magFilter = T.LinearFilter
  cells.wrapS = cells.wrapT = T.RepeatWrapping
  cells.generateMipmaps = true
  cells.needsUpdate = true
  return cells
}

// Project through the globe instead of unwrapping longitude at the poles.
export const closeSurface = `
  uniform float seconds;
  uniform sampler2D albedo, granulesMap;
  varying vec3 point,normalV,view;
  vec3 surface(vec2 uv){
    float t=seconds*.003;
    vec2 flow=texture2D(albedo,uv*.24+vec2(t,-t)).gr;
    vec2 p=uv+flow*.016;
    float spots=texture2D(albedo,p*.18).g;
    float granules=texture2D(albedo,p*.77+vec2(-t*.26,t*.32)).g;
    float cells=texture2D(albedo,p*3.36+granules*.004+t).g;
    float fine=texture2D(albedo,p*11.1-t).g;
    float foam=texture2D(granulesMap,uv*vec2(23.,12.)+vec2(granules,cells)*.063+flow*.26).r;
    float heat=.45*spots+.32*granules+.20*cells+.13*fine+.28*foam-.174;
    vec3 c=mix(vec3(.25,.009,.012),vec3(1.,.30,.025),smoothstep(.14,.61,heat));
    return mix(c,vec3(1.,.96,.57),smoothstep(.49,.94,heat));
  }
  void main(){
    vec3 d=normalize(point);
    vec3 w=d*d;
    w*=w; w*=w;
    w/=dot(w,vec3(1.));
    vec3 p=d*vec3(1.8,2.5,3.6)+vec3(.37,.53,.68);
    vec3 c=surface(p.xz)*w.y;
    if(w.x>.001) c+=surface(p.zy)*w.x;
    if(w.z>.001) c+=surface(p.xy)*w.z;
    float limb=clamp(dot(normalize(normalV),normalize(view)),0.,1.);
    c=mix(c,vec3(1.,.55,.07),.64*pow(1.-limb,7.));
    gl_FragColor=vec4(c,1.);
  }
`

// Spatially separated, camera-facing streamers. Each has a hot core,
// a cooler envelope and knots of plasma running in either direction.
export function plasmaArches(clock, texture) {
  const positions = [],
    tangents = [],
    fields = [],
    indices = []
  let seed = 405
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function arcade(x, z, rise, span, angle, count, fork = false) {
    const steps = count > 30 ? 84 : 42
    const path = Array.from({ length: steps + 1 }, () => new T.Vector3())
    const direction = new T.Vector3()
    for (let i = 0; i < count; i++) {
      const phase = random() * 6.283
      const branch = fork ? (i % 2 ? 1 : -1) : 0
      const halo = i < 3
      const offset = halo ? 0 : random() - 0.5
      const width = rise * (halo ? 0.26 : i % 5 === 0 ? 0.056 : 0.005 + random() * 0.015)
      const turn = angle + offset * 0.34 + branch * 0.27
      const winding = 2 + random()
      const ct = Math.cos(turn),
        st = Math.sin(turn)
      for (let j = 0; j <= steps; j++) {
        const t = (Math.PI * j) / steps
        const s = Math.sin(t),
          c = Math.cos(t)
        const f = t * winding + phase
        const braid = Math.sin(f + 0.42 * Math.sin(5 * t + phase))
        const height =
          rise *
            s *
            (1 +
              0.31 * offset +
              0.066 * braid +
              branch * 0.14 * c +
              (fork ? 0.13 * Math.cos(3 * t) : 0.05 * Math.sin(4 * t))) -
          2
        const side =
          span *
          (c * (0.89 + 0.34 * offset) +
            s *
              (0.11 * Math.sin(t * 2 + 0.8) +
                0.086 * braid +
                0.16 * branch +
                0.03 * Math.sin(8 * t + phase)))
        const along = span * (0.16 * Math.cos(f) + offset * 0.42 + branch * 0.23 + 0.09 * s)
        radial(x + side * ct - along * st, z + side * st + along * ct, height, path[j])
      }
      const radius = (width / solarRadius) * (halo ? -1 : 1)
      for (let j = 0; j <= steps; j++) {
        const k = positions.length / 3
        direction.subVectors(path[Math.min(steps, j + 1)], path[Math.max(0, j - 1)]).normalize()
        const { x, y, z } = path[j]
        for (let sign = -1; sign <= 1; sign += 2) {
          positions.push(x, y, z)
          tangents.push(direction.x, direction.y, direction.z)
          fields.push(j / steps, sign, phase, radius)
        }
        if (j) indices.push(k - 2, k - 1, k, k - 1, k + 1, k)
      }
    }
  }
  for (const [i, gate] of solarGates.entries()) {
    arcade(
      gate.x,
      gate.z,
      gate.alt + (i ? 98 : 75),
      i ? 115 : 88,
      i ? -0.27 : 0.09,
      i ? 58 : 46,
      !!i,
    )
  }
  arcade(325, -410, 132, 98, -0.36, 22)
  arcade(-315, -145, 80, 62, 0.76, 18)
  arcade(70, 235, 97, 59, 0.36, 22)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('along', new T.Float32BufferAttribute(tangents, 3))
  geometry.setAttribute('field', new T.Float32BufferAttribute(fields, 4))
  geometry.setIndex(indices)
  const material = new T.ShaderMaterial({
    uniforms: {
      seconds: clock,
      plasma: { value: texture },
      fade: { value: 1 },
      eruption: { value: 0 },
    },
    vertexShader: `
      attribute vec3 along;
      attribute vec4 field;
      uniform float seconds,eruption;
      varying vec4 info;
      varying float energy, haze;
      void main(){
        info=field;
        float time=seconds*.83;
        float wave=sin(field.x*3.14159);
        float pulse=pow(.5+.5*sin(time+position.z*12.+field.z*.24),8.);
        float distanceToEye=length((modelViewMatrix*vec4(position,1.)).xyz);
        haze=1.-.55*smoothstep(210.,520.,distanceToEye);
        energy=max(pulse*.76,eruption*(1.-smoothstep(140.,310.,distanceToEye)));
        float shift=.004*sin(field.x*16.+time*2.+field.z)+.002*sin(field.x*37.-time*3.+field.z);
        vec3 p=position*(1.+wave*(shift+.022*energy));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        vec3 side=cross(normalize(eye.xyz),normalMatrix*along);
        float width=abs(field.w)*length(modelMatrix[0].xyz);
        eye.xyz+=side*inversesqrt(max(dot(side,side),1.e-12))*field.y*width*(1.+energy*.56);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      uniform sampler2D plasma;
      uniform float seconds,fade;
      varying vec4 info;
      varying float energy, haze;
      void main(){
        float phase=info.z;
        float flow=info.x+phase-seconds*(.12+.037*cos(phase*5.))*sign(sin(phase));
        float cloud=texture2D(plasma,vec2(flow*.4,info.y*.047+phase)).g;
        float surge=.5+.5*sin(flow*26.+cloud*1.8+sin(flow*11.));
        float edge=max(0.,1.-abs(info.y));
        float halo=step(info.w,0.);
        float a=edge*edge*(.24+.65*surge+energy*.51)*(.25+.93*cloud);
        vec3 light=mix(vec3(1.,.14,.018),vec3(1.,.58,.16),surge*surge+energy*.42);
        light=mix(light,vec3(1.,.16,.016),halo);
        gl_FragColor=vec4(light,a*mix(.84,.29,halo)*fade*haze);
      }`,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  material.forceSinglePass = true
  const mesh = new T.Mesh(geometry, material)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  // Plasma rain streams in both directions across the mouth of each arch.
  // Orient short trails along projected velocities so a side view or a look
  // back through the loop still shows the current turning over the crest.
  const points = [],
    orbit = [],
    corners = [],
    quads = []
  for (const [index, gate] of solarGates.entries()) {
    const up = radial(gate.x, gate.z, 0)
    for (let i = 0; i < 560; i++) {
      const k = points.length / 3
      const direction = i % 2 ? 1 : -1
      const speed = direction * (0.13 + random() * 0.26)
      const center = random()
      const spread = (random() - 0.5) * 215
      const extent = (index ? 90 : 75) * (0.34 + random() * 0.74)
      for (const x of [-1, 1])
        for (const y of [-1, 1]) {
          points.push(up.x, up.y, up.z)
          orbit.push(speed, center, spread, extent)
          corners.push(x, y)
        }
      quads.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
    }
  }
  const rain = new T.BufferGeometry()
  rain.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  rain.setAttribute('orbit', new T.Float32BufferAttribute(orbit, 4))
  rain.setAttribute('corner', new T.Float32BufferAttribute(corners, 2))
  rain.setIndex(quads)
  const drops = new T.ShaderMaterial({
    uniforms: material.uniforms,
    vertexShader: `
      attribute vec4 orbit;
      attribute vec2 corner;
      varying vec2 uv1;
      varying float alpha;
      uniform float seconds,eruption,fade;
      void main(){
        float a=fract(orbit.y+seconds*orbit.x)*3.14159;
        float s=sin(a), c=cos(a);
        vec3 east=normalize(vec3(position.y,-position.x,0.));
        mat3 basis=mat3(east,position,cross(east,position));
        float radius=length(modelMatrix[0].xyz);
        float h=39.+orbit.w*1.08;
        vec3 p=vec3(c*orbit.w,s*h,orbit.z*s);
        vec4 eye=modelViewMatrix*vec4(position+basis*p/radius,1.);
        vec3 speed=normalMatrix*basis*vec3(-s*orbit.w,c*h,c*orbit.z);
        vec2 d=speed.xy*inversesqrt(max(.000001,dot(speed.xy,speed.xy)));
        float dist=length(eye.xyz);
        float heat=(1.-smoothstep(95.,180.,dist))*(.13+eruption*.87);
        float size=.16+.29*fract(orbit.z);
        eye.xy+=size*(corner.x*d*(3.+heat*13.)+corner.y*vec2(-d.y,d.x));
        uv1=corner;
        alpha=s*fade*heat*(1.-.5*abs(orbit.z)/108.)*smoothstep(2.,14.,dist);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec2 uv1;
      varying float alpha;
      void main(){
        float glow=max(0.,1.-dot(uv1,uv1));
        gl_FragColor=vec4(1.,.41+.44*glow,.23,glow*glow*alpha);
      }`,
    side: T.DoubleSide,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  drops.forceSinglePass = true
  const rainMesh = new T.Mesh(rain, drops)
  rainMesh.frustumCulled = false
  rainMesh.renderOrder = 6
  mesh.add(rainMesh)
  return mesh
}
