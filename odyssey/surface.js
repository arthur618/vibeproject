import { seismometer, echoLight } from './titania-echo.js'
import { addMessina, titaniaIce, bridgeClearance } from './titania-terrain.js'
import { titaniaSky, titaniaBackdrop } from './titania-sky.js'
import { tritonSky, tritonBackdrop } from './triton-sky.js'
import { tritonPlumes } from './triton-plumes.js'
import { mercuryIce } from './mercury-ice.js'
import { mercurySky, polarSun } from './mercury-sky.js'
import { europaIce } from './europa-geology.js'
import { europaSky } from './europa-sky.js'
import { mercuryRock } from './mercury-geology.js'
import { lunarRock } from './lunar-geology.js'
import { lunarImpact, lunarSky, earthFromMoon } from './lunar-impact.js'
import { plutoSky, charonSky } from './pluto-sky.js'
import { nitrogenFrost } from './triton-geology.js'
import { plutoIce } from './pluto-geology.js'
import { venusSky, venusAtmosphere } from './venus-clouds.js'
import { venusRock } from './venus-geology.js'
import { radarImage } from './venus-radar.js'
import { martianWeather } from './mars-dust.js'
import { martianRock } from './mars-geology.js'
import { addTitanStorm, methaneSky } from './titan-storm.js'
import { addIceJets } from './ice-jets.js'
import { jetSources, stripeMaterial } from './tiger-stripes.js'
import { addEruptions } from './io-eruption.js'
import { createUnderwater, seabedLight } from './underwater.js'
import { caches, diveControl, salvageSites } from './ice-dive.js'
import { polarGlow } from './polar.js'
import { cloudField, surfaceEntry } from './surface-entry.js'
import { scatter } from './surface-scatter.js'
import { outcrops, approach, earthHeadlands, skirtCliff } from './surface-outcrops.js'
import { addSea, makeWake } from './surface-sea.js'
import { landscape, landform, noise, survey } from './surface-terrain.js'
import { weatherCycle } from './surface-weather.js'
import * as THREE from 'three'

// Regolith, mineral veins, distant haze, upper sky, atmosphere, local gravity (game scale).
const worlds = {
  mercury: [0x594f4d, 0xcdb393, 0x36333b, 0x02030a, 0, 6],
  venus: [0x914324, 0xe6aa54, 0xffb955, 0x6e2c16, 1, 12],
  earth: [0x232f34, 0x8296a4, 0x99bfde, 0x1350a3, 1, 13],
  moon: [0x686970, 0xc7c4bc, 0x353642, 0x03050c, 0, 4],
  mars: [0x7b3426, 0xe39059, 0xffb085, 0x451e2d, 0.79, 7],
  phobos: [0x443c3a, 0xa48a78, 0xad7465, 0x030510, 0.01, 2.6],
  ceres: [0x464145, 0xbcb9b8, 0x9295ad, 0x02030e, 0.01, 3],
  europa: [0x68818b, 0xffedd4, 0xb7ced2, 0x030614, 0.03, 4],
  io: [0x281e24, 0xecad55, 0x8a4545, 0x060718, 0.035, 4.3],
  titan: [0x533122, 0xd09242, 0xffc266, 0x662716, 0.85, 4],
  enceladus: [0x445e72, 0xd1f3ff, 0x37587b, 0x010819, 0.014, 2.7],
  titania: [0x434350, 0xb4bfbe, 0x263654, 0x041017, 0.015, 3.5],
  triton: [0x927794, 0xe8e1e7, 0x9ba4dc, 0x0d0c1e, 0.1, 3.5],
  pluto: [0x754f4a, 0xe9cbc0, 0x99addd, 0x080717, 0.11, 3.2],
}

const clamp = THREE.MathUtils.clamp
const mix = THREE.MathUtils.lerp

const TAU = Math.PI * 2
const vec = (x, y, z) => new THREE.Vector3(x, y, z)

function texture(data, size, format) {
  const map = new THREE.DataTexture(data, size, size, format)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.generateMipmaps = true
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipMapLinearFilter
  map.needsUpdate = true
  return map
}

function gritMap() {
  const n = 512,
    data = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; i++) {
    const x = i % n,
      z = Math.floor(i / n)
    const a = noise(x * 0.5, z * 0.5),
      b = noise(z * 5, x * 7)
    data[4 * i] = 255 * (a * 0.65 + b * 0.35)
    data[4 * i + 1] = 255 * b
    data[4 * i + 2] = 255 * Math.abs(a * 2 - 1)
    data[4 * i + 3] = 255
  }
  return texture(data, n, THREE.RGBAFormat)
}

// Both sides of the mesh boundary evaluate the same world-space vista.
// This coarser, parallax-corrected layer fills the kilometre-scale gap
// between the last traversable tile and the horizon during high flight.
const highland = `
  uniform float geology;
  #ifdef PLUTO
    uniform vec3 occultation;
  #endif
  uniform sampler2D terrainChart;
  float elevation(vec2 metres){
    return texture2D(terrainChart,(metres+5.)/2560.).r*((geology==4.||geology==9.)?255.:127.5)-40.;
  }
  float ridgeHeight(vec2 q){
    float ridge=1.-abs(2.*texture2D(grit,q).r-1.);
    return ridge*ridge*.72+.28*texture2D(grit,q*3.1+.37).g;
  }
  vec3 beyond(vec3 ray){
    float fade=climb*smoothstep(.045,.32,-ray.y);
    if(fade<.001) return haze;
    float height=max(1.,cameraPosition.y);
    vec2 slope=ray.xz/max(.045,-ray.y);
    vec2 at=cameraPosition.xz+height*slope;
    if(geology>0.){
      float reach=length(at-cameraPosition.xz);
      #ifdef MERCURY
        // Avoid streaks in the coarse projection at grazing angles.
        float plains=.68*texture2D(grit,at*.000023).r+.32*texture2D(grit,at*.00011).b;
        vec3 plainHg=mix(low,high,plains)*vec3(.39,.37,.38)*weather.y;
        return mix(haze,plainHg,fade*exp(-reach*.00068));
      #endif
      #ifdef LUNAR
        // The selenographic horizon should not magnify the 10 m survey
        // texels into vertical stripes when looking down from the rim.
        float plainTone=.72*texture2D(grit,at*.000027).r+.28*texture2D(grit,at*.00015).r;
        vec3 lunarPlain=mix(vec3(.032,.032,.038),vec3(.164,.156,.15),plainTone);
        lunarPlain*=mix(vec3(.32,.51,.85),vec3(1.),smoothstep(.38,1.,weather.y));
        return mix(haze,lunarPlain,fade*exp(-reach*.00072));
      #endif
      // Fade into low-frequency plains before reaching the rolling map edge.
      float outer=smoothstep(640.,1060.,reach);
      vec3 plain=mix(low,high,texture2D(grit,at*.000024).r)*vec3(.72,.79,.91);
      vec3 illumination=mix(vec3(.25,.38,.74),vec3(1.),weather.y)*(1.-.62*weather.x*air);
      #ifdef PLUTO
        illumination*=mix(vec3(1.),vec3(.035,.096,.25),occultation.y);
      #endif
      float veil=fade*exp(-reach*(.00053+.0014*air*weather.x));
      if(outer>=1.) return mix(haze,plain*illumination,veil);
      // Full displacement folds back at near-vertical cliffs. Project the
      // mean altitude, then use only a short offset for local relief.
      float mean=geology==2.?29.:0.;
      at-=slope*mean;
      at-=slope*(elevation(at)-mean)*.22/max(1.,length(slope));
      float h=elevation(at);
      float light=clamp(.38+.7*(h-elevation(at+sun.xz*12.))/12.,0.,1.);
      float gritTone=texture2D(grit,at*.00023).r;
      float tone=.26+.48*gritTone+.2*smoothstep(-8.,20.,h);
      vec3 base=mix(low,high,tone);
      if(geology==11.) {
        vec3 cap=mix(vec3(.61,.29,.36),vec3(.95,.85,.91),gritTone);
        base=mix(cap,vec3(.24,.34,.5),smoothstep(3.,38.,h)*.83);
      }
      if(geology==7.) base=mix(vec3(.033,.044,.061),base*.83,smoothstep(-2.,2.,h));
      if(geology==6.) base=mix(vec3(.004,.085,.14),base*.56,smoothstep(-19.,6.,h));
      if(geology==3.) base=mix(vec3(.013,.12,.22),base,smoothstep(-14.,0.,h));
      if(geology==4.) {
        base=mix(base,vec3(.73,.84,.94),smoothstep(17.,65.,h+gritTone*12.));
        base=mix(vec3(.016,.092,.11),base,smoothstep(-2.,1.,h));
      }
      if(geology==5.){
        base=mix(vec3(.091,.011,.009),base,smoothstep(-2.,5.,h));
        base*=.47+.41*gritTone;
      }
      if(geology==2.) base*=.62+.57*smoothstep(4.,50.,h);
      vec3 lightTint=vec3(.15,.21,.33)+vec3(1.,.87,.71)*light*2.;
      vec3 rock=base*lightTint*(.68+.64*gritTone);
      return mix(haze,mix(rock,plain,outer)*illumination,veil);
    }
    vec2 q=at*.000019;
    q-=slope*ridgeHeight(q)*.00098;
    float h=ridgeHeight(q);
    float light=clamp(.49+1.55*(h-ridgeHeight(q+sun.xz*.00089)),0.,1.);
    vec3 rock=mix(low,high,h)*(.21+light*.93);
    vec3 sea=mix(vec3(.013,.044,.073),haze,.23+.22*light);
    if(seaLevel>-900.) rock=mix(sea,rock,smoothstep(.57,.68,h));
    float fog=exp(-length(at-cameraPosition.xz)*(.0006+.0012*air*weather.x));
    return mix(haze,rock*(.19+.81*weather.y),fade*fog*.84);
  }
`

