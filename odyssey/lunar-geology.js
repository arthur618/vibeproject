import { MathUtils, RGBAFormat } from 'three'
import { hash } from './surface-terrain.js'

const { smoothstep: smooth } = MathUtils

// Old, slumped walls with a narrow crest and a longer apron of ejecta.
function basin(distance, radius, talus) {
  const d = distance / radius
  if (d >= 1.45) return 0
  const floor = smooth(d, 0.48, 1)
  const bench = smooth(d, 0.62, 0.73) + smooth(d, 0.78, 0.87)
  const lip = smooth(d, 0.81, 1) * (1 - smooth(d, 1, 1.45))
  return radius * ((0.135 + talus) * lip - 0.175 * (1 - floor) - 0.04 * (2 - bench))
}

// Secondary impacts have parabolic floors. Jitter the row and the centres
// independently, keeping even the outer apron within a single cell.
function impacts(x, z, span, salt) {
  const j = Math.round(z / span)
  const row = x + span * hash(j, salt)
  const i = Math.round(row / span)
  const radius = span * (0.115 + 0.168 * hash(i + salt, j))
  const a = row - i * span + (hash(i, j + salt) - 0.5) * (span - 3 * radius)
  const b = z - j * span + (hash(i - salt, j) - 0.5) * (span - 3 * radius)
  const d2 = (a * a + b * b) / (radius * radius)
  if (d2 > 2.25) return 0
  const age = hash(i, j - salt)
  const rim = smooth(d2, 0.57, 1) * (1 - smooth(d2, 1, 2.25))
  return radius * (0.34 + 0.66 * age) * (0.086 * rim - 0.29 * Math.max(0, 1 - d2))
}

export function lunarBasin(x, z, n, coarse) {
  const u = x - 28,
    v = z + 272,
    d = Math.sqrt(u * u + v * v)
  const rock = n(18),
    grit = n(7),
    rubble = rock * 6 + grit * 2
  let h = basin(d + rubble, 103, rock * 0.063)
  if (d < 52) {
    const peak = Math.max(
      45 - 1.43 * d,
      29 - 1.33 * Math.sqrt((u - 18) ** 2 + (v + 7) ** 2),
      25 - 1.1 * Math.sqrt((u + 15) ** 2 + (v - 9) ** 2),
    )
    h += Math.max(0, peak + rubble)
  }
  h += basin(Math.sqrt((x + 145) ** 2 + (z + 223) ** 2) + rubble * 0.55, 56, grit * 0.06)
  h += basin(Math.sqrt((x - 173) ** 2 + (z + 151) ** 2) + rubble * 0.5, 47, rock * 0.1)
  h += basin(Math.sqrt((x + 34) ** 2 + (z + 103) ** 2) + rubble * 0.32, 30, rock * 0.09)

  // The mare opens into fractured massifs on both sides of the basin.
  // Keep their foothills clear of the rim, the camp and the survey track.
  const distance = Math.sqrt(x * x + z * z)
  const flank = Math.abs(x + 0.23 * z + 36 * n(71)) + 0.29 * Math.abs(z)
  const upland = smooth(d, 125, 183) * smooth(Math.max(flank, 0.49 * distance), 109, 238)
  if (upland) {
    const spine = 1 - Math.abs(2 * n(103))
    const ridge = 1 - Math.abs(2 * n(42))
    h += upland * (6 + 29 * spine * spine + 13 * ridge * ridge + 10 * rock + 5 * grit + 25 * n(231))
  }
  h += impacts(x + rubble * 0.48, z, 82, 313) * smooth(d, 67, 115)
  h += n(79) * 6 + rubble * (0.33 + smooth(h, 0, 12))
  if (!coarse) h += impacts(x, z + rubble * 0.18, 32, 715) + impacts(x, z, 15, 82)
  return h
}

