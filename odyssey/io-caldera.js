// Local, compressed interpretation of volcanic terrain on Io. Positions in
// metres. The tall central fountain and two satellites share one lava datum.
import { MathUtils } from 'three'
const { smoothstep: smooth } = MathUtils

export const ioSites = [
  {
    name: '熔岩河',
    x: -9,
    z: -128,
    radius: 24,
    min: 3,
    max: 16,
    note: '漂动的暗色表壳开裂，裂缝露出下方白热的熔岩。',
  },
  {
    name: '喷发柱',
    x: 26,
    z: -257,
    radius: 27,
    min: 28,
    max: 70,
    note: '木星与其他卫星引起潮汐形变，持续为木卫一内部供热。',
  },
  {
    name: '蓝羽流',
    x: 153,
    z: -400,
    radius: 39,
    min: 63,
    max: 113,
    note: '在极稀薄的大气中，喷出的物质沿弧线回落，形成伞状羽流。',
  },
]

export function ioSurvey(state, recorded) {
  let next,
    range = Infinity
  for (const [i, vent] of ioSites.entries()) {
    if (recorded.has(i)) continue
    const dx = vent.x - state.x,
      dz = vent.z - state.z
    const d = Math.hypot(dx, dz)
    if (d >= range) continue
    const steer = Math.atan2(dx, -dz) - state.heading
    const bearing = Math.atan2(Math.sin(steer), Math.cos(steer))
    const over = d <= vent.radius
    const height = state.altitude
    const inside = over && height >= vent.min && height <= vent.max
    const turn =
      Math.abs(bearing) < 0.14
        ? '前方'
        : (bearing < 0 ? '左' : '右') + Math.round((Math.abs(bearing) * 180) / Math.PI) + '°'
    next = {
      index: i,
      site: vent,
      inside,
      guide: over
        ? inside
          ? '正在采集'
          : height < vent.min
            ? '上升'
            : '下降'
        : turn + ' · ' + Math.ceil(d) + ' m',
    }
    range = d
  }
  return next
}

// Eroded caldera with a low spillway to the south. The coast is a contour of
// the same height field used for flight, including the distant overview.
export function patera(x, z, n) {
  const t = -z
  const a = n(39),
    b = n(15),
    c = n(5)
  const rubble = 12 * a + 6 * b + 2 * c
  const dx = x - 26,
    dz = t - 257
  const rim = Math.hypot(dx * 0.88, dz) - 83 + rubble * 1.53
  const fork = Math.min(Math.hypot(x + 175, t - 365), Math.hypot(x - 153, t - 400)) - 44 + rubble
  const distance = Math.min(rim, fork)
  const river = Math.abs(x + 9 - 15 * Math.sin((t - 128) / 44)) - 11 + 4 * b + 2 * c + Math.max(0, t - 215)
  const branch =
    Math.abs(t - 295 - 0.52 * x - 12 * Math.sin(x / 41)) - 7 + 6 * b + 2 * c + Math.max(0, Math.abs(x) - 159)
  const gap = Math.min(branch, river)
  const bed = Math.min(gap, distance)
  const apron = smooth(bed, -7, 6)
  const bluff = smooth(distance, -1, 18) * (1 - smooth(distance, 21, 64)) * smooth(gap, 0, 29)
  const crest = 1 - 2 * Math.abs(n(61))
  const summit = 1 - 2 * Math.abs(b)
  const cliffs = 10 + crest * crest * 26 + summit * 11 + rubble
  const spine = Math.max(
    0,
    61 - Math.abs(x + 106 + 0.32 * (t - 211)) * 0.86 - Math.abs(t - 211) * 0.55,
    66 - Math.abs(x - 131 - 0.44 * (t - 196)) - Math.abs(t - 196) * 0.79,
  )
  let h = -8 + apron * (12 + 2 * b + 1.7 * c + 3 * a) + bluff * cliffs
  h += smooth(bed, 5, 37) * (spine + 4 * summit + 10 * a)
  h += smooth(bed, 14, 95) * (12 + 42 * crest * crest + 17 * n(117) + 16 * b + 7 * c)
  // Fractured island in the west of the lake, leaving the jet clear.
  const island = Math.hypot((x + 28) * 1.49, t - 271) - 24 + 5 * b + 3 * c
  return Math.max(h, -9 + (1 - smooth(island, -8, 3)) * (20 + 8 * b + 4 * c))
}

// Distorted cooling plates advect slowly, while brighter currents run under
// the seams. Pixel derivatives keep individual cracks from sparkling aloft.
export const lavaField = `
  uniform float eruption;
  float plates(vec2 p){
    vec2 cell=floor(p), f=fract(p);
    float first=8.,second=8.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
      vec2 o=vec2(float(i),float(j));
      vec3 q=fract((cell+o).xyx*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      vec2 seed=fract((q.xx+q.yz)*q.zy);
      vec2 v=o+.13+.74*seed-f;
      float d=dot(v,v);
      second=min(second,max(first,d));
      first=min(first,d);
    }
    return sqrt(second)-sqrt(first);
  }
  vec3 molten(vec2 p){
    float range=length(p-vec2(26.,-257.));
    float jet=min(length(p-vec2(-175.,-365.)),length(p-vec2(153.,-400.)));
    float source=min(range,jet*1.8);
    float current=1.-smoothstep(-215.,-80.,p.y);
    vec2 q=p+vec2(.12,-.25-current*.44)*time;
    vec3 wave=texture2D(grit,q*.00025+time*vec2(.00013,.00003)).rgb;
    vec3 stream=texture2D(grit,(q+wave.xy*3.)*.0012).rgb;
    vec3 shards=texture2D(grit,p*.0063+wave.gb*.002).rgb;
    vec2 st=q*.099+(wave.rb-.5)*.74+(stream.rg-.5)*.124+(shards.xy-.5)*.031;
    float gap=plates(st);
    float spread=min(.22,.38*fwidth(gap));
    float burn=clamp(.58+.54*(wave.r-.5)+.44*(stream.r-.5)+.22*sin(time*.92-source*.22)+.21*eruption,0.,1.);
    float seam=1.-smoothstep(.007,.02+spread+.09*burn*burn,gap);
    float broad=exp(-gap*7.);
    float splits=exp(-abs(stream.x+.26*shards.g-.64)*51.);
    float pulse=1.-smoothstep(6.,19.+19.*eruption,source);
    float hot=clamp(seam*.79+splits*.22+broad*.25+pulse*(.75+.28*wave.b),0.,1.)*burn;
    vec3 basalt=vec3(.033,.023,.032)*(.44+shards.r*.72+wave.g*.7);
    vec3 c=basalt+vec3(.48,.022,.001)*(broad+splits*.21)*burn;
    c+=vec3(4.4,.38,.009)*hot*hot+vec3(2.,2.,.56)*pow(hot,6.);
    c+=vec3(1.,.16,.013)*pulse*(.64+stream.b)*(.6+eruption);
    return c;
  }
`
