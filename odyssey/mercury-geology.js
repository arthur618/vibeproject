import { MathUtils } from 'three'
import { hash } from './surface-terrain.js'

const { smoothstep: smooth, lerp: mix } = MathUtils

// Different size classes overlap. Each secondary and its debris skirt fit
// inside one jittered cell, so a height sample never searches adjacent cells.
function secondary(x, z, span, salt) {
  const j = Math.round(z / span)
  const along = x + span * hash(j, salt)
  const i = Math.round(along / span)
  const r = span * (0.072 + 0.23 * hash(i + salt, j))
  const free = span - 3.2 * r
  const a = along - span * i + free * (hash(i, j + salt) - 0.5)
  const b = z - span * j + free * (hash(i - salt, j) - 0.5)
  const d = (a * a + b * b) / (r * r)
  if (d >= 2.56) return 0
  const rim = smooth(d, 0.55, 0.98) * (1 - smooth(d, 0.98, 2.56))
  return r * (0.31 + 0.69 * hash(i, j - salt)) * (0.124 * rim - 0.3 * Math.max(0, 1 - d))
}

// A short, steep thrust front meets a long, gently tilted back slope.
// Offset lobes divide the cliff into spurs, each shedding its own apron.
function scarp(x, north, n, fault, chips) {
  const advance = x + 22 + 0.0061 * (north - 124) ** 2
  if (advance > 44 || advance < -208) return 0
  const spur = Math.abs(n(15)) * 2
  const toe = advance + 16 * fault + 4 * chips + 8 * spur - 4
  const height = 42 + 17 * n(71) + 14 * fault + 6 * chips + 8 * spur
  const front = 1 - smooth(toe, -13, 4)
  const talus = 1 - smooth(toe, -3, 24)
  const fold = 1 - smooth(-toe, 16, 181)
  return fold * (front * height + talus * (9 + 6 * spur + 4 * chips))
}

export function mercuryHighlands(x, z, n, coarse) {
  const fault = n(29),
    chips = n(8),
    warp = 9 * fault + 4 * chips
  const u = x - 30,
    v = z + 310,
    radius = Math.sqrt(u * u + v * v)
  let h = n(86) * 8 + fault * 4 + chips * 1.9
  const plains = smooth(radius, 111, 162)
  if (plains) {
    const outer = smooth(Math.max(Math.abs(x), Math.abs(z) * 0.61), 151, 296)
    if (outer) {
      const crest = 1 - 2 * Math.abs(n(115))
      const spur = 1 - 2 * Math.abs(n(41))
      h += plains * outer * (32 * crest * crest + 14 * spur * spur + 22 * n(231) + warp)
    }
    h += plains * (scarp(x, -z, n, fault, chips) + secondary(x + warp, z, 154, 112) * outer)
    // A younger, rayed impact east of the thrust front. Its central
    // uplift survives as a cluster of displaced, partly buried blocks.
    const dx = x - 84,
      dz = z + 127
    const d = Math.sqrt(dx * dx + dz * dz) + warp * 0.44
    if (d < 73) {
      const wall = smooth(d, 22, 43)
      const lip = smooth(d, 34, 44) * (1 - smooth(d, 44, 73))
      const peak = Math.max(0, 17 - d * 1.45, 9 - Math.abs(dx + 7) - Math.abs(dz - 4))
      h += peak - 14 * (1 - wall) + (10 + warp * 0.8) * lip
    }
  }
  if (radius < 162) {
    // Inward-slumped terraces sit below a brighter, broken rim. Keep
    // the floor low and gently corrugated all the way to the ice sites.
    const r = radius + warp + 1.7 * n(3)
    const talus = smooth(r, 49, 92)
    const benches = smooth(r, 63, 71) * 7 + smooth(r, 78, 85) * 9
    const rim = smooth(r, 86, 99) * (1 - smooth(r, 99, 154))
    const basin = -31 + talus * 15 + benches + rim * (22 + 17 * fault + 9 * chips)
    h = h * (0.16 + 0.84 * talus) + basin
  }
  const ejecta = 0.16 + 0.84 * smooth(radius, 47, 88)
  h += ejecta * secondary(x, z + warp * 0.52, 78, 508)
  if (!coarse) {
    h += ejecta * (secondary(x + chips, z, 35, 858) + secondary(x, z, 15, 476))
    h += (0.38 + 0.38 * smooth(h, 1, 16)) * (n(3) * 1.6 + n(1.3) * 0.55)
  }
  // Compress the tallest overlapping uplands into the survey range.
  if (h > 67) h = 67 + 20 * (1 - Math.exp((67 - h) / 20))
  // Grade the short approach to the first relic without flattening the
  // flanking crater rims or introducing a vertical seam across the scarp.
  const apron = smooth(Math.abs(x) + Math.max(0, z, -z - 23), 3, 20)
  return mix(0.68 * fault + 0.17 * chips, h, apron)
}