function atmosphere(sky, top, haze, air, sun, grit, earth) {
  return new THREE.Mesh(
    new THREE.SphereGeometry(720, 48, 32),
    new THREE.ShaderMaterial({
      defines: earth ? { POLAR: 1 } : {},
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        galaxy: { value: sky },
        topColor: { value: top },
        haze: { value: haze },
        air: { value: air },
        sun: { value: sun },
        grit: { value: grit },
        time: { value: 0 },
      },
      vertexShader: `
      varying vec3 ray;
      void main(){
        ray=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D galaxy,grit;
      uniform vec3 topColor,haze,sun;
      #ifdef VENUS
        uniform float radar;
      #endif
      uniform float air,time,climb,seaLevel,polar;
      #ifdef POLAR
        uniform vec3 moonDirection;
        ${polarGlow}
      #endif
      uniform vec3 low,high;
      uniform vec3 weather;
      ${highland}
      #ifdef PLUTO
        ${charonSky}
      #endif
      #ifdef TITAN
        ${methaneSky}
      #endif
      #ifdef TITANIA
        ${titaniaSky}
      #endif
      #ifdef TRITON
        ${tritonSky}
      #endif
      float clouds(vec2 p){
        float a=texture2D(grit,p).r;
        float b=texture2D(grit,p*2.37+.27).r;
        float c=texture2D(grit,p*5.69-.17).r;
        return a*.57+b*.29+c*.14;
      }
      varying vec3 ray;
      void main(){
        vec3 d=normalize(ray);
        vec2 uv=vec2(atan(d.z,d.x)*.159155+.5,asin(d.y)*.31831+.5);
        #ifdef PLUTO
          vec3 c=twilight(d,uv);
        #elif defined(TITANIA)
          vec3 c=messinaSky(d,uv);
        #elif defined(TRITON)
          vec3 c=southernSky(d,uv);
        #elif defined(MERCURY)
          ${mercurySky}
        #elif defined(LUNAR)
          ${lunarSky}
        #else
        float height=max(d.y,0.);
        vec3 c=topColor+texture2D(galaxy,uv).rgb*pow(1.-air,2.)*.63;
        float fog=exp(-height*4.)*air+exp(-height*40.)*(1.-air)*.33;
        c=mix(c,haze,fog);
        vec2 p=d.xz/max(.065,height)*vec2(.003,.007)+vec2(.00073,.00012)*time+cameraPosition.xz*.00003;
        float storm=weather.x;
        float cloud=clouds(p);
        float cover=smoothstep(.49-storm*.25,.78-storm*.23,cloud)*smoothstep(.02,.2,height)*air;
        vec3 vapor=mix(haze*1.3+vec3(.25,.23,.16),vec3(.067,.067,.094),storm);
        vapor*=.61+.48*smoothstep(.38,.67,clouds(p+vec2(.0009,-.001)));
        c=mix(c,vapor,cover);
        // Approaching the cloud tops leaves a clearer upper sky. Low
        // altitude light and weather stay unchanged.
        c=mix(c,haze,.72*storm*air);
        float clear=climb*smoothstep(.01,.59,height)*air;
        c=mix(c,topColor*.34,clear*.71);
        c*=.26+.74*weather.y;
        c+=weather.z*vec3(.78,.87,1.)*(.38+cover);
        float r=distance(d,sun);
        float shine=weather.y*(1.-storm*.89*air);
        c+=shine*vec3(1.,.76,.51)*(.008/(r*r+.005))*(air+.12);
        vec3 viewSun=mat3(viewMatrix)*sun;
        vec3 viewRay=mat3(viewMatrix)*d;
        float disc=0.;
        if(viewSun.z<-.2 && viewRay.z<-.2){
          float offset=distance(viewRay.xy/viewRay.z,viewSun.xy/viewSun.z);
          disc=1.-smoothstep(.021,.024,offset);
        }
        c+=shine*vec3(1.,.91,.71)*(.26*exp(-r*25.)+disc);
        #ifdef POLAR
          if(polar>.001) {
            vec3 starlight=texture2D(galaxy,uv).rgb;
            vec3 night=mix(vec3(.002,.004,.023),haze,exp(-height*6.5));
            night+=starlight*vec3(.68,.82,1.)*smoothstep(.0,.3,height);
            night+=aurora(d,time);
            float moon=distance(d,normalize(moonDirection));
            night+=vec3(.27,.45,.76)*.00042/(moon*moon+.0025);
            c=mix(c,night,polar);
          }
        #endif
        // Beyond the last terrain tiles the sky below the horizon should
        // approach the same colour as the terrain's distance fog.
        #ifdef TITAN
          c=titanSky(c,d);
        #endif
        #ifdef VENUS
          ${venusSky}
        #endif
        #endif
        c=mix(c,beyond(d),smoothstep(0.,.08,-d.y));
        #ifdef VENUS
          if(d.y<0.) c=mix(c,vec3(.002,.019,.046),radar);
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  )
}

function groundMaterial(shared, rock) {
  return new THREE.ShaderMaterial({
    uniforms: shared,
    defines: {
      ...(shared.geology.value === 12 ? { TITANIA: 1 } : {}),
      ...(shared.geology.value === 11 ? { TRITON: 1 } : {}),
      ...(shared.geology.value === 10 ? { MERCURY: 1 } : {}),
      ...(shared.geology.value === 3 ? { EUROPA: 1 } : {}),
      ...(shared.geology.value === 1 ? { LUNAR: 1 } : {}),
      ...(shared.geology.value === 9 ? { PLUTO: 1 } : {}),
      ...(shared.geology.value === 8 ? { VENUS: 1 } : {}),
      ...(shared.geology.value === 2 ? { MARS: 1 } : {}),
      ...(shared.geology.value === 6 ? { STRIPES: 1 } : {}),
      ...(rock ? { BOULDER: 1 } : {}),
      ...(shared.earth.value ? { FJORD: 1 } : {}),
    },
    vertexShader: `
      varying vec3 wp,n;
      varying float tone;
      void main(){
        #ifdef BOULDER
          wp=(instanceMatrix*vec4(position,1.)).xyz;
          mat3 m=mat3(instanceMatrix);
          n=m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
          tone=instanceColor.r;
        #else
          wp=position;
          n=normal;
          tone=1.;
        #endif
        gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
      }`,
    fragmentShader: `
      varying vec3 wp,n;
      varying float tone;
      uniform sampler2D grit,shadows;
      #ifdef TITANIA
        uniform vec4 ping,epicenter;
        uniform vec3 echoHue;
      #endif
      #ifdef MERCURY
        uniform sampler2D mercuryChart;
        uniform float mercuryScan;
      #endif
      #if defined(LUNAR) || defined(MERCURY)
        uniform sampler2D lunarDust;
      #endif
      #ifdef LUNAR
        uniform vec4 impact;
      #endif
      uniform vec2 shadowCenter;
      uniform vec3 sun,low,high,haze,scanOrigin,weather;
      uniform float jetPower;
      uniform float climb,air,ice,scanRadius,earth,volcanic,time,seaLevel,polar,eruption;
      uniform vec4 relics[3];
      #ifdef VENUS
        uniform float radar;
        uniform vec4 coverage;
      #endif
      #ifdef MARS
        uniform vec4 columns[3];
      #endif
      #ifdef FJORD
        uniform float submerged;
        ${seabedLight}
      #endif
      ${highland}
      ${cloudField}
      // Blend orthogonal projections. On cliffs the vertical faces keep
      // their physical texture scale even when the ground slope approaches 90°.
      vec3 sampleStone(vec3 q,vec3 weight){
        return texture2D(grit,q.zy).rgb*weight.x+
               texture2D(grit,q.xz).rgb*weight.y+
               texture2D(grit,q.xy).rgb*weight.z;
      }
      void main(){
        vec3 N=normalize(n);
        vec3 W=N*N;
        W=W*W;
        W/=max(dot(W,vec3(1.)),.001);
        vec3 grain=sampleStone(wp*.19,W);
        vec3 detail=sampleStone(wp*.036,W);
        vec3 rock=sampleStone(wp*.005,W);
        float field=sampleStone(wp*.00063,W).r;
        float cliff=smoothstep(.08,.85,1.-N.y);
        float strata=wp.y+.083*wp.z-.035*wp.x+field*(.7+ice*2.)+rock.b*.18+detail.r*.08;
        float ribbon=abs(fract(strata*.28)-.5);
        float seam=1.-smoothstep(.02,.12,ribbon);
        float ripples=sin(wp.x*13.+wp.z*5.+field*13.+rock.x*2.)*(1.-ice);
        float near=1.-smoothstep(4.,33.,length(wp-cameraPosition));
        float veins=mix(rock.b,abs(field-.47)*2.6,.57);
        float blend=.59+(field-.5)*.81+(rock.r-.5)*.28+(detail.r-.5)*.2;
        blend+=cliff*(.095*sin(strata*4.)+.23*seam-.27);
        blend+=near*(ripples*.026+.22*(detail.z-.5));
        blend+=ice*(smoothstep(.05,.19,veins)-.7)*.7;
        blend+=earth*(smoothstep(4.,21.,wp.y)-.5);
        #ifdef OUTCROP
          blend-=.13;
          blend+=.22*ice;
        #endif
        vec3 albedo=mix(low,high,clamp(blend,0.,1.));
        if(volcanic>.5){
          // Jagged black basalt scarps with pale sulphur along the ridges.
          float sulphur=smoothstep(.38,.66,field+.24*rock.r+.06*detail.r-.34*cliff);
          vec3 basalt=mix(vec3(.016,.013,.025),vec3(.11,.095,.12),rock.r+.25*seam);
          vec3 ore=mix(vec3(.35,.085,.012),vec3(.94,.69,.24),smoothstep(.34,.65,field+.2*grain.b));
          albedo=mix(basalt,ore,sulphur*(.62+.23*rock.b));
          albedo*=.72+.41*seam+.29*detail.g;
        }
        if(earth>.5){
          // Wind-scoured rock faces shed snow while gullies retain it.
          float edge=wp.y+field*24.+rock.r*9.-cliff*37.;
          float snow=smoothstep(25.,54.,edge);
          vec3 granite=mix(vec3(.037,.046,.057),vec3(.19,.22,.25),field*.75+rock.r*.25);
          granite*=.68+.63*rock.r+.22*seam;
          albedo=mix(granite,vec3(.85,.93,1.),snow);
          float tongue=min(length((wp.xz-vec2(-35.,-535.))/80.),length((wp.xz-vec2(100.,-330.))/50.));
          float glacier=(1.-smoothstep(.62,1.08,tongue+rock.r*.14))*(1.-smoothstep(19.,52.,wp.y));
          albedo=mix(albedo,mix(vec3(.013,.17,.32),vec3(.37,.94,1.),field+.19*rock.r),glacier);
        }
        albedo*=tone*(.45+.33*detail.r+.39*grain.r+.31*rock.r+.11*grain.b);
        // Exposed ice, bright ejecta and sediment beds follow actual relief.
        if(geology==1.){
          albedo*=.59+.53*smoothstep(-19.,3.,wp.y)+.43*smoothstep(5.,16.,wp.y);
        }else if(geology==7.){
          // Exposed water ice and dark organic sediment on the lake margins.
          float band=wp.y+.018*wp.z+.7*field+.33*rock.r;
          float bed=sin(2.72*band)+.54*sin(5.2*band)+.36*sin(10.1*band);
          vec3 stone=mix(vec3(.051,.034,.037),vec3(.33,.17,.069),smoothstep(-.9,1.6,bed+rock.g));
          float cement=smoothstep(.3,.92,cliff)*(.35+.34*field);
          albedo=mix(albedo,stone,cement);
          float shore=1.-smoothstep(.3,3.,wp.y+.53*bed+.53*detail.b);
          albedo=mix(albedo,vec3(.043,.029,.024)*(.44+rock.g),.82*shore);
        }
        vec3 bump=grain.xyz+detail.yzx*.55+rock.zxy*.52-1.035;
        N=normalize(N+bump*(.72-.27*ice)+vec3(1.,0.,.37)*ripples*.068*near);
        vec3 cold=vec3(.02,.16,.28)*(.45+field);
        albedo=mix(albedo,cold,ice*cliff*.57);
        albedo*=.54+smoothstep(.12,.88,rock.z*.22+detail.z*.19+field*.43+grain.x*.16);
        float diffuse=max(0.,dot(N,sun));
        float shadow=1.;
        #if !defined(BOULDER) && !defined(OUTCROP)
          shadow=texture2D(shadows,(wp.xz-shadowCenter)/264.+.5).r;
          shadow=mix(shadow,1.,smoothstep(84.,118.,length(wp.xz-shadowCenter)));
          shadow=mix(shadow,1.,weather.x*air*.84);
        #endif
        if(climb>.001 && air>.5){
          vec2 projection=wp.xz+sun.xz*(106.-wp.y)/sun.y;
          shadow*=1.-.76*climb*bankDensity(projection,.5);
        }
        vec3 light=vec3(.16,.22,.34)*(.65+.35*N.y)+vec3(1.,.87,.71)*diffuse*2.23*shadow;
        light+=vec3(.3,.19,.09)*max(0.,dot(N,-sun))*.37;
        light+=vec3(.09,.55,.85)*ice*max(0.,dot(N,-sun))*.7;
        light*=mix(vec3(.25,.38,.74),vec3(1.),weather.y);
        light*=1.-.62*weather.x*air;
        light+=vec3(.8,.86,1.)*weather.z;
        if (earth>.5) {
          vec3 lunar=vec3(.052,.108,.215)*(.55+.45*N.y)+vec3(.36,.54,.79)*max(0.,dot(N,normalize(vec3(.54,.37,-1.))))*shadow;
          lunar+=vec3(.023,.23,.16)*max(0.,-N.z+.4*N.y)*(.76+.24*sin(.71*time+.016*wp.x));
          light=mix(light,lunar,polar);
        }
        vec3 color=albedo*light*(.44+.56*shadow);
        #ifdef MERCURY
          ${mercuryRock}
        #endif
        #ifdef LUNAR
          ${lunarRock}
          vec3 flash=impact.xyz-wp;
          float flashDist=length(flash);
          float energy=exp(-max(0.,impact.w)*4.7)*step(0.,impact.w);
          color+=vec3(1.,.53,.18)*energy*(.18+.82*max(0.,dot(N,normalize(flash))))*4./(1.+flashDist*flashDist*.0012);
          #ifndef BOULDER
            float melt=length(flash.xz)*(1.+.56*(detail.b-.5));
            color+=vec3(1.2,.26,.028)*step(0.,impact.w)*exp(-impact.w*.35)*exp(-melt*.14)*smoothstep(.3,.63,rock.b);
          #endif
        #endif
        #ifdef EUROPA
          ${europaIce}
        #endif
        #ifdef PLUTO
          ${plutoIce}
        #endif
        #ifdef TITANIA
          ${titaniaIce}
        #endif
        #ifdef TRITON
          ${nitrogenFrost}
        #endif
        #ifdef VENUS
          ${venusRock}
        #endif
        #ifdef MARS
          ${martianRock}
          for(int i=0;i<3;i++){
            vec2 d=wp.xz-columns[i].xz;
            float span=columns[i].w;
            float along=-dot(d,normalize(sun.xz));
            float lateral=length(d+normalize(sun.xz)*along);
            float track=exp(-.98*lateral*lateral/(span*span));
            color*=1.-.48*track*smoothstep(-span,span,along)*(1.-smoothstep(1.,6.,along/span));
          }
        #endif
        #ifdef STRIPES
          ${stripeMaterial}
        #endif
        #ifdef OUTCROP
          color*=.8;
          color+=ice*vec3(.05,.17,.23)*seam*field*field;
          color*=1.-volcanic*.72;
        #endif
        float wet=1.-smoothstep(.06,.85,wp.y-seaLevel+detail.r*.16);
        if(volcanic>.5){
          vec3 source=vec3(26.,31.,-257.)-wp;
          float flicker=.81+.1*sin(time*5.5)+.09*sin(time*8.4);
          float glow=eruption*flicker*max(.13,dot(N,normalize(source)))/(1.+dot(source,source)*.0002);
          color+=vec3(1.,.145,.008)*(.26+.74*rock.r)*(glow*1.85+.24*exp(-max(0.,wp.y)*.39));
        }
        color*=1.-wet*.44;
        color+=wet*volcanic*vec3(1.3,.11,.005);
        #ifndef BOULDER
          if(volcanic>.5){
            float fissure=abs(field+.21*rock.r+.046*detail.g-.53);
            float flow=exp(-fissure*35.)*(1.-smoothstep(-2.,.5,wp.y));
            color+=flow*vec3(2.7,.35,.015)*(.93+.16*sin(time*1.6+wp.x*.4));
          }
        #endif
        vec3 delta=wp-cameraPosition;
        float dist=length(delta);
        #if !defined(LUNAR) && !defined(MERCURY)
        vec3 halfDir=normalize(sun-normalize(delta));
        color+=pow(max(0.,dot(N,halfDir)),48.)*(.046+ice*.39+wet*.93)*shadow;
        #endif
        #ifdef PLUTO
          float umbra=1.-smoothstep(.113,.167,abs(occultation.x+.019*clamp((wp.x-cameraPosition.x)/112.,-1.,1.)));
          color*=mix(vec3(1.),vec3(.044,.12,.31),umbra);
        #endif
        for(int i=0;i<3;i++){
          vec3 d=wp-relics[i].xyz;
          color+=relics[i].w*vec3(.91,.44,.065)*exp(-dot(d,d)*.27);
          float ring=abs(dot(d.xz,d.xz)-2.82);
          float width=.06+min(.8,dist*.006);
          color+=relics[i].w*vec3(1.,.68,.21)*(1.-smoothstep(.03,width,ring))*.065/width;
        }
        #ifdef TITANIA
          ${echoLight}
        #endif
        float scan=abs(length(wp.xz-scanOrigin.xz)-scanRadius);
        color+=vec3(.15,.82,1.)*exp(-scan*1.2)*(1.-smoothstep(56.,117.,scanRadius));
        float gust=texture2D(grit,wp.xz*.00008+time*vec2(.001,.0001)).r;
        float fog=1.-exp(-dist*((.0015+air*.0025-earth*.00255)*(1.-.76*climb)+weather.x*weather.x*(air+.055)*(.013+.034*gust)));
        if(geology==2.) fog=1.-exp(-dist*(.0022+.011*weather.x*weather.x*(.66+.68*gust))*(1.-.76*climb));
        if(geology==11.) fog=1.-exp(-dist*(.0017+.0033*weather.x*weather.x*(.6+.7*gust))*(1.-.63*climb));
        if(geology==8.) fog=1.-exp(-dist*(.0023+.0058*weather.x*weather.x)*(1.-.35*climb));
        #ifdef PLUTO
          float mist=exp(-abs(wp.y-7.)*.035);
          float sheet=.5+.5*sin(wp.y*.67+3.*gust+time*.27);
          fog=1.-exp(-dist*(.00132+.009*weather.x*(.42+.61*mist+.4*sheet))*(1.-.56*climb));
        #endif
        if(geology==7.) fog=1.-exp(-dist*(.0029+.0065*weather.x*weather.x)* (1.-.76*climb));
        fog=max(fog,smoothstep(355.,565.,dist));
        #if defined(LUNAR) || defined(MERCURY)
          fog=smoothstep(440.,565.,dist);
        #endif
        vec3 farTone=haze;
        if(dist>315.) farTone=mix(haze,beyond(delta/dist),smoothstep(315.,565.,dist));
        #ifdef STRIPES
          color=color/(1.+color*.67);
          fog=max(fog,1.-exp(-.0021*dist));
        #endif
        color=mix(color,farTone,fog*smoothstep(0.,mix(42.,11.,weather.x),dist));
        color*=1.-.14*cliff*seam*(1.-fog);
        #ifdef VENUS
          ${radarImage}
        #endif
        #ifdef FJORD
          if(submerged>.001) color=submergedRock(color,wp,N);
        #endif
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`,
  })
}

function radiance() {
  const data = new Uint8Array(128 ** 2 * 4)
  for (let i = 0; i < 128 ** 2; i++) {
    const r = Math.hypot((i % 128) - 63.5, Math.floor(i / 128) - 63.5) / 64
    data.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 3], i * 4)
  }
  return texture(data, 128, THREE.RGBAFormat)
}

function beacon(site, map, rng, venus, pluto) {
  const root = new THREE.Group()
  root.position.copy(site)
  const jewel = new THREE.Group()
  root.add(jewel)
  const gem = new THREE.OctahedronGeometry(0.66, 0)
  const colors = [0xffefad, 0xffad27, 0xf58119, 0xffcb52, 0xffc440, 0xfff8db, 0xff9921, 0xffdd77]
  const attribute = []
  colors.forEach((c) => {
    const rgb = new THREE.Color(c).toArray()
    attribute.push(...rgb, ...rgb, ...rgb)
  })
  gem.setAttribute('color', new THREE.Float32BufferAttribute(attribute, 3))
  const mineral = new THREE.Mesh(gem, new THREE.MeshBasicMaterial({ vertexColors: true }))
  mineral.scale.y = 1.68
  jewel.add(mineral)
  const line = new THREE.MeshBasicMaterial({ color: 0xffeb9b })
  const hoops = []
  for (let i = 0; i < 2; i++) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.02 + 0.12 * i, 0.014, 5, 64, TAU * 0.82), line)
    hoop.rotation.x = 1.1 + 0.78 * i
    jewel.add(hoop)
    hoops.push(hoop)
  }
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map,
      color: 0xffaa28,
      transparent: true,
      opacity: 0.77,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  glow.scale.setScalar(6.8)
  jewel.add(glow)
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.115, 22, 8, 1, true),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `
      varying vec2 vUv;
      void main(){vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `
      varying vec2 vUv;
      void main(){
        gl_FragColor=vec4(${venus ? '0.,.88,1.,.94*(1.-vUv.y)' : '1.,.72,.23,.61*pow(1.-vUv.y,2.)'});
      }`,
    }),
  )
  beam.position.y = 11
  root.add(beam)
  const motes = new THREE.BufferGeometry(),
    positions = []
  for (let i = 0; i < 54; i++) {
    const a = rng() * TAU,
      r = 0.51 + rng() * 0.98
    positions.push(r * Math.cos(a), rng() * 3.9, r * Math.sin(a))
  }
  motes.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  const sparks = new THREE.Points(
    motes,
    new THREE.PointsMaterial({
      color: 0xffea89,
      map,
      transparent: true,
      size: 0.29,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  )
  root.add(sparks)
  return {
    root,
    animate(t, scan, passive) {
      if (venus || pluto) {
        beam.scale.y = pluto ? (scan ? 0.58 : 0.16) : passive ? 0.24 : 1.5
        beam.position.y = 11 * beam.scale.y
      }
      jewel.position.y = 1.93 + 0.16 * Math.sin(t * 2)
      jewel.rotation.y = t * 1.1
      hoops[0].rotation.z = t * 0.89
      hoops[1].rotation.z = -t * 1.24
      sparks.rotation.y = t * 0.68
      sparks.position.y = 0.18 * Math.sin(t * 1.5)
      beam.scale.x = beam.scale.z = scan ? 2.8 : venus && !passive ? 1.65 : 1
      glow.material.opacity = 0.7 + 0.15 * Math.sin(t * 4)
      beam.material.depthTest = !scan
    },
  }
}

// Only the surface copy gets this translucent limb. Keep live references
// to the orbit texture so finishing an asynchronous load updates both views.
// Retain the orbital Moon's albedo and loader, but scatter daylight
// across the lunar disc and keep its illumination fixed as the pilot turns.
function polarMoon(globe, polar) {
  const source = globe.material
  globe.material = new THREE.ShaderMaterial({
    uniforms: { ...source.uniforms, polar },
    vertexShader: source.vertexShader,
    transparent: true,
    depthWrite: false,
    fragmentShader: `
      uniform sampler2D albedo;
      uniform vec3 tint;
      uniform bool ready;
      uniform float polar;
      varying vec3 n,p;
      varying vec2 v;
      void main(){
        vec3 N=normalize(n);
        float rim=max(0.,dot(N,-normalize(p)));
        vec3 light=mat3(viewMatrix)*normalize(vec3(-.86,.43,.48));
        float diffuse=max(0.,dot(N,light));
        vec3 rock=ready?texture2D(albedo,v).rgb:tint;
        vec3 lit=rock*vec3(.97,1.06,1.16)*(.15+1.17*sqrt(diffuse))+.032;
        vec3 day=vec3(.57,.72,.91)+lit*.4;
        float alpha=mix(.08+.44*sqrt(diffuse),.95,polar);
        gl_FragColor=vec4(mix(day,lit,polar),alpha*smoothstep(0.,.23,rim));
      }`,
  })
  globe.renderOrder = -4
  return globe.material
}

function phobosInHaze(globe) {
  const source = globe.material
  globe.material = new THREE.ShaderMaterial({
    uniforms: source.uniforms,
    vertexShader: source.vertexShader,
    transparent: true,
    depthWrite: false,
    fragmentShader: `
      uniform sampler2D albedo;
      uniform vec3 tint;
      uniform bool ready;
      varying vec3 n,p;
      varying vec2 v;
      void main(){
        vec3 N=normalize(n);
        float rim=max(0.,dot(N,-normalize(p)));
        float sun=max(0.,dot(N,normalize(vec3(-.93,.52,.38))));
        vec3 rock=ready?texture2D(albedo,v).rgb:tint;
        vec3 lit=rock*(.38+.82*sqrt(sun))+vec3(.12,.074,.052);
        gl_FragColor=vec4(lit,.73*smoothstep(.0,.42,rim));
      }`,
  })
  globe.renderOrder = -4
  return globe.material
}

export function createSurface(
  body,
  collected,
  sky,
  parentMesh,
  recovered = new Set(),
  winds = new Set(),
  frostLog = new Set(),
) {
  const [dark, light, hazeHex, topHex, air, gravity] = worlds[body.id] || worlds.moon
  const ice = ['europa', 'enceladus', 'titania', 'triton', 'pluto'].includes(body.id)
  const desert = ['mars', 'venus', 'titan'].includes(body.id)
  const europa = body.id === 'europa'
  const pluto = body.id === 'pluto'
  const venus = body.id === 'venus'
  const titan = body.id === 'titan'
  const earth = body.id === 'earth'
  const io = body.id === 'io'
  const jets = body.id === 'enceladus'
  let seed = 1
  for (const char of body.id) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0
  const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(66, 1, 0.065, 1000)
  const titania = body.id === 'titania'
  const triton = body.id === 'triton'
  const mercury = body.id === 'mercury'
  const lunar = body.id === 'moon'
  const sun = mercury
    ? vec(0.36, 0.155, -0.92).normalize()
    : lunar
      ? vec(-0.81, 0.28, -0.43).normalize()
      : vec(-0.53, 0.37, -0.86).normalize()
  const haze = new THREE.Color(hazeHex)
  const grit = gritMap()
  const dome = atmosphere(sky, new THREE.Color(topHex), haze, air, sun, grit, earth)
  if (earth) dome.material.uniforms.moonDirection = { value: vec(0, 0, -1) }
  const uranus = titania ? titaniaBackdrop(dome.material, parentMesh) : null
  const neptune = triton ? tritonBackdrop(dome.material, parentMesh) : null
  if (mercury) dome.material.defines.MERCURY = 1
  if (lunar) dome.material.defines.LUNAR = 1
  dome.renderOrder = -20
  scene.add(dome)
  // A layer in front of the orbital backdrop attenuates the globe and
  // transparent rings together without changing their shared materials.
  const upperFog = new THREE.Mesh(
    new THREE.SphereGeometry(158, 32, 18),
    new THREE.MeshBasicMaterial({
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
    }),
  )
  upperFog.material.color = haze
  upperFog.renderOrder = 2
  scene.add(upperFog)
  const parent = new THREE.Group()
  const mars = body.id === 'mars'
  const phobos = mars && parentMesh?.children[0]?.isMesh ? phobosInHaze(parentMesh.children[0]) : null
  if (parentMesh) {
    parent.add(parentMesh)
    if (jets || titan) parentMesh.rotation.set(0.13, 0, -0.183, 'ZXY')
    parent.scale.setScalar(
      jets ? 76 : titan ? 59 : earth ? 16 : mars ? 16.5 : body.parent === 'saturn' ? 50 : 60,
    )
    scene.add(parent)
  }
  const globe = parentMesh?.children[0]?.isMesh
    ? lunar
      ? earthFromMoon(parentMesh)
      : europa
        ? europaSky(parentMesh)
        : null
    : null
  const seaLevel = ['titan', 'earth', 'io'].includes(body.id) ? -1.2 : -999
  const relief = landform(seed % 253, ice, desert, seaLevel, body.id)
  const height = (x, z) => Math.max(seaLevel, relief(x, z))
  const geology = titania
    ? 12
    : mercury
      ? 10
      : pluto
        ? 9
        : body.id === 'moon'
          ? 1
          : mars
            ? 2
            : body.id === 'europa'
              ? 3
              : earth
                ? 4
                : io
                  ? 5
                  : jets
                    ? 6
                    : titan
                      ? 7
                      : venus
                        ? 8
                        : body.id === 'triton'
                          ? 11
                          : 0
  const chart = geology ? survey(relief) : null

  const sites = [
    [0, -21],
    [47 + rng() * 20, -33 + rng() * 28],
    [-49 - rng() * 16, 22 + rng() * 31],
  ].map(([x, z]) => vec(x, height(x, z), z))
  const shared = {
    mercuryScan: { value: 0 },
    submerged: { value: 0 },
    climb: { value: 0 },
    seaLevel: { value: seaLevel },
    sun: { value: sun },
    haze: { value: haze },
    air: { value: air },
    ice: { value: Number(ice) },
    earth: { value: Number(earth) },
    time: dome.material.uniforms.time,
    geology: { value: geology },
    terrainChart: { value: chart?.map ?? null },
    volcanic: { value: Number(io) },
    jetPower: { value: 1 },
    eruption: { value: io ? 0.43 : 0 },
    shield: { value: 0 },
    low: { value: new THREE.Color(dark) },
    high: { value: new THREE.Color(light) },
    grit: { value: grit },
    shadows: { value: null },
    scanOrigin: { value: vec(0, 0, 0) },
    scanRadius: { value: 128 },
    relics: { value: sites.map((s) => new THREE.Vector4(s.x, s.y, s.z, 1)) },
  }
  for (const name of ['climb', 'low', 'high', 'seaLevel', 'geology', 'terrainChart'])
    dome.material.uniforms[name] = shared[name]
  if (mercury) shared.mercuryChart = { value: chart.map.userData.coast }
  const frost = mercury ? mercuryIce(scene, shared, height, frostLog) : null
  const cycle = weatherCycle(body.id, scene, shared, dome.material, height)
  if (venus) {
    dome.material.defines.VENUS = 1
    dome.material.uniforms.radar = shared.radar = { value: 0 }
    shared.coverage = { value: new THREE.Vector4(0, 0, 0, 0) }
  }
  const echoes = titania ? seismometer(scene, height, shared) : null
  const geyserField = triton ? tritonPlumes(scene, shared, height) : null
  const shower = lunar ? lunarImpact(scene, shared, height) : null
  const eclipse = pluto ? plutoSky(shared, dome.material) : null
  const clouds = venus ? venusAtmosphere(scene, shared) : null
  let pan = 0,
    framing = 0
  const devils = mars ? martianWeather(scene, shared, height, winds) : null
  const updateStorm = titan ? addTitanStorm(scene, shared) : null
  if (titan) {
    shared.saturn = { value: vec(0, 0, 0) }
    shared.hull = { value: new THREE.Vector4() }
  }
  if (jets) addIceJets(scene, shared, jetSources(height))
  if (io) addEruptions(scene, shared)
  const moon =
    earth && parentMesh?.children[0]?.isMesh ? polarMoon(parentMesh.children[0], shared.polar) : null
  const glide = surfaceEntry(scene, camera, shared)
  const wake = earth || titan ? makeWake(shared) : null
  if (seaLevel > -999) addSea(scene, shared, highland)
  const diveEye = earth ? diveControl(seaLevel, chart.sample) : null
  const ocean = earth ? createUnderwater(scene, shared, relief) : null
  const wrecks = earth ? caches.map((c) => vec(c.x, seaLevel - c.depth, c.z)) : []
  const stream = landscape(scene, relief, groundMaterial(shared, false), chart)
  const obstacles = [],
    cliffs = []
  const decorate = scatter(scene, groundMaterial(shared, true), relief, shared, sites, ice, earth, texture)
  const cliffMat = groundMaterial(shared, false)
  cliffMat.defines.OUTCROP = 1
  const passage = titania
    ? addMessina(scene, height, cliffMat, cliffs)
    : outcrops(scene, body.id, height, cliffMat, cliffs)
  function floorAt(x, z) {
    const h = height(x, z)
    return earth || venus || pluto || titania ? earthHeadlands(cliffs, x, z, h) : h
  }
  const map = radiance()
  const finds = earth ? salvageSites(scene, shared, relief, map, recovered) : null
  const beacons = sites.map((s) => beacon(s, map, rng, venus, pluto))
  beacons.forEach((b) => scene.add(b.root))
  const player = vec(0, height(0, 0), 0),
    v = vec(0, 0, 0)
  const target = sites.filter((_, i) => !collected.has(i)).sort((a, b) => a.lengthSq() - b.lengthSq())[0]
  const heading =
    target && !pluto && !lunar && !europa && !mercury && !triton && !titania
      ? Math.atan2(target.x, -target.z)
      : 0
  // Hold an independently selected clearance over the terrain. The
  // setpoint is separate from world altitude and from the entry camera.
  let lastDepth = 0,
    underwater = false,
    skimming = false,
    immersion = 0,
    pinned = -1,
    clearance = 17,
    climbRate = 0,
    landing = false,
    time = 0,
    stride = 0,
    tilt = 0,
    cruiseFov = camera.fov,
    onGround = true,
    jumping = false,
    scanning = false
  function update(dt, input) {
    const { forward = 0, right = 0, yaw: turn = 0, pitch = 0, boost, jump, scan, aspect = 1 } = input
    const yaw = turn + heading
    const phase = clamp(input.approach ?? 0, 0, 1)
    dt = clamp(dt, 0, 0.08)
    time += dt
    shared.time.value = time
    const surfacing = input.hover && underwater
    const hover = !!input.hover && !surfacing
    const advance = input.weatherCycle
    const weather = cycle(
      dt,
      advance,
      (earth || io || jets || titan || venus || pluto || lunar) && !!input.touring,
      input.observe,
    )
    if (mercury) polarSun(sun, dt, weather, time, aspect)
    if (pluto || venus) {
      const offset = (input.pan ?? 0) - pan
      pan += Math.atan2(Math.sin(offset), Math.cos(offset)) * (input.tracking ? 1 : 1 - Math.exp(-dt * 3.3))
    }
    if (venus) {
      if (input.coverage) shared.coverage.value.fromArray(input.coverage)
      shared.radar.value += clamp(Number(!!input.radar) - shared.radar.value, -dt * 2.1, dt * 2.1)
      clouds(dt, weather)
    }
    const vertical = hover ? clamp(input.vertical || 0, -1, 1) : 0
    if (hover && !vertical && Number.isFinite(input.setAltitude)) {
      clearance += clamp(clamp(input.setAltitude, 3, 260) - clearance, -dt * 66, dt * 66)
    }
    if (vertical) {
      // Fine adjustments near the ground, faster travel through cloud banks.
      const rate = 18 + 43 * THREE.MathUtils.smoothstep(clearance, 8, 82)
      clearance = clamp(clearance + dt * vertical * rate * (boost ? 1.8 : 1), 3, 260)
    }
    const sailing = skimming && !hover
    const walk = sailing ? (boost ? 37 : 16) : mix(boost ? 17 : 7.4, boost ? 8.2 : 3.8, earth ? immersion : 0)
    const speed = (hover ? (boost ? 102 : 44) : walk) / Math.max(1, Math.hypot(forward, right))
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      grip = 1 - Math.exp(-dt * (sailing ? 3.7 : 13))
    v.x = mix(v.x, (forward * sin + right * cos) * speed, grip)
    v.z = mix(v.z, (-forward * cos + right * sin) * speed, grip)
    const prevX = player.x,
      prevZ = player.z
    player.x += v.x * dt
    player.z += v.z * dt
    if (!hover && jump && !jumping && onGround && !sailing && immersion < 0.35) {
      v.y = Math.sqrt(2 * gravity * (1.1 + 8 / gravity))
      onGround = false
    }
    jumping = jump
    decorate(player.x, player.z, obstacles, cliffs)
    for (const o of obstacles) {
      if (o.hull && onGround && !hover) {
        skirtCliff(player, o)
        continue
      }
      const x = player.x - o.x,
        z = player.z - o.z,
        d = Math.sqrt(x * x + z * z)
      if (d < o.r + 0.2 && d > 0 && onGround && !hover) {
        player.x = o.x + (x * (o.r + 0.2)) / d
        player.z = o.z + (z * (o.r + 0.2)) / d
      }
    }
    if (underwater) diveEye.followSlope(dt, player, prevX, prevZ, lastDepth)
    stream(player.x, player.z)
    // The obstacle envelope predicts aircraft clearance. At water level,
    // use the actual shoreline and the lateral rock collisions above.
    // A suit field supports the explorer just above molten patches. Ease the
    // contact height across the shore so walking and jumping stay continuous.
    const deck = hover || landing ? floorAt(player.x, player.z) : height(player.x, player.z)
    const lift =
      io && !hover && deck === seaLevel
        ? THREE.MathUtils.smoothstep(seaLevel - relief(player.x, player.z), 0, 1.7) * 0.92
        : 0
    const oldY = player.y
    // The ice bridge has a walkable upper deck and a separate tunnel.
    // Crossing the rim on foot starts a ballistic descent.
    const floor =
      titania && !hover ? bridgeClearance(player.x, player.z, deck, oldY, deck, true) : deck + lift
    if (titania && onGround && !hover && oldY - floor > 3) onGround = false
    if (!hover && landing) clearance = clamp(oldY - floor, 3, 260)
    if (hover || landing) {
      const ahead = hover ? floorAt(player.x + v.x * 0.3, player.z + v.z * 0.3) : floor
      // Only assist when the pilot is actually flying at arch height.
      const dive =
        hover && !boost
          ? approach(passage, player, v) * (1 - THREE.MathUtils.smoothstep(clearance, 17, 26))
          : 0
      const targetHeight = hover ? mix(Math.max(floor, ahead) + clearance, floor + 2.1, dive) : floor
      if (hover && onGround && phase === 1) {
        player.y = targetHeight
        tilt = mars
          ? 0.196
          : earth || io || jets || titan || pluto || lunar || europa || mercury || triton || titania
            ? -0.028
            : 0.113
      }
      const desiredY = mix(player.y, targetHeight, 1 - Math.exp(-dt * (5 + dive * 5)))
      // Limit touchdown speed when landing from the ceiling. Terrain wins
      // over inertia if a ridge rises faster than the controller can follow.
      player.y = Math.max(floor, hover ? desiredY : Math.max(desiredY, player.y - dt * 72))
      if (titania && hover) {
        const safeY = bridgeClearance(player.x, player.z, player.y, oldY, floor)
        // Holding lift under the bridge must not accumulate a climb request.
        if (vertical && safeY !== player.y) clearance = clamp(safeY - floor, 3, 260)
        player.y = safeY
      }
      v.y = 0
      landing = hover || player.y - floor > 0.07
      onGround = !landing
    } else if (!onGround) {
      v.y -= dt * gravity
      player.y += dt * v.y
      onGround = player.y <= floor
    }
    if (onGround) {
      clearance = 17
      player.y = floor
      v.y = 0
    }
    if (dt > 0) climbRate = mix(climbRate, (player.y - oldY) / dt, 1 - Math.exp(-dt * 7))
    if (onGround) climbRate = 0
    const rate =
      (earth || titan) && onGround && dt
        ? Math.hypot(player.x - prevX, player.z - prevZ) / dt
        : Math.hypot(v.x, v.z)
    stride += dt * rate * 1.58
    camera.position.copy(player)
    const footsteps = onGround ? 0.037 * Math.sin(stride) * Math.min(rate / 6, 1) : 0
    let floating = false
    if (earth || titan) {
      const water = onGround && floor === seaLevel ? seaLevel - relief(player.x, player.z) : 0
      const buoyancy = THREE.MathUtils.smoothstep(water, 0.04, 0.82)
      immersion = mix(immersion, buoyancy, 1 - Math.exp(-dt * 6))
      floating = buoyancy > 0.32
      skimming = titan && floating
      if (!underwater) wake(player.x, player.z, time, buoyancy, rate)
      if (titan) shared.hull.value.set(player.x, player.z, floating ? v.x : 0, floating ? v.z : 0)
    }
    const shield = onGround ? lift : 0
    shared.shield.value = shield
    camera.position.y += mix(
      1.85 + footsteps * (1 - shield) + shield * 0.048 * Math.sin(3.6 * time),
      titan
        ? 1.56 + Math.min(rate * 0.015, 0.38) + Math.sin(time * 3.1) * (0.04 + 0.075 * shared.weather.value.x)
        : 1.18 + 0.068 * Math.sin(time * 2.47),
      immersion,
    )
    const waterState = diveEye?.update(
      dt,
      camera.position,
      floating && phase === 0,
      surfacing ? 1 : input.vertical || 0,
      boost || surfacing,
      input.diveTarget,
    )
    const below = waterState?.diveDepth > 0
    const diveRate = dt > 0 && below ? (waterState.diveDepth - lastDepth) / dt : 0
    lastDepth = waterState?.diveDepth ?? 0
    if (underwater !== below) pinned = -1
    underwater = below
    if (earth) {
      shared.submerged.value = THREE.MathUtils.smoothstep(seaLevel - camera.position.y, -0.06, 0.22)
      ocean(dt, camera)
      finds(time, camera.position, scan)
      parent.visible = !underwater
    }
    const lookout = THREE.MathUtils.smoothstep(player.y - floor, 20, 210)
    tilt = mix(
      tilt,
      hover || landing
        ? mix(
            mars
              ? 0.196
              : earth || io || jets || titan || pluto || lunar || europa || mercury || triton || titania
                ? -0.028
                : 0.113,
            0.453,
            lookout,
          )
        : 0,
      1 - Math.exp(-dt * 4),
    )
    // Leave the narrow middle of the portrait HUD clear for the disc.
    const narrow = 1 - THREE.MathUtils.smoothstep(aspect, 0.56, 1)
    framing += (Number(!!input.tracking) * narrow - framing) * (1 - Math.exp(-dt * 4))
    const rise = glide(phase, yaw + pan, clamp(pitch - tilt + framing * 0.15, -1.54, 1.54), floor, height)
    cruiseFov = mix(cruiseFov, 66 + (boost ? 5 : 0), grip)
    const fov = cruiseFov + 8 * Math.sin(Math.PI * phase) + 11 * framing
    if (camera.aspect !== aspect || Math.abs(camera.fov - fov) > 0.001) {
      camera.aspect = aspect
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    input.view?.(camera)
    uranus?.(aspect)
    neptune?.(aspect)
    const fault = echoes?.update(dt, player)
    const fountain = geyserField?.(player, yaw)
    const coldTrap = frost?.update(dt, player, yaw)
    const impact = shower?.(dt, player, yaw, hover && phase === 0 && !input.returning, !!input.touring)
    const observation = eclipse?.(dt, input.observe, camera)
    const dust = devils?.(camera)
    const gust = dust ? Math.max(...dust.map((v) => v.strength)) : 0
    if (gust > 0) {
      camera.rotateZ(gust * (0.043 * Math.sin(time * 5.7) + 0.017 * Math.sin(time * 12.3)))
      camera.rotateX(gust * 0.013 * Math.sin(time * 10.8))
    }
    const localRain = updateStorm?.(camera.position)
    dome.position.copy(camera.position)
    upperFog.position.copy(camera.position)
    upperFog.material.opacity =
      (0.029 + 0.94 * Math.pow(shared.weather.value.x, 1.6)) * air * (1 - 0.4 * shared.climb.value)
    if (titan)
      upperFog.material.opacity =
        (0.18 + 0.64 * Math.max(shared.weather.value.x ** 2, localRain ** 2)) *
        (1 - 0.72 * shared.climb.value)
    if (venus)
      upperFog.material.opacity = (0.025 + 0.23 * shared.weather.value.x ** 2) * (1 - shared.radar.value)
    if (pluto) upperFog.material.opacity = 0
    if (mars) upperFog.material.opacity = Math.min(0.78, upperFog.material.opacity + gust * 0.22)
    upperFog.visible = !underwater && upperFog.material.opacity > 0.01
    parent.position
      .set(
        Math.min(mars ? 0.19 : io ? 0.59 : jets ? 0.48 : 0.46, aspect * 0.32),
        mars ? 0.276 : earth ? 0.462 : io ? 0.39 : jets ? 0.274 : 0.36,
        -1,
      )
      .multiplyScalar(355)
      .add(camera.position)
    globe?.(dt, parent, camera, aspect, shared.weather.value.y)
    if (titan) shared.saturn.value.subVectors(parent.position, camera.position).normalize()
    if (earth) dome.material.uniforms.moonDirection.value.subVectors(parent.position, camera.position)
    if (scan && (!scanning || shared.scanRadius.value >= 120)) {
      shared.scanOrigin.value.copy(underwater ? camera.position : player)
      shared.scanRadius.value = 0
    }
    scanning = scan
    shared.scanRadius.value = Math.min(128, shared.scanRadius.value + dt * 49)
    if (input.pin !== undefined) pinned = sites[input.pin] ? input.pin : -1
    const pickups = underwater ? recovered : collected
    const targets = underwater ? wrecks : sites
    const observer = underwater ? camera.position : player
    if (pickups.has(pinned)) pinned = -1
    let index = -1,
      horizontal = Infinity,
      distance = Infinity,
      bearing = 0,
      aimPitch = 0
    for (let i = 0; i < sites.length; i++) {
      const active = !pickups.has(i),
        b = beacons[i],
        s = targets[i]
      b.root.visible = active && !underwater
      shared.relics.value[i].w = b.root.visible ? 1 : 0
      if (!active) continue
      b.animate(time + i, scan, hover && pinned < 0)
      const x = s.x - player.x,
        z = s.z - player.z
      const d = Math.hypot(x, z, s.y - observer.y)
      // Compare footprints while airborne. Climbing in place should never
      // select a different relic simply because it sits on a higher ridge.
      const range = Math.hypot(x, z)
      const closer = hover || landing ? range < horizontal : d < distance
      if (pinned >= 0 ? i === pinned : closer) {
        horizontal = range
        index = i
        distance = d
        bearing = Math.atan2(x * cos + z * sin, x * sin - z * cos)
        aimPitch = Math.atan2(s.y - observer.y, Math.hypot(x, z)) + tilt
      }
    }
    return {
      index,
      pinned: pinned >= 0,
      site: targets[index],
      underwater,
      ...waterState,
      heading: yaw,
      horizontal,
      distance,
      bearing,
      aimPitch,
      speed: hover || landing ? Math.hypot(rate, climbRate) : Math.hypot(rate, diveRate),
      climbRate,
      clearance,
      descendingToLand: landing && !hover,
      weather,
      observation,
      impact,
      fault,
      underBridge: titania && bridgeClearance(player.x, player.z, 100, player.y, floor) < 90,
      fountain,
      coldTrap,
      radar: shared.radar?.value,
      localRain,
      dust,
      gust,
      skimming,
      overSea: titan && deck === seaLevel,
      jetPower: jets ? shared.jetPower.value : undefined,
      floating,
      shield,
      altitude: player.y - floor + rise,
      x: player.x,
      z: player.z,
    }
  }
  function dispose() {
    scene.remove(parent)
    phobos?.dispose()
    globe?.dispose()
    moon?.dispose()
    chart?.map.dispose()
    shared.dustMap?.value.dispose()
    shared.lunarDust?.value.dispose()
    const owned = new Set([grit, shared.shadows.value, map])
    scene.traverse((obj) => {
      if (obj.isInstancedMesh) owned.add(obj)
      if (obj.geometry && !obj.isSprite) owned.add(obj.geometry)
      if (obj.material) owned.add(obj.material)
    })
    owned.forEach((item) => item.dispose())
    scene.clear()
  }
  update(0, {})
  function soundFault() {
    const field = echoes?.update(0, player)
    if (!field?.ready) return
    echoes.transmit(player, field.id)
    return echoes.update(0, player)
  }
  return { scene, camera, update, dispose, frost, soundFault }
}
