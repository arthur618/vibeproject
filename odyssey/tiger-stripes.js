import { MathUtils } from 'three'
const { smoothstep: smooth } = MathUtils

// A compressed field of parallel faults, not a topographic reconstruction.
// Use the very same centreline for the rift floor, ice inlay and jet roots.
function axis(north) {
  const s = (north - 118) / 37
  return 16.5 * Math.cos((north - 238) * 0.0218) - 0.5 + 6.6 * Math.exp(-s * s)
}
export const plumes = [
  { name: '冰晶', x: -8, z: -118, height: 65, note: '喷出的水蒸气在真空中迅速膨胀冷却，凝成微小冰晶。' },
  {
    name: '盐粒',
    x: 16,
    z: -238,
    height: 150,
    note: '卡西尼号发现含钠盐的冰粒，为冰壳下存在咸水海洋提供了证据。',
  },
  {
    name: '硅质微粒',
    x: -17,
    z: -382,
    height: 112,
    note: '冰粒中的纳米二氧化硅可能来自温热海水与岩石的作用。',
  },
]
export function jetSources(height) {
  const vents = plumes.slice()
  for (const [stripe, t, h] of [
    [-1, 179, 119],
    [1, 302, 146],
    [-1, 440, 165],
    [1, 510, 99],
    [-2, 310, 134],
    [2, 193, 80],
  ]) {
    vents.push({ x: axis(t) + stripe * 176, z: -t, height: h })
  }
  return vents.map((v) => ({ ...v, y: height(v.x, v.z) }))
}
export function tigerStripes(x, z, n) {
  const delta = x - axis(-z)
  const flank = n(23),
    detail = n(6),
    drift = n(49)
  const fault = Math.abs(delta - 176 * Math.round(delta / 176))
  const d = fault + flank * 7 + detail * 2.6 + drift * 4
  const rib = 1 - Math.abs(flank * 2)
  const end = smooth(d, 13, 28)
  const wall = end * (1 - smooth(d, 31, 63))
  const serration = 1 - Math.abs(n(9) * 2)
  const ridge = 5 + 17 * rib * rib + serration * 7 + 11 * drift + 8 * detail + 11 * n(67)
  const crack = 1 - smooth(fault + 1.8 * detail + 1.4 * flank, 1, 6)
  const shelf = 6 + 16 * n(90) + 5 * flank + 4 * detail
  const base = -16 + 2.6 * drift + 1.3 * detail - 4 * crack
  return base + (shelf + 16) * end + ridge * wall + (3 * serration + detail * 3) * smooth(d, 8, 26)
}

// Frosted ledges, compressed blue ice and a dark split along each fault.
// The crevasse follows the terrain even after a terrain tile is recycled.
export const stripeMaterial = `
  float s=(-wp.z-118.)/37.;
  float axis=16.5*cos((-wp.z-238.)*.0218)-.5+6.6*exp(-s*s);
  float gap=abs(mod(wp.x-axis+88.,176.)-88.+(rock.r-.5)*1.4+(field-.5)*2.4+.22*detail.b);
  float slot=1.-smoothstep(.45,1.8,gap);
  float core=1.-smoothstep(1.,10.,gap);
  vec2 plane=vec2(wp.x*.81+wp.z*.67,wp.y+.23*wp.x-.12*wp.z);
  float fault=texture2D(grit,plane*vec2(.00043,.00018)).r;
  float split=texture2D(grit,(plane+vec2(rock.g*.55,field*3.))*vec2(.0024,.00048)).r;
  float fracture=abs(split+.2*fault-.65);
  float folded=sin(wp.y*.84+wp.z*.12+6.*field+rock.b*.8+fault*9.);
  float layer=smoothstep(.87,.995,folded)*smoothstep(.31,.85,field);
  float frost=smoothstep(.3,.95,N.y+field*.25+detail.r*.11);
  vec3 strataColor=mix(vec3(.012,.061,.14),vec3(.05,.49,.68),.17+rock.r*.5+.2*layer+.12*seam);
  vec3 crust=mix(vec3(.33,.53,.70),vec3(.93,.98,1.),.3+.54*field+.16*grain.r);
  albedo=mix(strataColor,crust,frost*(1.-.95*core))*(.77+.38*rock.r+.16*detail.r);
  albedo=mix(albedo,vec3(.002,.016,.046),slot*.97);
  float lines=abs(fract(wp.x*.42+wp.z*.124+field*3.+rock.r*.46)-.5);
  float vein=(1.-smoothstep(.01,.067,lines))*(1.-smoothstep(24.,104.,length(cameraPosition-wp)));
  albedo*=1.-.47*vein;
  float fringe=(1.-smoothstep(.15,1.7,abs(gap-1.9)))*(1.-slot);
  color=albedo*light*(.5+.5*shadow);
  float shard=smoothstep(.02,.065,fracture);
  float frostLine=1.-smoothstep(.006,.023,abs(fracture-.052));
  float deep=cliff*(1.-.28*field);
  color*=mix(1.,.25+.75*shard,deep);
  color+=vec3(.012,.126,.23)*(.11+deep*.95)*(.23+.91*rock.g)*(.33+.9*fault)*(1.-slot);
  color+=vec3(.12,.32,.43)*frostLine*deep*(.25+field*.5);
  color+=vec3(.12,.26,.35)*smoothstep(.72,.97,grain.r)*near*max(.05,dot(N,sun));
  color+=vec3(.014,.39,.67)*fringe*(.48+.27*jetPower+.22*rock.b);
  color+=vec3(.24,.68,.87)*layer*cliff*(.12+.11*rock.r)*(1.-slot);
`

// Each inlet integrates the local ice flux. A fast skim yields fewer
// grains than a slow pass. A pilot can hover or return to finish a sample.
export function collector(records) {
  const fill = [0, 0, 0]
  function target(state) {
    let best
    for (const [index, site] of plumes.entries()) {
      if (records.has(index)) continue
      const dx = site.x - state.x,
        dz = site.z - state.z
      const distance = Math.hypot(dx, dz)
      if (best && distance >= best.distance) continue
      const error = Math.atan2(dx, -dz) - state.heading
      const bearing = Math.atan2(Math.sin(error), Math.cos(error))
      const angle = Math.round((Math.abs(bearing) * 180) / Math.PI)
      const turn = angle < 8 ? '前方' : (bearing < 0 ? '左' : '右') + angle + '°'
      const power = state.jetPower
      const top = site.height * (0.48 + 0.52 * power) * 0.84
      const rise = state.altitude
      const radius = 10 + Math.min(rise, top) * 0.16
      const density =
        (1 - smooth(distance, radius * 0.33, radius)) *
        smooth(rise, 1, 4) *
        (1 - smooth(rise, top * 0.83, top))
      const guide =
        distance > radius
          ? turn + ' ' + Math.ceil(distance) + ' m'
          : rise >= top
            ? '降低高度'
            : rise < 3
              ? '拉升'
              : '穿越中'
      best = {
        site,
        index,
        distance,
        guide,
        top: Math.floor(top),
        density,
        percent: Math.floor(fill[index] * 100),
      }
    }
    return best
  }
  function sample(state, dt) {
    const hit = target(state)
    if (!hit?.density) return
    const i = hit.index
    fill[i] += dt * hit.density * (3.9 + 1.85 * state.jetPower)
    if (fill[i] < 1) return
    records.add(i)
    return hit.site
  }
  return { target, sample }
}
