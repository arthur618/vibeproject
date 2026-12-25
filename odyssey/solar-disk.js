import * as T from 'three'
import { granulation } from './solar-plasma.js'

function radial(lon, lat) {
  return new T.Vector3(Math.sin(lon) * Math.cos(lat), Math.sin(lat), Math.cos(lon) * Math.cos(lat))
}

// Keep the magnetic poles of each arcade on the rotating photosphere.
// Both the hot plage and the loops are anchored by these same two points.
function arcade(center, angle, height, span, count) {
  const east = new T.Vector3(center.z, 0, -center.x).normalize()
  const north = new T.Vector3().crossVectors(center, east)
  const axis = north.multiplyScalar(Math.cos(angle)).addScaledVector(east, Math.sin(angle))
  const feet = [-1, 1].map((sign) =>
    center
      .clone()
      .addScaledVector(axis, sign * span)
      .normalize(),
  )
  return { center, axis, height, span, count, feet }
}

const globeFrag = `
  uniform float seconds,flare,euv,ready;
  uniform sampler2D albedo, cells;
  uniform vec3 spot, source, poles[12];
  varying vec3 point,normalV,view;

  // Remove the one-turn longitude jump from mip gradients when crossing
  // the far meridian. Keep the real gradients of the turbulent flow.
  vec2 seam;
  vec4 surfaceMap(sampler2D tex,vec2 q,float turns){
    vec2 dx=dFdx(q),dy=dFdy(q);
    dx.x-=seam.x*turns;
    dy.x-=seam.y*turns;
    return textureGrad(tex,q,dx,dy);
  }

  // Umbra, a frayed rim and penumbral filaments aligned with the local
  // magnetic field. Each spot has a different shape and rotation.
  float shadow(vec2 p,float grain,float t){
    float r=length(p);
    if(r>1.6) return 0.;
    float a=atan(p.y,p.x);
    float fibers=texture2D(albedo,vec2(a*.31831+.023*sin(r*5.),r*.036-t)).g;
    r+=.18*(grain-.5)+.23*(fibers-.5)+.09*sin(3.*a)+.05*cos(7.*a);
    return (1.-smoothstep(.32,.57,r))*.62+(1.-smoothstep(.63,1.22,r))*(.62-.43*fibers);
  }
  void main(){
    vec3 d=normalize(point);
    float mu=clamp(dot(normalize(normalV),normalize(view)),0.,1.);
    float t=seconds*.0024;
    // Use a polar cap in place of the pinched longitude texture near the poles.
    vec2 uv=vec2(atan(d.z,d.x)*.159155+.5,asin(clamp(d.y,-1.,1.))*.31831+.5);
    seam=round(vec2(dFdx(uv.x),dFdy(uv.x)));
    vec2 drift=vec2(t,-t*.58);
    vec2 eddies=vec2(surfaceMap(albedo,uv*2.+drift,2.).g,surfaceMap(albedo,uv*2.-drift+.37,2.).g)-.45;
    vec2 q=uv+eddies*.004;
    float convection=surfaceMap(albedo,q,1.).g;
    float medium=surfaceMap(albedo,q*vec2(3.,2.)-drift*.21,3.).g;
    float small=surfaceMap(albedo,q*8.+drift,8.).g;
    float granules=surfaceMap(cells,q*vec2(68.,34.)+eddies*.18+small*.023,68.).r;
    float detail=.39*convection+.31*medium+.29*small+.24*(granules-.45);
    if(abs(d.y)>.86){
      float polar=texture2D(albedo,d.xz*.34+drift*.11).g;
      polar=.66*polar+.34*texture2D(albedo,d.xz*2.+polar*.005).g;
      detail=mix(detail,polar,smoothstep(.86,.986,abs(d.y)));
    }

    // Bright plages sit at loop footpoints, with an extended, cooler network
    // of dark strands between them. The flare also heats its surroundings.
    float plage=0.;
    for(int i=0;i<12;i++){
      vec3 v=d-poles[i];
      float r=dot(v,v);
      plage+=.0032/(.0032+r*1.8);
    }
    float threads=exp(-abs(eddies.x+.35*eddies.y)*32.);
    float network=smoothstep(.05,.38,plage);
    vec3 offset=d-source;
    float flash=flare*.006/(dot(offset,offset)+.003);
    // Narrow, cooler channels interrupt the grain between bright cells.
    float channel=surfaceMap(albedo,uv*vec2(1.,.55)+eddies*.014+drift*.21,1.).g;
    float dark=1.-smoothstep(.06,.31,channel+.21*small);
    // The local cell texture is available even while the solar JPEG is
    // in flight. All extra texture lookups stop once the blend completes.
    if(ready<1.){
      float broad=surfaceMap(cells,uv*vec2(4.,2.)+drift,4.).r;
      float grain=surfaceMap(cells,uv*vec2(11.,5.5)+broad*.037,11.).r;
      float fine=surfaceMap(cells,uv*vec2(24.,12.)+grain*.042,24.).r;
      float temporary=.29*broad+.24*grain+.18*fine+.25*granules-.064;
      detail=mix(temporary,detail,ready);
      small=mix(fine,small,ready);
      medium=mix(grain,medium,ready);
      dark*=ready;
    }
    float heat=detail+.06-.235*(1.-sqrt(mu))-.09*dark;
    heat+=network*(.10+.16*medium)+flash*.36-threads*(.065+.09*network);
    float shade=0.;
    if(dot(d,spot)>.93){
      vec3 east=normalize(vec3(spot.z,0.,-spot.x));
      vec2 p=vec2(dot(d,east),dot(d,cross(spot,east)))+eddies*.012;
      shade=shadow(p*vec2(15.,18.),small,t);
      shade=max(shade,shadow((p-vec2(.083,.037))*vec2(24.,21.),medium,t));
      shade=max(shade,shadow((p-vec2(-.062,-.038))*37.,small,t));
    }
    float rim=exp(-mu*31.);
    vec3 fire=mix(vec3(.29,.012,.016),vec3(1.,.29,.025),smoothstep(.13,.49,heat));
    fire=mix(fire,vec3(1.,.86,.32),smoothstep(.42,.72,heat));
    fire=mix(fire,vec3(1.,1.,.89),smoothstep(.68,.98,heat));
    fire=mix(fire,vec3(.133,.015,.013),clamp(shade,0.,1.));
    fire+=vec3(.61,.34,.056)*rim;

    float emission=heat-.13+.24*network+.18*threads;
    vec3 uvLight=mix(vec3(.015,.026,.085),vec3(.038,.43,.63),smoothstep(.16,.71,emission));
    uvLight=mix(uvLight,vec3(.48,1.,1.),smoothstep(.65,1.02,emission));
    uvLight*=max(.02,1.-shade);
    uvLight+=vec3(.30,.77,1.)*rim+vec3(.59,.86,1.)*flash;
    gl_FragColor=vec4(mix(fire,uvLight,euv),1.);
  }
`

