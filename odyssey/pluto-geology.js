import * as THREE from 'three'

const { smoothstep: smooth } = THREE.MathUtils

// Scaled model of the gently domed nitrogen convection cells. Keep the same
// 128-cell lattice in the shader so even sub-metre seams follow the troughs
// when the mesh simplifies at altitude. All integer products fit a GLSL float.
const centres = new Float32Array(128 * 128 * 2)
for (let j = 0; j < 128; j++)
  for (let i = 0; i < 128; i++) {
    const k = (i + j * 128) * 2
    const a = (i * 73 + j * 31) & 127
    const b = (i * 19 + j * 69) & 127
    centres[k] = 0.19 + 0.62 * (((a * a * 12 + a * 37 + b * 11 + 61) & 127) / 128)
    centres[k + 1] = 0.19 + 0.62 * (((b * b * 6 + b * 29 + a * 17 + 23) & 127) / 128)
  }

export function cellMargin(x, z) {
  const u = (x + 7 * Math.sin(z * 0.025) + 1.3 * Math.sin((x + z) * 0.09)) / 54 + 0.41
  const v = (z + 5 * Math.sin(x * 0.034) + 1.7 * Math.sin((x - z) * 0.08)) / 49 + 0.57
  const a = Math.floor(u),
    b = Math.floor(v)
  let first = 8,
    second = 8
  for (let j = b - 1; j <= b + 1; j++)
    for (let i = a - 1; i <= a + 1; i++) {
      const k = ((i & 127) + (j & 127) * 128) * 2
      const d = (i + centres[k] - u) ** 2 + (j + centres[k + 1] - v) ** 2
      second = Math.min(second, Math.max(first, d))
      first = Math.min(first, d)
    }
  return 26 * (Math.sqrt(second) - Math.sqrt(first))
}

// A fractured mountain front flanks an ice stream. The peaks have planar
// sides and an oblique crest, interrupted by younger secondary ridges.
// [east, north, half-width, half-length, summit, shear]
const mountains = [
  [-147, 218, 63, 86, 94, 0.27],
  [-82, 258, 39, 53, 31, -0.29],
  [-116, 146, 73, 92, 63, 0.23],
  [-242, 298, 101, 155, 134, -0.37],
  [118, 283, 62, 90, 111, -0.23],
  [94, 237, 41, 59, 61, 0.33],
  [157, 203, 78, 126, 87, 0.4],
  [105, 130, 57, 56, 48, 0.46],
  [-85, 382, 61, 99, 55, -0.13],
  [-141, 510, 117, 113, 82, -0.3],
  [134, 452, 84, 109, 117, 0.27],
  [109, 397, 50, 84, 71, -0.06],
  [193, 399, 100, 110, 93, -0.07],
  [268, 297, 113, 112, 132, 0.28],
]

export function sputnik(x, z, n, coarse) {
  const warp = n(36),
    rib = n(13),
    grit = coarse ? 0 : n(4)
  const apron = smooth(x * x + z * z, 10 ** 2, 59 ** 2)
  const d = cellMargin(x, z)
  const trough = 1 - smooth(d, 0, 4.4)
  const plain =
    (0.52 + 0.48 * apron) *
    (warp * 1.5 + rib * 0.74 + grit * 0.28 + smooth(d, 0, 18) * 1.35 - trough * (1.5 + warp + apron))
  if (!apron) return plain
  const ridge = 1 - Math.abs(rib * 2 + grit * 0.5)
  const fault = n(57)
  const east = x + 20 * warp + 7 * rib + 2.5 * grit
  const north = -z + 18 * fault + 6 * rib
  let block = 0
  for (let k = 0; k < mountains.length; k++) {
    const m = mountains[k]
    const v = north - m[1]
    if (Math.abs(v) > m[3]) continue
    const u = Math.abs(east - m[0] - m[5] * v) / m[2]
    if (u > 1) continue
    const w = Math.abs(v) / m[3]
    const slope = Math.max(u, w, 0.84 * (u + w))
    block = Math.max(block, m[4] * Math.min(1.15 * (1 - slope), 1 - 0.49 * slope))
  }
  // Continue into distant, untiled ice massifs outside the named valley.
  const outer = smooth(x * x + (z + 203) ** 2, 261 ** 2, 430 ** 2)
  const massif = 1 - 2 * Math.abs(n(126))
  block = Math.max(block, outer * (96 * massif ** 3 + 62 * fault + warp * 28))
  // The glacier continues into the distance. A low far rim leaves an
  // open sightline along its axis from the landing site.
  const outlet = smooth(north, 510, 668) * (1 - smooth(Math.abs(east), 175, 303))
  const relief =
    (block + smooth(block, 0, 32) * (ridge * ridge * 13 + fault * 11 + grit * 8)) * (1 - 0.78 * outlet)
  return plain + Math.max(0, relief) * apron
}