// Use the actual Sun vector for both slope lighting and cast shadows.
// Short rays see the metre grid. Longer rays use the 10 m regional map.
// Both maps wrap in world space, so finish sampling before the edge.
export const mercuryRock = `
  vec3 face=normalize(n);
  vec3 eye=normalize(cameraPosition-wp);
  vec3 albedoHg=mix(low,high,.39+.34*field+.17*(rock.r-.5));
  vec2 fromPit=wp.xz-vec2(30.,-310.);
  float pit=length(fromPit);
  float coldTrap=(1.-smoothstep(52.,91.,pit))* (1.-smoothstep(-22.,4.,wp.y));
  float nearWall=smoothstep(.15,.71,1.-face.y);
  float bedding=texture2D(grit,wp.xz*.00015+.27).r;
  float tiltHg=wp.y+.121*wp.z-.032*wp.x+field*6.+bedding*11.+.85*rock.b+detail.b*.17;
  // Tilted, fragmented bands of bright rock are exposed in the thrust face.
  float shelf=.49+.23*sin(tiltHg*1.3)+.16*sin(tiltHg*2.4+.6)+.12*sin(tiltHg*5.3);
  float vein=smoothstep(.41,.82,shelf+.46*(rock.r-.5)+.51*(field-.5));
  albedoHg=mix(albedoHg,mix(vec3(.135,.134,.131),vec3(.438,.349,.271),vein),nearWall*.78);
  // Fresh ejecta have a different colour from the dark, mature regolith.
  vec2 jet=wp.xz-vec2(84.,-127.);
  float reachHg=max(.01,length(jet));
  float spoke=texture2D(grit,.088*jet/reachHg+rock.rb*.005).r;
  float ejecta=smoothstep(33.,46.,reachHg)*(1.-smoothstep(48.,126.,reachHg+field*14.));
  float crown=1.-smoothstep(0.,32.,abs(pit-99.+11.*(field-.5)));
  albedoHg=mix(albedoHg,vec3(.68,.653,.604),.65*ejecta*spoke*spoke+.32*crown);
  albedoHg*=.65+.36*rock.r+.28*detail.g+.16*grain.b;
  float openSky=smoothstep(.16,.96,shadow);
  #ifdef BOULDER
    albedoHg*=tone*(.36+.78*field);
    N=normalize(face+.42*bump);
  #else
    vec4 pits=texture2D(lunarDust,wp.xz*.011);
    vec4 dents=texture2D(lunarDust,wp.xz*.087+.36);
    vec4 gritHg=texture2D(lunarDust,wp.xz*.62+.83);
    vec2 relief=(pits.rg-.502)+.79*(dents.rg-.502)+.59*(gritHg.rg-.502);
    float coverHg=1.-.88*nearWall;
    N=normalize(face+vec3(relief.x,0.,relief.y)*1.5*coverHg+bump*(.145+.48*nearWall));
    albedoHg*=mix(1.,pits.b*dents.b*gritHg.b*5.64,coverHg);
    openSky*=mix(1.,pits.a*dents.a*gritHg.a,.75*coverHg);
  #endif
  float occluder=-10.;
  float rangeHg=2.;
  if(length(wp.xz-cameraPosition.xz)<80.){
    for(int i=0;i<6;i++){
      vec2 sampleHg=wp.xz+sun.xz*rangeHg;
      float blocker=textureLod(mercuryChart,(sampleHg+.5)/256.,0.).r*127.5-40.;
      occluder=max(occluder,blocker-wp.y-rangeHg*sun.y);
      rangeHg*=1.8;
    }
    openSky*=1.-smoothstep(.28,.91,occluder)*(1.-smoothstep(52.,80.,length(wp.xz-cameraPosition.xz)));
  }
  rangeHg=14.;
  occluder=-10.;
  for(int i=0;i<10;i++){
    vec2 sampleHg=wp.xz+sun.xz*rangeHg;
    float blocker=textureLod(terrainChart,(sampleHg+5.)/2560.,0.).r*127.5-40.;
    occluder=max(occluder,(blocker-wp.y-sun.y*rangeHg)/(.86+.009*rangeHg));
    rangeHg*=1.38;
  }
  openSky*=1.-smoothstep(.48,1.52,occluder);
  // A warm, grazing light and a much dimmer secondary bounce off the
  // surrounding rim. Short-wave scanner return brightens shaded facets.
  float incidence=max(0.,dot(N,sun));
  float emission=max(.15,dot(N,eye));
  float disk=incidence/(incidence+emission);
  float direct=openSky*(2.64*incidence+1.21*disk);
  float dusk=1.-smoothstep(.32,.97,weather.y);
  vec3 beam=mix(vec3(1.,.896,.766),vec3(1.,.561,.291),dusk);
  vec3 bounce=mix(vec3(.064,.078,.117),vec3(.035,.071,.15),coldTrap);
  // The sunlit western scarp bounces a small amount of ochre light
  // into shadow. Directional fill preserves texture on the far wall.
  float reflected=max(0.,dot(N,vec3(-.83,.39,.38)));
  bounce*=.34+.31*N.y+.19*field+.33*incidence;
  bounce+=mix(vec3(.129,.096,.072),vec3(.043,.083,.126),coldTrap)*reflected*reflected;
  bounce+=vec3(.031,.037,.043)*max(0.,dot(N,-sun));
  bounce+=vec3(.038,.113,.197)*mercuryScan*(.23+.77*coldTrap);
  albedoHg*=mix(vec3(1.),vec3(.64,.82,1.),coldTrap);
  color=albedoHg*(beam*direct+bounce*mix(.51+.49*shadow,.85+.15*shadow,coldTrap));
  color=color/(1.+color*.52);
`
