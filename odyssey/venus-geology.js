import * as THREE from 'three'

const { smoothstep: smooth } = THREE.MathUtils

// A squat, steep-sided lava dome with a collapsed roof. Short folds follow
// the advancing front, then give way to radial fractures on the old lid.
function dome(dx, dz, radius, rise, warp, grain) {
  const r2 = dx * dx + dz * dz
  if (r2 > 2.25 * radius * radius) return 0
  const d = Math.sqrt(r2) / radius
  const a = Math.atan2(dx, dz)
  const rim = d + smooth(d, 0.14, 0.85) * (0.13 * warp + 0.04 * Math.sin(3 * a) + 0.092 * grain)
  const split = Math.abs(Math.sin(4 * a + Math.sin(3 * a) + 3.4 * warp + 0.47 * grain))
  const crack = (1 - smooth(split, 0.02, 0.36)) * smooth(d, 0.26, 0.66)
  const lid = 0.86 + 0.08 * smooth(rim, 0.56, 0.81) - 0.48 * (1 - smooth(d + 0.06 * grain, 0.15, 0.41))
  const toe = 0.17 * (1 - smooth(rim, 0.94, 1.36))
  const folds = 0.026 * Math.sin(22 * rim + grain) * smooth(d, 0.17, 0.35)
  return rise * (toe + (lid - 0.17 + folds - crack * 0.066) * (1 - smooth(rim, 0.71, 1.09)))
}

// Local metres, +z south. Keep the two low passes west of the principal
// dome navigable. Beyond the dome field the tesserae continue indefinitely.
export function venusPlains(x, z, n, coarse) {
  const warp = n(51),
    rock = n(14),
    grit = coarse ? 0 : n(4)
  const d = x - 30,
    v = z + 240
  const outer = smooth(x * x + (z + 189) ** 2, 158 ** 2, 290 ** 2)
  const camp = smooth(x * x + z * z, 74 ** 2, 118 ** 2)
  let relief = 0
  if (outer && camp) {
    // Two generations of shortening, with ragged, interlocking scarps.
    const fault = Math.abs(Math.sin(x * 0.037 + z * 0.012 + 2.8 * warp))
    const cross = Math.abs(Math.sin(z * 0.054 - x * 0.019 + 1.6 * warp + rock))
    const ridge = 1 - smooth(Math.min(fault, cross + 0.24), 0.09, 0.94)
    relief = outer * camp * (11 + 38 * smooth(n(102), -0.2, 0.27) + ridge * (13 + 11 * rock) + 9 * warp)
  }
  const volcanic = Math.max(
    dome(d, v, 80, 58, warp, rock),
    dome(x + 111, z + 147, 58, 45, warp, rock),
    dome(x - 60, z + 106, 46, 27, warp, rock),
    dome(x + 102, z + 321, 53, 33, warp, rock),
    dome(x + 7, z + 445, 106, 69, warp, rock),
  )
  // Cooled wrinkles on the lower plain and around the landing site.
  const apron = smooth(Math.abs(x) + Math.max(0, z, -z - 23), 1, 15)
  const wave = 0.26 * x + 0.39 * z + 7.4 * warp + 3.1 * rock
  const flow = (0.35 + 0.5 * rock) * Math.sin(wave + 0.56 * Math.sin(wave))
  const plain = (0.19 + 0.81 * apron) * (5.2 * warp + 2.6 * rock + flow + 0.62 * grit)
  const h = Math.max(volcanic, relief) + plain + smooth(volcanic + relief, 0, 21) * (8 * rock + 3 * grit)
  return Math.min(86, h)
}