// Rafts of lower-density water ice lodged along the cell margins. Pieces
// in a cluster share a fracture direction but have rolled independently.
// Each broken edge is carried from the submerged skirt to the tilted lid.
export function floatingBlocks(sweep, height, obstacles) {
  const blocks = [
    // east, north, length and width radii, height, strike
    [-28, 35, 11, 7, 8, 0.3],
    [-19, 30, 5, 4, 3, 0.56],
    [-37, 41, 8, 4, 13, 0.42],
    [-43, 39, 10, 8, 7, -0.35],
    [41, 32, 13, 6, 6, -0.14],
    [32, 33, 6, 4, 3, -0.39],
    [21, 36, 5, 3, 2, 0.3],
    [52, 37, 8, 5, 12, -0.45],
    [30, 80, 9, 6, 6, -0.46],
    [36, 83, 13, 9, 18, -0.42],
    [39, 74, 7, 4, 5, -0.61],
    [-18, 78, 8, 5, 5, 0.17],
    [-30, 78, 11, 5, 14, 0.44],
    [-32, 90, 14, 6, 9, -0.17],
    [-10, 139, 9, 6, 8, -0.48],
    [-23, 143, 11, 9, 19, -0.37],
    [-17, 157, 10, 6, 9, -0.96],
    [43, 183, 6, 7, 9, 0.39],
    [55, 188, 13, 8, 17, 0.44],
    [-10, 211, 11, 8, 17, -0.65],
    [-21, 223, 15, 11, 29, -0.89],
    [-9, 228, 10, 5, 9, -0.52],
    [44, 273, 12, 8, 17, 0.81],
    [34, 267, 6, 4, 8, 0.56],
    [14, 327, 14, 9, 18, 0.44],
    [7, 319, 7, 4, 10, 0.41],
    [29, 342, 16, 9, 21, -0.63],
    [49, 349, 14, 11, 15, 0.67],
  ]
  const profile = [-0.54, 0.18, 0.79, 0.95, 1, 1.03]
  for (const [x, north, length, width, h, yaw] of blocks) {
    const z = -north
    const base = height(x, z)
    const cy = Math.cos(yaw),
      sy = Math.sin(yaw)
    const hull = Array.from({ length: 16 }, (_, i) => ({
      nx: Math.cos((Math.PI * i) / 8),
      nz: Math.sin((Math.PI * i) / 8),
      limit: 0,
    }))
    const block = { x, z, r: width, h, hull, top: -Infinity, floe: true }
    const tilt = Math.sin(0.8 * x + z) * 0.37
    sweep(profile.length - 1, 10, (t, c, s) => {
      const u = profile[Math.round(t * (profile.length - 1))]
      const corner = 1.02 + 0.16 * (1 - Math.abs(c * c - s * s))
      const chip = Math.sin(x + s * 15 + c * 18)
      const w = t === 1 ? 0 : corner * (1.12 - 0.23 * u + 0.19 * chip - 0.18 * smooth(u, 0.93, 1))
      const a = length * (c * w + tilt * u)
      const b = width * s * w
      const px = x + cy * a - sy * b
      const pz = z + sy * a + cy * b
      const crown = w * (0.29 * c * Math.cos(x) + 0.24 * s * Math.sin(z) + 0.07 * chip)
      const y = u < 0 ? Math.min(base + u * h, height(px, pz) - 3) : base + h * (u + crown)
      for (const e of hull) e.limit = Math.max(e.limit, (px - x) * e.nx + (pz - z) * e.nz + 0.34)
      block.top = Math.max(block.top, y)
      return [px, y, pz]
    })
    obstacles.push(block)
  }
}

