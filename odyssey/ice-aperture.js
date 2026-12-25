import * as T from 'three'

// A short two-camera handoff. Render the exterior only at the portals.
// The old frozen flight camera is never moved by the dive.
export function aperture() {
  const target = new T.WebGLRenderTarget(1, 1, { colorSpace: T.SRGBColorSpace })
  const size = new T.Vector2(),
    outside = new T.PerspectiveCamera()
  const uniforms = {
    photo: { value: target.texture },
    t: { value: 0 },
    aspect: { value: 1 },
    time: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `
      uniform sampler2D photo;
      uniform float t,aspect,time;
      varying vec2 coord;
      void main(){
        vec2 xy=coord-.5;
        vec2 p=xy*vec2(aspect,1.);
        float a=atan(p.y,p.x);
        float wobble=.064*sin(5.*a+time)+.04*sin(9.*a-time)+.025*sin(21.*a);
        float d=length(p)*(1.+wobble)-mix(-.13,.62*length(vec2(aspect,1.))+.16,t);
        float rim=exp(-abs(d)*19.)*smoothstep(0.,.22,t)*(1.-smoothstep(.78,1.,t));
        vec3 col=texture2D(photo,coord-xy*.12*rim).rgb;
        col+=vec3(.24,.81,1.)*rim;
        gl_FragColor=vec4(col,smoothstep(-.12,.12,d));
        #include <colorspace_fragment>
      }`,
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const eye = new T.OrthographicCamera()
  return {
    draw(renderer, scene, camera, external, t, surface, time) {
      renderer.render(scene, camera)
      if (t >= 1) return
      renderer.getDrawingBufferSize(size)
      target.setSize(size.x, size.y)
      outside.copy(external.camera, false)
      outside.aspect = camera.aspect
      outside.rotateX((surface ? -1.12 : 0.65) * t)
      outside.zoom *= 1 + t * 0.45
      outside.updateProjectionMatrix()
      const prev = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      renderer.clear()
      renderer.render(external.scene, outside)
      renderer.setRenderTarget(prev)
      uniforms.aspect.value = camera.aspect
      uniforms.t.value = t * t * (3 - 2 * t)
      uniforms.time.value = time
      renderer.render(quad, eye)
    },
    dispose() {
      target.dispose()
      quad.geometry.dispose()
      material.dispose()
    },
  }
}