// A tileable height field of overlapping impacts. Pack slope, albedo
// and occlusion together so fine pits fade smoothly in the mip chain.
export function regolith(texture, sun) {
  const size = 512,
    length = size * size,
    height = new Float32Array(length),
    brightness = new Float32Array(length),
    pixels = new Uint8ClampedArray(length * 4)
  const index = (x, z) => (x & 511) + ((z & 511) << 9)
  for (let i = 0; i < length; i++) {
    height[i] = (hash(i, 35) - 0.5) * 0.22
    brightness[i] = 0.81 + hash(i, 152) * 0.38
  }
  for (let i = 0; i < 1430; i++) {
    const r = 1.12 + 30 / Math.sqrt(1 + i * 0.36),
      x = hash(i, 398) * size,
      z = hash(i, 157) * size,
      fresh = 0.17 + 0.76 * hash(i, 392),
      edge = 1.54 * r
    for (let b = Math.floor(z - edge); b <= z + edge; b++)
      for (let a = Math.floor(x - edge); a <= x + edge; a++) {
        const k = index(a, b)
        const d = Math.sqrt((a - x) ** 2 + (b - z) ** 2) / r + (brightness[k] - 1) * 0.13
        if (d > 1.54) continue
        const rim = smooth(d, 0.75, 1) * (1 - smooth(d, 1, 1.54))
        const bowl = Math.max(0, 1 - d * d)
        height[k] += r * fresh * (0.09 * rim - 0.29 * bowl)
        brightness[k] += fresh * (0.36 * rim - 0.24 * bowl)
      }
  }
  const reach = [1, 2, 4, 7, 11, 17, 26, 38]
  const major = Math.max(Math.abs(sun.x), Math.abs(sun.z))
  const offsets = reach.map((d) => [
    Math.round((d * sun.x) / major),
    Math.round((d * sun.z) / major),
    (d * sun.y) / major,
  ])
  for (let z = 0; z < size; z++)
    for (let x = 0; x < size; x++) {
      const k = index(x, z)
      const dx = height[index(x - 1, z)] - height[index(x + 1, z)]
      const dz = height[index(x, z - 1)] - height[index(x, z + 1)]
      let blocked = 0
      if (height[k] < -0.12)
        for (let i = 0; i < offsets.length; i++) {
          const p = offsets[i]
          blocked = Math.max(blocked, height[index(x + p[0], z + p[1])] - height[k] - p[2])
        }
      pixels[4 * k] = 128 + dx * 79
      pixels[4 * k + 1] = 128 + dz * 79
      pixels[4 * k + 2] = brightness[k] * 143
      pixels[4 * k + 3] = 255 * (1 - smooth(blocked, 0.03, 0.38))
    }
  return texture(new Uint8Array(pixels.buffer), size, RGBAFormat)
}

export const lunarRock = `
  vec3 surface=normalize(n);
  float sideLight=smoothstep(1.,1.38,weather.y);
  float earthshine=1.-smoothstep(.42,1.,weather.y);
  vec3 lightDir=normalize(sun*vec3(1.,1.-.42*sideLight,1.));
  vec3 tint=mix(vec3(1.,.978,.934),vec3(1.,.728,.485),sideLight);
  tint=mix(tint,vec3(.32,.53,.94),earthshine);
  // Mare basalt is darker than the freshly exposed walls and central peak.
  float relief=smoothstep(-17.,9.,wp.y+rock.r*6.);
  float soil=.228+.077*relief+.054*cliff+.086*(field-.5);
  soil*=.79+.22*detail.r+.13*rock.r+.07*grain.b;
  float sunlit=smoothstep(.11,.99,shadow);
  // Streaks of fresh ejecta radiate out of the youngest basin. Vary
  // brightness and reach with direction to break up the bright apron.
  vec2 offset=wp.xz-vec2(28.,-272.);
  float radius=max(.1,length(offset));
  vec2 ray=offset/radius;
  float ejecta=texture2D(grit,ray*.074+.02*rock.xz).r;
  soil*=1.+.45*ejecta*ejecta*smoothstep(73.,99.,radius)
          *(1.-smoothstep(105.,198.,radius+24.*rock.g));
  #if !defined(BOULDER) && !defined(OUTCROP)
    vec4 pits=texture2D(lunarDust,wp.xz*.014);
    vec4 dents=texture2D(lunarDust,wp.xz*.122+.31);
    vec4 sand=texture2D(lunarDust,wp.xz*.86+.77);
    vec2 gradient=(pits.rg-.502)+(dents.rg-.502)*.81+(sand.rg-.502)*.67;
    float weathering=(1.-.72*cliff)*(.83+.23*field);
    N=normalize(surface+vec3(gradient.x,0.,gradient.y)*1.52*weathering+
                vec3(grain.g-.5,0.,detail.g-.5)*.25+bump*(.13+.38*cliff));
    soil*=pits.b*dents.b*sand.b*5.67;
    sunlit*=mix(1.,pits.a*dents.a*sand.a,weathering);
  #else
    N=normalize(surface+.51*bump);
    soil*=tone*(.25+.63*detail.r+.46*grain.r+.15*rock.g);
  #endif
  // Sample the moving height chart up-sun to cast the peak and rim
  // across the floor. Ignore the first few metres of coarse-grid error.
  float blocker=-20.;
  float reach=14.;
  for(int i=0;i<8;i++){
    vec2 uv=(wp.xz+lightDir.xz*reach+5.)/2560.;
    float elevation=textureLod(terrainChart,uv,0.).r*127.5-40.;
    blocker=max(blocker,elevation-lightDir.y*reach-wp.y);
    reach*=1.48;
  }
  sunlit*=1.-smoothstep(.28,1.85,blocker);
  // A diffuse lunar disc function softens the falloff towards grazing
  // views. Earthlight is deliberately much weaker than direct sunlight.
  float incidence=max(0.,dot(N,lightDir));
  float emission=max(.12,dot(N,normalize(cameraPosition-wp)));
  float disc=incidence/(incidence+emission);
  float direct=(1.78*incidence+.69*disc)*sunlit;
  vec3 ambient=vec3(.048,.057,.076)*(.45+.55*N.y);
  ambient+=vec3(.026,.029,.035)*smoothstep(-.1,.8,dot(N,-sun));
  color=soil*(ambient+tint*direct*mix(1.,.53,earthshine));
  color=color/(1.+color*.48);
`
