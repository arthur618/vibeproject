import * as T from 'three'
import { orbitalSun } from './solar-disk.js'
import { solarAltitude } from './solar-route.js'
import { plasmaArches, closeSurface, solarRadius, granulation } from './solar-plasma.js'

const globeVert = `
  varying vec3 point,normalV,view;
  void main(){
    point=position;
    normalV=normalMatrix*normal;
    vec4 p=modelViewMatrix*vec4(position,1.);
    view=-p.xyz;
    gl_Position=projectionMatrix*p;
  }
`
const starMap = new T.TextureLoader().load('./assets/planets/sun.jpg')
starMap.wrapS = starMap.wrapT = T.RepeatWrapping
const clock = { value: 0 }

export function createSun() {
  return orbitalSun(globeVert, clock, starMap)
}

// This is a false-colour volume visualisation. At the photosphere we
// transition from looking out across the limb to travelling inside plasma.
export function createSolarFlight() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(57, 1, 0.1, 6000)
  const globe = new T.Mesh(
      new T.SphereGeometry(1, 128, 88),
      new T.ShaderMaterial({
        uniforms: { albedo: { value: starMap }, seconds: clock, granulesMap: { value: granulation() } },
        vertexShader: globeVert,
        fragmentShader: closeSurface,
      }),
    ),
    arcs = plasmaArches(clock, starMap)
  globe.add(arcs)
  scene.add(globe)
  globe.scale.setScalar(solarRadius)
  globe.position.y = -solarRadius
  const u = {
    seconds: clock,
    plasma: { value: starMap },
    depth: { value: 0 },
    axes: { value: new T.Matrix3() },
    offset: { value: new T.Vector3() },
    ratio: { value: 1 },
    extent: { value: 0.543 },
    pulse: { value: 0 },
  }
  const volume = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: u,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      vertexShader: `varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
    varying vec2 uv0;
    uniform float seconds,depth,ratio,pulse,extent;
    uniform sampler2D plasma;
    uniform mat3 axes; uniform vec3 offset;
    void main(){
      vec3 ray=axes*normalize(vec3((uv0*2.-1.)*vec2(ratio,1.)*extent,-1.));
      vec2 p=ray.xy*.34+ray.z*vec2(.23,.15);
      float t=seconds*.014;
      vec2 wander=offset.xz*.00045+vec2(-t,t*.24);
      float gas=texture2D(plasma,p*.5+wander).g;
      float flare=pow(max(0.,dot(ray,normalize(vec3(.31,.11,-1.)))),30.);
      float horizon=exp(-abs(ray.y+.16)*4.);
      float glow=horizon*(.34+gas*.65)+flare*.77;
      vec3 upper=vec3(.114,.007,.025)+vec3(.96,.33,.064)*glow;
      float chrom=smoothstep(.08,.225,depth);
      upper+=chrom*vec3(.44,.036,.055)*(.6+gas);
      float veil=.32*smoothstep(.02,.22,depth);
      veil+=.52*smoothstep(-.46,.02,ray.y)*(1.-smoothstep(.19,.255,depth));
      if(depth<.23){
        gl_FragColor=vec4(upper,veil);
        return;
      }
      vec3 light=vec3(0.);
      float cool=smoothstep(.54,.705,depth);
      float core=smoothstep(.79,.995,depth);
      vec3 o=offset*.0012;
      for(int i=0;i<10;i++){
        float f=float(i)/9.;
        vec3 pt=ray*(.12+f*f*1.1)+o;
        vec2 a=pt.xy+pt.z*vec2(.42,.63);
        float n=texture2D(plasma,a*.23+vec2(t*.5,-t)).g;
        vec2 b=pt.yz-pt.x*.38;
        vec2 flow=vec2(sin(17.*b.x+2.*n),cos(a.y*13.+t*3.))*.028;
        float v=texture2D(plasma,b*.38+flow+n*.023+vec2(t,-t*.6)).g;
        float arc=exp(-abs(v+.49*n-.61)*24.);
        vec3 hot=mix(vec3(.74,.046,.005),vec3(1.,.64,.125),n);
        vec3 radiation=mix(vec3(.24,.013,.23),vec3(.92,.43,.72),v);
        vec3 tint=mix(mix(hot,radiation,cool),vec3(1.,.7,.31),core);
        light+=tint*(arc*.31+(v*v)*.28+core*.038)*(1.1-f*.57);
      }
      vec3 center=normalize(vec3(.15,.11,-1.));
      float d=distance(center,ray);
      // Moving ridges of light distinguish the inner layers from the
      // outward-facing surface. Distort directions in world space to keep
      // the bright focus fixed as the pilot looks around.
      float bearing=atan(ray.y-center.y,ray.x-center.x)/6.2831853;
      float ruffle=texture2D(plasma,vec2(bearing*2.+t*.36,d*.37-t)).g;
      float curl=bearing+(.17+.05*sin(3.*d+seconds*.27))*d+ruffle*.027;
      float jet=texture2D(plasma,vec2(curl*4.,d*.12-t*1.8)).r;
      float filaments=pow(max(0.,jet*.7+ruffle*.45),5.)*(1.-smoothstep(.1,1.23,d));
      float stream=.5+.5*sin(28.*d-seconds*3.+ruffle*4.);
      light*=mix(1.,.41,core);
      light+=mix(vec3(.65,.22,.83),vec3(1.,.49,.09),core)*cool*filaments*(1.18+stream);
      light+=core*vec3(1.,.94,.72)*(.054/(d*d+.009));
      light+=vec3(.72,.47,1.)*cool*(1.-core)*(.029/(d*d+.057));
      light+=vec3(.26,.76,1.)*pulse*exp(-abs(d-.45)*59.);
      vec3 c=1.-exp(-light*1.42);
      float blend=smoothstep(.23,.312,depth);
      gl_FragColor=vec4(mix(upper,c,blend),mix(veil,1.,blend));
    }`,
    }),
  )
  volume.renderOrder = 4
  volume.frustumCulled = false
  scene.add(volume)
  const geom = new T.BufferGeometry()
  const starts = new Float32Array(3200 * 3)
  for (let i = 0; i < starts.length; i++) starts[i] = (Math.random() - 0.5) * 132
  geom.setAttribute('position', new T.BufferAttribute(starts, 3))
  const sparks = new T.Points(
    geom,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      vertexShader: `
      uniform float seconds,depth;
      varying float a;
      void main(){
        vec3 axis=position+seconds*vec3(.9,1.2+fract(position.z)*7.,-1.);
        vec3 p=mod(axis-cameraPosition+66.,132.)-66.;
        gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*p,1.);
        gl_PointSize=min(10.,(50.+40.*fract(position.x))/max(2.,length(p)));
        a=(1.-smoothstep(25.,65.,length(p)))*(.56+.4*sin(position.y+seconds*2.));
      }`,
      fragmentShader: `
      varying float a;uniform float depth;
      void main(){gl_FragColor=vec4(mix(vec3(1.,.58,.14),vec3(.74,.9,1.),smoothstep(.5,.72,depth)),
         a*(1.-smoothstep(.06,.5,distance(gl_PointCoord,vec2(.5)))));}
    `,
    }),
  )
  sparks.renderOrder = 6
  sparks.frustumCulled = false
  scene.add(sparks)
  function update(dt, { depth, x, z, yaw, pitch, aspect, scan, view, eruption = 0 }) {
    clock.value += dt
    const alt = solarAltitude(depth)
    // Follow a curved path, without ever driving off the surface patch.
    const a = z / solarRadius,
      b = x / solarRadius
    camera.position.set(x, alt, z)
    globe.position.set(x, -solarRadius, z)
    globe.rotation.set(-a, 0, b)
    globe.visible = depth < 0.312
    arcs.material.uniforms.eruption.value = eruption
    arcs.material.uniforms.fade.value = 1 - T.MathUtils.smoothstep(depth, 0.22, 0.31)
    camera.rotation.set(pitch - 0.16 * (1 - T.MathUtils.smoothstep(depth, 0.17, 0.34)), -yaw, 0, 'YXZ')
    if (camera.aspect !== aspect) {
      camera.aspect = aspect
      camera.updateProjectionMatrix()
    }
    view?.(camera)
    camera.updateMatrixWorld()
    u.axes.value.setFromMatrix4(camera.matrixWorld)
    u.offset.value.set(x, -depth * 2200, z)
    u.depth.value = depth
    u.ratio.value = aspect
    u.extent.value = Math.tan((camera.fov * Math.PI) / 360) / camera.zoom
    u.pulse.value = scan ? 1 : 0
  }
  function dispose() {
    globe.material.uniforms.granulesMap.value.dispose()
    scene.traverse((obj) => {
      if (!obj.isMesh && !obj.isPoints) return
      obj.geometry.dispose()
      obj.material.dispose()
    })
    scene.clear()
  }
  return { scene, camera, update, dispose }
}