function prominences(arcs, uniforms, random, gate) {
  const positions = [],
    directions = [],
    field = [],
    indices = []
  const p = new T.Vector3(),
    tangent = new T.Vector3()
  for (const { center, axis, height, span, count } of arcs) {
    const steps = count > 20 ? 56 : 22
    const path = Array.from({ length: steps + 1 }, () => new T.Vector3())
    const across = new T.Vector3().crossVectors(center, axis)
    // Keep the main gate clear for the spacecraft. In the other arcades,
    // field lines on one flank fan outward and fade into wisps aloft.
    const sweep = center === gate ? 0 : Math.sin(center.x * 41 + 1.5) * 0.44
    const open = sweep && count > 20 ? Math.floor(count * 0.32) : 0
    for (let i = 0; i < count; i++) {
      const phase = random() * Math.PI * 2
      const plume = i < open
      const mist = i % 6 === 0
      const lateral = random() - 0.5
      const twist = random() - 0.5
      const width = height * (mist ? -0.33 : i % 4 ? 0.012 + 0.028 * random() : 0.076)
      for (let j = 0; j <= steps; j++) {
        const u = j / steps
        const a = u * Math.PI
        const s = Math.sin(a),
          c = Math.cos(a)
        const winding = 4 * a + phase + 0.44 * Math.sin(a * 9 + phase)
        const bend = 0.045 * Math.cos(winding) + 0.013 * Math.sin(15 * a + phase)
        const rise = plume
          ? u * height * (1.4 + lateral * 0.61 + 0.56 * bend)
          : s * height * (1 + 0.29 * lateral + bend + 0.09 * Math.sin(3 * a) + 0.35 * sweep * c)
        const side = plume
          ? span * (Math.sign(sweep) * (1 - u * u * (1.19 + twist * 1.34)) + bend + lateral * 0.31)
          : span * (c * (1 + lateral * 0.35) + s * (bend + 0.32 * twist + sweep))
        const depth = span * (0.44 * twist + 0.17 * Math.sin(winding) + 0.25 * s * lateral)
        p.copy(center).addScaledVector(axis, side).addScaledVector(across, depth)
        path[j].copy(p).setLength(0.997 + rise)
      }
      // A wide ribbon folds over itself at tight bends. Form the haze
      // from overlapping, camera-facing puffs instead. Store their corner
      // in the tangent slot so both layers share a single draw call.
      const step = mist && steps > 22 ? 3 : 1
      // On thicker strands keep the hot centreline as an explicit vertex,
      // even when projected edges cross in a head-on view.
      const row = width > height * 0.035 ? [-1, 0, 1] : [-1, 1]
      for (let j = 0; j <= steps; j += step) {
        const k = positions.length / 3
        const { x, y, z } = path[j]
        const angle = plume ? -phase : phase
        if (mist) {
          for (const u of [-1, 1])
            for (const v of [-1, 1]) {
              positions.push(x, y, z)
              directions.push(u, v, 0)
              field.push(j / steps, 0, angle, width)
            }
          indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2)
        } else {
          tangent.subVectors(path[Math.min(steps, j + 2)], path[Math.max(0, j - 2)]).normalize()
          for (let col = 0; col < row.length; col++) {
            positions.push(x, y, z)
            directions.push(tangent.x, tangent.y, tangent.z)
            field.push(j / steps, row[col], angle, width)
            if (j && col) {
              const b = k + col,
                a = b - row.length
              indices.push(a - 1, a, b - 1, a, b, b - 1)
            }
          }
        }
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('along', new T.Float32BufferAttribute(directions, 3))
  geometry.setAttribute('field', new T.Float32BufferAttribute(field, 4))
  geometry.setIndex(indices)
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      attribute vec3 along;
      attribute vec4 field;
      uniform float seconds,flare;
      uniform vec3 source;
      varying vec4 info;
      varying float energy;
      varying vec2 puff;
      void main(){
        info=field;
        float t=seconds*.94;
        float h=length(position)-.997;
        float wave=.052*sin(13.*field.x+t*1.37+field.z)+.025*sin(field.x*25.-t*2.);
        float burst=flare*(1.-smoothstep(.09,.32,distance(position,source)));
        energy=pow(.5+.5*sin(t+position.y*8.+field.z*.19),5.)+.93*burst;
        vec3 p=position*(1.+h*(wave+.13*energy));
        vec4 eye=modelViewMatrix*vec4(p,1.);
        float width=abs(field.w)*length(modelMatrix[0].xyz)*(1.+energy*.37);
        puff=vec2(0.);
        if(field.w<0.){
          puff=along.xy;
          eye.xy+=puff*width;
        }else{
          vec3 side=cross(normalize(eye.xyz),normalize(normalMatrix*along));
          eye.xyz+=side*inversesqrt(max(.18,dot(side,side)))*field.y*width;
        }
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      uniform sampler2D albedo;
      uniform float seconds,euv,ready;
      varying vec4 info;
      varying float energy;
      varying vec2 puff;
      void main(){
        float phase=abs(info.z);
        float flow=info.x+phase-seconds*(.11+.07*cos(phase*5.))*sign(sin(phase));
        float gas=texture2D(albedo,vec2(flow*.16,info.y*.051+phase)+puff*.029).g;
        gas=mix(.46,gas,ready);
        float surge=.5+.5*sin(19.*flow+gas*1.76+sin(flow*8.));
        float edge=max(0.,1.-abs(info.y)-dot(puff,puff));
        float mist=step(info.w,0.);
        float heat=surge*.53+.34*gas+energy*.35;
        vec3 flame=mix(vec3(1.,.11,.013),vec3(1.,.73,.24),heat*heat);
        vec3 cyan=mix(vec3(.03,.37,1.),vec3(.88,1.,1.),heat*heat);
        flame=mix(flame,vec3(1.,.115,.014),mist);
        cyan=mix(cyan,vec3(.016,.34,.86),mist);
        float density=edge*edge*(.23+.82*surge+.48*energy)*(.24+gas);
        if(info.z<0.) density*=.83*(1.-smoothstep(.24,1.,info.x));
        gl_FragColor=vec4(mix(flame,cyan,euv),density*mix(.73,.082,mist));
      }`,
    side: T.DoubleSide,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  mat.forceSinglePass = true
  const mesh = new T.Mesh(geometry, mat)
  mesh.frustumCulled = false
  return mesh
}

// Place the corona on the tangent cone of the apparent disk. This preserves
// the curved limb when the observer looks obliquely past a nearby Sun.
function streamers(uniforms) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(5.7, 5.7),
    new T.ShaderMaterial({
      uniforms,
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      vertexShader: `
        varying vec2 plane;
        void main(){
          vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
          float r=length(modelMatrix[0].xyz);
          plane=position.xy;
          vec3 normal=-normalize(center.xyz);
          vec3 right=normalize(cross(abs(normal.y)<.999?vec3(0.,1.,0.):vec3(1.,0.,0.),normal));
          vec3 up=cross(normal,right);
          center.xyz+=(right*plane.x+up*plane.y)*r*inversesqrt(max(.02,1.-r*r/dot(center.xyz,center.xyz)));
          gl_Position=projectionMatrix*center;
        }`,
      fragmentShader: `
        varying vec2 plane;
        uniform sampler2D albedo;
        uniform float seconds,euv,fade;
        void main(){
          float r=length(plane);
          float d=max(r-1.,0.);
          float a=atan(plane.y,plane.x)*.159155;
          vec2 p=vec2(a+.002*sin(31.*a+d*2.)*d,d*.056-seconds*.005);
          float rays=texture2D(albedo,p*vec2(1.,.54)).g;
          float filaments=texture2D(albedo,p*vec2(3.,1.5)+.12).g;
          float fan=.5+.5*sin(18.85*a+1.8*cos(31.416*a+.5*d));
          float broad=(.17+.36*fan)*exp(-d*(4.9-1.7*rays));
          float fine=exp(-d*(9.-3.*fan))*(.32+rays)*(.07+filaments*.62);
          float fringe=exp(-d*72.)*(.46+filaments*.87);
          float v=fringe+fine+broad+.082*exp(-d*1.7);
          vec3 warm=vec3(1.,.16+.31*exp(-d*17.),.041);
          vec3 cool=vec3(.022,.49+.34*exp(-d*17.),1.);
          gl_FragColor=vec4(mix(warm,cool,euv),v*fade*(1.-smoothstep(2.,2.82,r)));
        }`,
    }),
  )
  mesh.frustumCulled = false
  return mesh
}

export function orbitalSun(vertexShader, seconds, starMap) {
  const root = new T.Group()
  const regions = [radial(1.85, 0.18), radial(0.093, 0.135), radial(1.04, 0.19)]
  const arcs = [
    arcade(regions[0], 0, 0.22, 0.165, 51),
    arcade(regions[2], -0.46, 0.134, 0.086, 34),
    arcade(radial(0.92, -0.41), 0.12, 0.245, 0.184, 50),
    arcade(radial(0.78, -0.47), -0.58, 0.124, 0.114, 28),
    arcade(radial(-0.635, -0.192), 0.68, 0.165, 0.142, 31),
    arcade(radial(-1.29, 0.435), 0.36, 0.142, 0.121, 30),
  ]
  let seed = 730
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  // Distribute smaller loops over both hemispheres, including the far side.
  for (let i = 0; i < 42; i++) {
    const lon = i * 2.4
    const lat = Math.asin((i + 0.5) / 21 - 1)
    const height = 0.022 + 0.124 * random() ** 3
    const center = radial(lon, lat)
    if (regions.some((v) => v.dot(center) > 0.955)) continue
    arcs.push(arcade(center, random() * Math.PI, height, height * 0.74, height > 0.1 ? 16 : 8))
  }
  const uniforms = {
    seconds,
    albedo: { value: starMap },
    cells: { value: granulation() },
    ready: { value: starMap.image ? 1 : 0 },
    spot: { value: regions[1] },
    source: { value: regions[2] },
    poles: { value: arcs.slice(0, 6).flatMap(({ feet }) => feet) },
    flare: { value: 0 },
    fade: { value: 1 },
    euv: { value: 0 },
  }
  const disk = new T.Mesh(
    new T.SphereGeometry(1, 160, 104),
    new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader: globeFrag }),
  )
  const loops = prominences(arcs, uniforms, random, regions[0])
  const corona = streamers(uniforms)
  disk.add(loops)
  root.add(disk, corona)
  root.userData.regions = regions
  root.userData.euv = uniforms.euv
  root.userData.flare = 0
  root.userData.advance = (dt, distance) => {
    seconds.value += dt
    if (uniforms.ready.value < 1 && starMap.image)
      uniforms.ready.value = Math.min(1, uniforms.ready.value + dt * 2.5)
    uniforms.flare.value = root.userData.flare
    uniforms.fade.value = T.MathUtils.smoothstep(distance, 1.018, 1.135)
    corona.visible = uniforms.fade.value > 0
    loops.visible = distance < 22
  }
  return root
}
