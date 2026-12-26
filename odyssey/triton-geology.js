import * as THREE from 'three'

const smooth = THREE.MathUtils.smoothstep

// East and south, in local metres. Plumes, deposits and ice share the same vents.
export const nitrogenVents = [
  [0, -76],
  [-42, -177],
  [26, -284],
]

export function ventDistanceSq(x, z) {
  let d = Infinity
  for (const v of nitrogenVents) d = Math.min(d, (x - v[0]) ** 2 + (z - v[1]) ** 2)
  return d
}

// Warped, staggered pits with scalloped rims. The nearest centre is on
// one of two offset lattices, so no search through adjacent cells is needed.
function cantaloupe(x, z, warp, rib) {
  const u = (x + 14 * warp + 5 * rib + 0.31 * z) / 47
  const v = (z + 9 * warp - 6 * rib - 0.18 * x) / 68
  const a = Math.abs(u - Math.round(u)),
    b = Math.abs(v - Math.round(v))
  const d = Math.min(a * a + 3 * b * b, (0.5 - a) ** 2 + 3 * (0.5 - b) ** 2)
  return 5 * smooth(d, 0.05, 0.23) + 3 * smooth(d, 0.13, 0.21) - 2 * smooth(d, 0.21, 0.29) - 4
}

export function polarCap(x, z, n, coarse) {
  // Leave both the original camp and the new plume sources accessible.
  const pad = smooth(ventDistanceSq(x, z), 17 ** 2, 32 ** 2)
  if (!pad) return 0
  const north = -z
  const warp = n(38),
    rib = n(12),
    grit = coarse ? 0 : n(4)
  const bank = x + 42 * smooth(north, 75, 177) - 68 * smooth(north, 177, 284)
  const across = Math.abs(bank)
  const apron = smooth(north - 0.09 * x, 23, 61)
  const outside = smooth(x * x + z * z, 77 ** 2, 140 ** 2)
  const exposed = Math.max(apron, outside)
  const swell = (1.4 * warp + 0.64 * rib + 0.24 * grit) * smooth(x * x + z * z, 4, 24 ** 2)
  const margin = Math.max(across - 18, north - 320, -north - 54)
  const pits = smooth(margin, -7, 35) * exposed
  const floor = swell + pits * cantaloupe(x, z, warp, rib)
  // Slanted ice fronts break into fluted headlands. The eastern margin
  // opens out to let each long charcoal fan run across clean frost.
  const lee = 1 - smooth(Math.abs(Math.sin((north - 85) * 0.031)), 0.15, 0.96)
  const opening = 46 * smooth(bank, 0, 28) * lee
  const tilt = Math.sin(north * 0.056 + THREE.MathUtils.clamp(bank / 25, -1, 1))
  const face = margin - 17 - opening + 12 * tilt + 19 * warp + 7 * rib + 3 * grit
  const edge = exposed * smooth(margin, 3, 22) * smooth(face, -8, 10)
  if (!edge) return pad * floor
  const vane = n(75)
  const flute = 1 - Math.abs(rib * 2)
  const drift = north - 0.59 * x + 47 * vane + 11 * rib + 21 * warp
  const joint = Math.abs(drift - 38 * Math.round(drift / 38))
  const crest = 1 - 0.49 * (1 - smooth(joint, 0.3, 9)) * (1 - smooth(face, 24, 68))
  const shelf = smooth(face, 1, 10) * (18 + 14 * warp + 9 * flute) * (1 - smooth(face, 52, 116))
  const ridge = Math.max(0, 1 - Math.abs(face - 12 - 12 * warp) / 34)
  const crag = ridge * (14 + 18 * vane + 8 * flute)
  const distant = smooth(face, 24, 84) * (12 + 33 * (1 - 2 * Math.abs(vane)) + 16 * warp)
  // A broad saddle frames Neptune above the north-eastern skyline.
  const span = Math.max(0, north)
  const saddle = smooth(x, -5, 19) * (1 - smooth(Math.abs(x - span * 0.41), 0.25 * span, 0.45 * span + 8))
  const relief = (0.57 - 0.35 * saddle) * (4 + grit * 5 + (shelf + crag) * crest + distant)
  return pad * (floor + edge * relief)
}

// Select the nearest source in the crosswind direction. The three fans
// cannot overlap, and share a single set of texture reads and derivatives.
const source = nitrogenVents.map(([x, z]) => `vec2(${x}.,${z}.)`)

