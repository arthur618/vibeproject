import * as THREE from 'three'

const { lerp: mix, smoothstep: smooth } = THREE.MathUtils

// Keep the fork, camp and arch on the same height field as the flight path.
// The two channels meet between eroding caprock and a standing tableland.
export function marsChasm(x, z, n) {
  const meander = 48 * Math.sin((z + 60) / 61) * smooth(-z, 65, 135)
  const tributary = x - 121 - Math.sin((z + 176) / 42) * 54
  const banks = Math.min(Math.abs(x - meander), Math.abs(tributary) + 8)
  const warp = n(49),
    rock = n(15),
    grit = n(5)
  const cut = banks + warp * 18 + rock * 6 + grit * 1.7
  // Asymmetric cross-wind dunes break up where a rock fan meets the floor.
  const wave = x * 0.39 + z * 0.14 + warp * 5 + rock * 2.9
  const sand = (1 - smooth(cut, 15, 33)) * (0.8 + warp) * Math.sin(wave + 0.64 * Math.sin(wave))
  const floor = sand - 8 * (1 - smooth(cut, 11, 32))
  if (banks < 13) return floor

  // Short ribs project into the canyon. Each bed retreats a different
  // distance, leaving talus fans and exposed spurs below the hard upper cap.
  const rib = 1 - Math.abs(rock * 2 + grit * 0.52)
  const toe = cut + smooth(banks, 16, 30) * (8 * rib * rib + grit * 4)
  const face = toe + n(27) * 12
  const cap = face + warp * 14 + rib * 8
  const spur = smooth(n(37) + 0.23 * rock, -0.14, 0.28)
  const wall =
    (10 + rib * 5) * smooth(toe, 26, 41) +
    (14 + 13 * spur) * smooth(face, 41, 50) +
    (17 + 8 * rib) * smooth(cap, 60, 71) +
    (8 + 17 * spur) * smooth(cap + 17 * spur, 79, 88)
  const plateau = n(101) + 0.23 * n(34)
  const exterior = 15 + 26 * smooth(plateau, -0.27, -0.1) + 30 * smooth(plateau, 0.01, 0.16)
  const fracture = smooth(toe, 28, 62) * (warp * 11 + rock * 6 + grit * 5)
  // Compress only the highest peaks into the half-metre horizon chart.
  const h = mix(wall, exterior, smooth(banks, 81, 178)) + fracture
  return floor + h - 0.74 * Math.max(0, h - 79)
}

// Inserted after the shared terrain shader has sampled world-space rock,
// grit and fine detail. The same beds continue through the arch supports.
export const martianRock = `
  vec3 face=normalize(n);
  float exposure=smoothstep(.09,.53,1.-face.y+.13*(field-.5));
  #if defined(OUTCROP) || defined(BOULDER)
    exposure=1.;
  #endif
  // Differential erosion leaves iron-rich ledges, pale fractured rims and
  // dark, recessed beds. Tilt the sequence gently across the whole basin.
  float weathering=texture2D(grit,wp.xz*.00023).r;
  float depth=wp.y+.031*wp.x+.014*wp.z+2.4*weathering+1.43*field+.24*rock.r+.047*detail.r;
  float unit=sin(depth*.55)+.44*sin(depth*1.27)+.26*sin(depth*2.73);
  float crust=smoothstep(-.41,.49,unit+.34*(field-.5));
  float lamina=sin(depth*6.1+.7*sin(depth*2.31));
  float rim=1.-smoothstep(.05,.32,abs(unit-.46));
  vec2 axis=vec2(wp.x*.78+wp.z*.63,wp.y*.16);
  float joint=texture2D(grit,axis*.0017+.00045*field).r;
  float crack=1.-smoothstep(.014,.104,abs(joint+.14*rock.b-.43));
  vec3 oxide=mix(vec3(.158,.036,.026),vec3(.59,.156,.059),crust);
  oxide=mix(oxide,vec3(.83,.414,.207),rim*(.23+.5*weathering));
  oxide*=.42+.51*field+.46*joint+.26*rock.r+.093*lamina*(1.-smoothstep(.17,.63,fwidth(depth)))-.29*crack;
  #ifdef BOULDER
    oxide=mix(oxide,vec3(.12,.06,.045),.42);
  #endif
  // Fan-shaped drifts and ripples visible only below their Nyquist limit.
  float wave=wp.x*11.+wp.z*3.6+field*14.+weathering*38.+rock.r*1.3;
  float ripple=sin(wave+.54*sin(wave));
  vec3 sand=mix(vec3(.36,.098,.044),vec3(.89,.431,.172),smoothstep(.17,.89,field));
  sand*=.92+.12*ripple*(1.-smoothstep(.85,3.,fwidth(wave)))+.17*rock.g;
  albedo=mix(sand,oxide,exposure)*tone*(.58+.27*detail.r+.23*grain.r+.31*rock.r);
  // Convert bed relief to a normal using a screen-space surface gradient.
  float relief=mix(.008*ripple,.068*crust+.018*rim-.032*crack+.012*lamina,exposure);
  relief+=.025*rock.r+.006*detail.r;
  vec3 dx=dFdx(wp), dz=dFdy(wp);
  vec3 u=cross(dz,face), v=cross(face,dx);
  float det=dot(u,dx);
  vec3 slope=(dFdx(relief)*u+dFdy(relief)*v)*sign(det)/max(.000001,abs(det));
  N=normalize(face-slope+bump*.26);
  // Trace the sun across the streamed height map, widening the shadow
  // edge with distance. Local rock shadows still use the fine contact map.
  float shade=0.;
  for(int i=1;i<=8;i++){
    float t=float(i)*(11.+float(i)*2.);
    vec3 p=wp+sun*t;
    shade=max(shade,smoothstep(.7,4.+t*.033,elevation(p.xz)-p.y));
  }
  float contact=.46+.54*shadow;
  shadow*=1.-.91*shade*(1.-.8*weather.x);
  vec3 skyFill=vec3(.182,.225,.36)*(.63+.37*N.y);
  vec3 bounce=vec3(.19,.128,.081)*(.48+.52*max(0.,-dot(N,sun)));
  vec3 direct=vec3(1.,.87,.69)*2.18*max(0.,dot(N,sun))*shadow;
  color=albedo*(skyFill+bounce+direct)*(.85+.15*shadow)*contact*(1.-.54*weather.x);
  #if !defined(BOULDER) && !defined(OUTCROP)
    // Thin ribbons of saltating sand stream east, parallel to the particle wind.
    vec2 drift=vec2(wp.x,wp.z-.12*wp.x);
    float trail=texture2D(grit,(drift-vec2(8.,0.)*time)*vec2(.00029,.0042)).r;
    float veil=texture2D(grit,(drift-vec2(4.7,0.)*time)*vec2(.00015,.00084)).r;
    float streak=smoothstep(.58,.89,mix(trail,veil,.39))*(1.-exposure);
    color+=vec3(.86,.48,.23)*streak*(.074+.39*weather.x)*(.45+.55*shadow);
  #endif
`