// Evaluated after the shared triplanar detail and contact shadow samples.
export const venusRock = `
  vec3 face=normalize(n);
  vec3 dx=dFdx(wp), dz=dFdy(wp);
  #ifdef OUTCROP
    // Preserve chipped faces without turning every triangle edge into a joint.
    face=normalize(mix(face,normalize(cross(dx,dz)),.35));
  #endif
  vec2 q=wp.xz-vec2(30.,-240.);
  float radius=length(q);
  float lid=1.-smoothstep(63.,88.,radius);
  float warp=texture2D(grit,wp.xz*.000088).r;
  float broad=sampleStone(wp*.00021,W).r;
  float fold=wp.x*.26+wp.z*.39+warp*7.4+broad*3.7+field*1.9;
  float swirl=radius*.36+2.4*field+2.1*broad+1.4*warp;
  // Superpose the two flows along the toe. Interpolating the phase
  // would pack many artificial ripples into that narrow transition.
  vec2 phases=vec2(fold,swirl)+.69*rock.r;
  vec2 curls=sin(phases+.62*sin(phases));
  float roll=mix(curls.x,curls.y,lid);
  float roof=smoothstep(.56,.95,face.y);
  #if defined(OUTCROP) || defined(BOULDER)
    roof=0.;
  #endif
  // Tilt and shear the joints across adjoining rock faces. Narrow bands
  // fade to the average tone before they become smaller than a pixel.
  float cut=wp.y+.17*wp.x-.11*wp.z+4.7*broad+2.8*field+.53*rock.r+.11*detail.r;
  float shear=wp.x+.56*wp.z-.42*wp.y+10.2*broad+3.1*field+.32*rock.r;
  float split=abs(sin(.33*shear+sin(.12*cut)));
  float block=abs(sin(.57*cut+sin(.16*cut+1.9*field)));
  float vein=abs(field+.24*rock.r+.04*detail.r-.58);
  float joint=min(split+smoothstep(.31,.54,broad),block+.7*rock.r-.23);
  float bed=1.-smoothstep(.02,.26-.07*near,joint);
  float fracture=1.-smoothstep(.014,.126-.047*near,vein);
  vec2 grooves=abs(sin(phases*2.4+.47*curls+.63*detail.r));
  float crease=1.-smoothstep(.05,.47,mix(grooves.x,grooves.y,lid));
  vec2 footprint=fwidth(phases);
  float fine=1.-smoothstep(.13,.63,mix(footprint.x,footprint.y,lid));
  float plate=mix(bed*(1.-smoothstep(.23,1.43,fwidth(cut))),crease*fine,roof);
  float charred=smoothstep(.28,.78,.36*broad+.38*field+.21*rock.r+.09*detail.r+.069*roll*roof);
  vec3 basalt=mix(vec3(.013,.01,.018),vec3(.31,.202,.117),charred*charred);
  vec3 dust=mix(vec3(.039,.021,.025),vec3(.55,.32,.119),charred);
  albedo=mix(basalt,dust,roof*smoothstep(.25,.76,warp+.083*roll));
  albedo*=tone*(.34+.62*rock.r+.53*detail.r+.19*grain.r)*(1.-.59*plate)*(1.-(.37+.19*near)*fracture);
  float relief=(.034*roll-.01*crease)*roof-.022*bed-.037*fracture+.063*rock.r+.011*detail.r;
  vec3 u=cross(dz,face), v=cross(face,dx);
  float det=dot(u,dx);
  vec3 slope=(dFdx(relief)*u+dFdy(relief)*v)*sign(det)/max(.000001,abs(det));
  // Screen derivatives are constant over a pixel quad. Restrict the
  // relief normal to walking distance and use filtered grain in flight.
  float micro=smoothstep(.82,1.,near);
  N=normalize(face-slope*micro+.29*bump);
  // Diffuse gold filtered through cloud. Trace a broad penumbra over the
  // streamed terrain so a distant dome can darken the valley beneath it.
  float occlusion=0.;
  for(int i=1;i<=5;i++){
    float t=float(i)*(10.+float(i)*3.);
    vec3 p=wp+sun*t;
    occlusion=max(occlusion,smoothstep(1.,8.+.11*t,elevation(p.xz)-p.y));
  }
  float contact=.41+.59*shadow;
  shadow*=1.-.94*occlusion;
  vec3 eye=normalize(cameraPosition-wp);
  float sheen=pow(max(0.,dot(N,normalize(sun+eye))),17.);
  vec3 fill=vec3(.44,.354,.365)*(.75+.25*N.y);
  vec3 gold=vec3(1.,.74,.37)*(2.55*max(0.,dot(N,sun))+.19);
  vec3 flash=vec3(1.3,1.55,2.2)*weather.z*(.52+.48*N.y);
  color=(albedo*(fill+gold*shadow+flash)+vec3(.31,.19,.068)*sheen*shadow)*contact*(1.-.48*weather.x);
  // Hot joints radiate through the old crust. Concentrate them around
  // the sunken summit and along ruptures in the lower flow.
  #if !defined(BOULDER) && !defined(OUTCROP)
    float broken=radius+4.*(field-.5)+1.9*(rock.r-.5);
    float ring=min(abs(broken-16.),abs(broken-57.));
    float seamHeat=exp(-1.94*ring)+.19*exp(-.37*ring);
    float crack=abs(roll+.86*(field-.5)+.21*(detail.r-.5));
    float glow=exp(-17.*crack)*smoothstep(.49,.84,warp+.18*rock.b)*roof;
    float ember=(.55+.59*rock.r+.18*sin(1.52*time+field*9.))*(.68+.47*detail.r);
    color+=vec3(1.72,.353,.025)*ember*(seamHeat+.64*glow);
  #endif
`