export const plutoIce = `
  vec3 face=normalize(n);
  vec3 px=dFdx(wp), py=dFdy(wp);
  #ifdef OUTCROP
    face=normalize(mix(face,normalize(cross(px,py)),.81));
  #endif
  float broad=texture2D(grit,wp.xz*.000092).r;
  float margin=20.;
  float ridge=1.;
  #if !defined(OUTCROP) && !defined(BOULDER)
    ridge=smoothstep(2.7,8.,wp.y+1.7*(field-.5));
    // Match cellMargin(). Compare squared distances before taking roots.
    vec2 cell=(wp.xz+vec2(7.,5.)*sin(wp.zx*vec2(.025,.034))
      +vec2(1.3,1.7)*sin(vec2(wp.x+wp.z,wp.x-wp.z)*vec2(.09,.08)))
      /vec2(54.,49.)+vec2(.41,.57);
    vec2 best=vec2(8.);
    for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
      vec2 index=vec2(float(i),float(j));
      vec2 uv=mod(floor(cell)+index,128.);
      vec2 ab=mod(mat2(73.,19.,31.,69.)*uv,128.);
      vec2 delta=fract((ab*ab*vec2(12.,6.)+ab*vec2(37.,29.)+ab.yx*vec2(11.,17.)+vec2(61.,23.))/128.);
      vec2 local=index+.19+.62*delta-fract(cell);
      float d=dot(local,local);
      best=vec2(min(best.x,d),min(best.y,max(best.x,d)));
    }
    margin=26.*(sqrt(best.y)-sqrt(best.x));
  #endif
  // Decorate the low seam with dark inclusions, an undercut, and an
  // upturned frost rim. More recent ice surges have erased parts of it.
  float e=margin+.76*(field-.5)+.27*(rock.r-.5)+.07*(detail.r-.5);
  float trough=(1.-smoothstep(.1,3.6,e))*(1.-ridge);
  float line=1.-smoothstep(.15,.99+field*1.12,e);
  float white=1.-smoothstep(.14,.9,abs(e-2.38));
  float vein=1.-smoothstep(.011,.08,abs(field+.16*rock.r+.05*detail.r-.5));
  float pits=1.-smoothstep(.12,.32,rock.r+.16*detail.r);
  float flow=wp.x*1.48+wp.z*.42+broad*18.+field*3.4+rock.r*.23;
  float flute=sin(flow+.72*sin(flow))*(1.-smoothstep(.26,1.93,fwidth(flow)));
  float crust=smoothstep(.23,.73,.38*broad+.43*field+.16*rock.r+.05*flute);
  vec3 snow=mix(vec3(.54,.49,.47),vec3(.91,.96,1.),crust);
  snow=mix(snow,vec3(.047,.13,.21),trough*.97);
  snow=mix(snow,mix(vec3(.013,.019,.067),vec3(.21,.075,.046),broad),line*.93);
  snow+=white*vec3(.25,.31,.36);
  snow*=1.+.052*flute-.18*pits-.17*vein;
  // Water ice with rusty tholin-rich talus, broken through by brighter
  // bedding and a methane frost veneer on the upward-facing shelves.
  float depth=wp.y+.29*wp.x-.14*wp.z+7.*broad+2.*field+.43*rock.r+.075*detail.r;
  float bands=sin(.63*depth)+.41*sin(1.56*depth)+.15*sin(4.1*depth);
  float joint=1.-smoothstep(.024,.25,abs(bands-.24));
  float frost=smoothstep(.64,.96,face.y+.32*(field-.5)+.17*(rock.r-.5)+.13*sin(.6*depth));
  float oxide=smoothstep(.3,.76,broad*.43+field*.56+.034*bands+.083*rock.r);
  #if defined(OUTCROP) || defined(BOULDER)
    oxide*=.31;
    frost=smoothstep(.27,.84,face.y+.38*(field-.5));
  #endif
  vec3 core=mix(vec3(.064,.144,.234),vec3(.27,.44,.51),field);
  core=mix(core,vec3(.39,.116,.061)*(.4+rock.r),oxide);
  core=mix(core,vec3(.86,.89,.95),frost);
  core*=.89+.115*bands+.15*joint-.43*vein;
  albedo=mix(snow,core,ridge)*tone*(.6+.39*rock.r+.31*detail.r+.12*grain.r);
  float relief=mix(.023*flute-.034*pits-.044*line,.015*joint-.042*vein,ridge);
  relief+=.022*rock.r+.009*detail.r;
  vec3 u=cross(py,face), v=cross(face,px);
  float det=dot(u,px);
  vec3 slope=(dFdx(relief)*u+dFdy(relief)*v)*sign(det)/max(.000001,abs(det));
  N=normalize(face-slope*near+bump*(.17+.21*ridge));
  float glacierShade=0.;
  for(int i=1;i<=9;i++){
    float t=float(i)*(10.+float(i)*2.38);
    vec3 p=wp+sun*t;
    glacierShade=max(glacierShade,smoothstep(1.3,5.+t*.029,elevation(p.xz)-p.y));
  }
  float contact=.33+.67*shadow;
  shadow*=1.-.96*glacierShade;
  vec3 bounce=vec3(.176,.25,.44)*(.61+.39*N.y);
  vec3 direct=vec3(1.,.75,.54)*2.47*max(0.,dot(N,sun))*shadow;
  float scatter=pow(1.-abs(dot(face,normalize(wp-cameraPosition))),3.);
  color=albedo*(bounce+direct)*contact*(1.-.32*trough);
  color+=vec3(.018,.068,.098)*scatter*ridge*(1.-oxide);
  color*=mix(vec3(.21,.32,.69),vec3(1.),weather.y);
`
