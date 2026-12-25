import * as THREE from 'three'

// Keep the shoreline fixed in world space. The triangle pair follows the
// viewer so the horizon never falls off the edge during long flights.
export function addSea(scene, shared, highland) {
  const mat = new THREE.ShaderMaterial({
    uniforms: shared,
    vertexShader: `
    varying vec3 wp;
    uniform float seaLevel;
    void main(){
      wp=vec3(position.x+cameraPosition.x,seaLevel,position.y+cameraPosition.z);
      gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
    }`,
    side: THREE.DoubleSide,
    fragmentShader: `
    varying vec3 wp;
    uniform float volcanic,earth,time,scanRadius,climb,air,seaLevel;
    uniform vec3 sun,haze,scanOrigin,weather,low,high;
    uniform sampler2D grit;
    ${highland}
    void main(){
      vec2 p=wp.xz;
      vec3 v=cameraPosition-wp;
      float dist=length(v);
      v/=dist;
      // Keep water opaque for the cloud pass. Past the last terrain tile
      // the same ray is already shaded by the landscape or the sky.
      if(dist>565. && v.y>=.08) discard;
      vec3 a=texture2D(grit,p*vec2(.003,.009)+time*vec2(.004,-.002)).rgb;
      vec3 b=texture2D(grit,p*vec2(.009,.024)+time*vec2(-.006,.005)).rgb;
      vec3 wave=texture2D(grit,p*.001+time*.0008).rgb;
      vec3 N=normalize(vec3((a.x+b.y+wave.z-1.5)*.13,1.,(a.y+b.z+wave.x-1.5)*.29));
      vec3 R=reflect(-v,N);
      float f=pow(1.-abs(dot(N,v)),5.);
      vec3 deep=mix(vec3(.017,.029,.049),vec3(.025,.18,.23),earth);
      vec3 glow=mix(vec3(.89,.49,.12),vec3(.81,.94,1.),earth);
      float glare=max(0.,dot(sun,R));
      vec3 c=mix(deep,haze*(.24+.5*wave.r),.57*f);
      c+=glow*(1.-.96*weather.x)*(.48*pow(glare,21.)+2.9*pow(glare,180.));
      c+=.1*f*b.x*glow;
      vec2 drop=fract(p*2.3)-.5;
      float phase=fract(time*2.1+texture2D(grit,floor(p*2.3)*.001953).r);
      float ring=abs(length(drop)-phase*.45);
      c+=.36*weather.x*(1.-volcanic)*glow*(1.-smoothstep(.01,.033,ring))*(1.-phase)*(1.-smoothstep(5.,20.,dist));
      if(volcanic>.5){
        float crack=abs(wave.x+.29*a.r+.06*b.r-.64);
        c=vec3(.019,.006,.009)+vec3(1.65,.095,.003)*exp(-crack*28.);
        c+=vec3(3.,1.1,.15)*exp(-crack*92.);
      }
      float scan=abs(length(p-scanOrigin.xz)-scanRadius);
      c+=vec3(.15,.82,1.)*exp(-scan*1.2)*(1.-smoothstep(56.,117.,scanRadius));
      c=mix(c,haze,1.-exp(-dist*(.0039*(1.-.76*climb)+.03*weather.x*weather.x)));
      if(dist>315.) c=mix(c,beyond(-v),smoothstep(315.,565.,dist));
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  })
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), mat)
  plane.frustumCulled = false
  scene.add(plane)
}