export const nitrogenFrost = /* glsl */ `
{
  vec3 facet=normalize(n);
  vec3 view=normalize(cameraPosition-wp);
  vec2 p=wp.xz;
  float broad=texture2D(grit,p*.000094).r;
  float across=p.y+.27*p.x;
  float shiver=texture2D(grit,vec2(p.x*.0013,across*.014+.003*field)).r;
  float drift=across+.78*field+.094*rock.r+1.7*broad;
  float dune=sin(drift*6.7+2.3*shiver);
  dune*=1.-smoothstep(.06,.53,fwidth(drift));
  float blush=smoothstep(.29,.7,.48*broad+.29*field+.23*shiver+.1*(rock.r-.5));
  float polish=smoothstep(.46,.77,shiver+.13*dune+.21*(rock.b-.5));
  vec3 frost=mix(vec3(.55,.21,.255),vec3(.96,.855,.88),blush);
  frost=mix(frost,vec3(.94,.89,1.),polish*.49);
  frost*=.937+.062*dune+.13*rock.r;

  // Blue-grey ice shows through the streaked pink mantle on steep faces.
  float slope=1.-smoothstep(.57,.95,facet.y+.22*(field-.5)+.12*(rock.r-.5));
  vec2 fluteUV=p*.0014+vec2(.31,-.46)*(.0012*wp.y+.0007*rock.r);
  float cleave=texture2D(grit,fluteUV).r;
  float crack=1.-smoothstep(.01,.07,abs(cleave+.07*rock.r-.56));
  float bed=wp.y+.23*p.x+.13*p.y+8.*broad+2.8*field+.63*rock.r+.18*detail.g;
  float strataIce=sin(.81*bed)+.76*sin(1.51*bed)+.37*sin(3.85*bed);
  float seamIce=1.-smoothstep(.05,.39,abs(strataIce+.34));
  float blue=smoothstep(.24,.83,field*.54+cleave*.46+.14*strataIce);
  vec3 wall=mix(vec3(.025,.047,.116),vec3(.21,.48,.69),blue);
  float glaze=smoothstep(.49,.8,cleave+.14*strataIce+.27*(field-.5));
  wall=mix(wall,vec3(.61,.68,.85),glaze*.81);
  wall+=vec3(.33,.26,.31)*smoothstep(.81,1.69,strataIce)*field;
  wall*=1.-.27*seamIce-.32*crack;
  vec3 cap=mix(frost,wall,slope);
  float ash=0.;
  #ifndef BOULDER
    vec2 origin=across>-130.?${source[0]}:across>-230.?${source[1]}:${source[2]};
    vec2 d=p-origin;
    float down=max(d.x,0.);
    float width=3.+.31*down;
    float offset=d.y+.27*d.x+.025*down*sin(down*.19)+.63*(field-.5);
    float ratio=offset/width;
    // Different lengths of windblown filaments give each fan a torn edge.
    vec2 wind=texture2D(grit,vec2(.00019*d.x,.061*ratio+.17*origin.x)).rb;
    float streak=wind.r*.58+wind.g*.24+shiver*.18;
    float shadowEdge=abs(ratio)+.61*(.5-streak)+.14*(.5-rock.r);
    float fineDust=1.-smoothstep(.31,.97,shadowEdge);
    float trail=1.-smoothstep(13.,74.,down+51.*(.54-streak));
    ash=fineDust*trail*smoothstep(-2.,3.,d.x)*(.86+.3*streak);
    // Dark vent, ice lip and a second scalloped ring of ejecta.
    float radial=length(d)+1.1*(field-.5)+.38*(rock.r-.5)+.23*(detail.r-.5);
    float rim=1.-smoothstep(.07,.69,abs(radial-3.3));
    float fanRing=1.-smoothstep(.3,1.82,abs(radial-5.15));
    float mouth=1.-smoothstep(2.27,3.43,radial);
    ash=max(ash,max(mouth,fanRing*(.44+.43*shiver)));
    ash=clamp(ash,0.,1.)*(1.-.79*rim);
    vec3 dust=mix(vec3(.006,.004,.015),vec3(.091,.043,.052),shiver);
    cap=mix(cap,dust*(1.-.79*mouth),ash);
    cap+=rim*vec3(.31,.22,.16);
  #endif
  cap*=tone*(.71+.28*detail.r+.17*rock.r+.13*grain.r);
  N=normalize(facet+bump*(.12+.16*slope)+vec3(.22,0.,1.)*.089*dune);
  float shadeIce=0.;
  for(int k=1;k<=6;k++){
    float t=float(k)*(8.+float(k)*3.);
    vec3 samplePoint=wp+sun*t;
    shadeIce=max(shadeIce,smoothstep(1.,5.+.045*t,elevation(samplePoint.xz)-samplePoint.y));
  }
  float ao=.4+.6*shadow;
  shadow*=1.-.94*shadeIce;
  vec3 bounce=vec3(.225,.29,.53)*(.55+.45*N.y);
  vec3 lit=vec3(1.,.84,.74)*1.93*shadow*max(0.,dot(N,sun));
  color=cap*(bounce+lit)*ao;
  float grazing=pow(max(0.,1.-abs(dot(view,facet))),4.);
  color+=vec3(.12,.18,.34)*grazing*(.25+.65*slope)*(1.-ash);
  color*=mix(vec3(.24,.39,.76),vec3(1.),weather.y);
  shadow*=(1.-ash)*(.14+.23*polish);
}
`
