import * as THREE from 'three'

const { smoothstep: smooth, lerp } = THREE.MathUtils

// Eastings of the graben floor along the survey line, in local metres.
export function messinaX(z) {
  return -25 * smooth(-z, 80, 170) + 51 * smooth(-z, 170, 270) - 14 * smooth(-z, 270, 360)
}

// A raised, broken rim, with material slumping towards a flattened floor.
function crater(x, z, radius, rough) {
  const d2 = (x * x + z * z) / (radius * radius)
  if (d2 > 2.56) return 0
  const d = Math.sqrt(d2) + 0.064 * rough
  const rim = (1 - smooth(Math.abs(d - 1), 0, 0.31)) * (0.115 + 0.061 * rough)
  return radius * (rim - 0.21 * (1 - smooth(d, 0.37, 1.01)))
}

export function messina(x, z, n, coarse) {
  const north = -z
  const across = x - messinaX(z)
  const warp = n(33),
    rib = n(11),
    grit = coarse ? 0 : n(3.8)
  const floor = (1.9 * warp + 0.85 * rib + 0.35 * grit) * smooth(x * x + z * z, 16, 420)
  // The camp and its two side trails lie on the apron south of the first scarp.
  const apron = smooth(Math.max(north - 34 + 0.05 * x, z - 46, Math.abs(x) - 77), 0, 31)
  if (!apron) return floor
  const basin = crater(x - 31, z + 278, 42, rib + grit)
  const opening = 34 * (1 - smooth(Math.abs(north - 277), 11, 65))
  const edge = Math.abs(across) - opening
  const front = edge - 27 + 13 * warp + 6 * rib + 2 * grit + 5 * Math.sin(north * 0.062 + Math.sign(across))
  const foot = smooth(edge, 16, 29) * smooth(front, -12, 1)
  if (!foot) return floor + basin
  // Two fault steps dip towards the floor. Oblique transverse joints
  // cut deep notches through the crest, tapering out on the uplands.
  const vane = n(84)
  const strike = north + 0.37 * x + 15 * warp + 6 * rib
  const cleft = Math.abs(strike - 49 * Math.round(strike / 49))
  const split = (1 - smooth(cleft, 0.2, 11)) * (1 - smooth(front, 8, 68))
  const lower = smooth(front, -2, 8)
  const upper = smooth(front + 14 * vane - 6 * rib, 12, 22)
  const lip = 1 - smooth(front, 25, 78)
  const horn = Math.max(0, 1 - Math.abs(2 * warp + 0.36 * rib))
  const ridge = lip * (14 * horn * horn + 11 * vane) + (1 - lip) * (39 * vane - 12)
  const wall = 5 + lower * (21 + 14 * warp) + upper * (28 + ridge)
  const face = wall * (1 - split * 0.54) + 7 * rib + 3 * grit
  const pock = crater(x + 136, z + 157, 61, rib + grit) + crater(x - 138, z + 74, 31, rib + grit)
  return floor + basin + apron * foot * (face + pock)
}

function archSection(t) {
  const u = 2 * t - 1
  const dip = u ** 4
  return {
    x: 35 * u + 3.1 * (1 - u * u),
    z: -57 - 10 * u + 1.8 * Math.sin(6 * t),
    y: 63 + 4.2 * u - 40 * dip + 0.82 * Math.sin(24 * t) + 0.39 * Math.cos(37 * t),
    w: 4.8 + 4.3 * dip + 0.93 * Math.sin(21 * t) + 0.42 * Math.sin(47 * t),
  }
}

const rings = 64,
  sides = 18
function archRing(j, base = 0) {
  const t = j / rings
  const { x, y, z, w } = archSection(t)
  return Array.from({ length: sides }, (_, i) => {
    const a = (i * 2 * Math.PI) / sides
    const c = Math.cos(a),
      v = Math.sin(a)
    const split = 0.083 * Math.sin(43 * t + c * 5) + 0.04 * Math.cos(119 * t + v * 4)
    const py = y + v * w * (1.1 + 0.23 * Math.abs(c) + split) + c
    const pz = z + c * w * (1.38 + split) + 1.6 * v
    return { x, y: j === 0 || j === rings ? Math.min(py, base) : py, z: pz }
  })
}

// On foot, slice only the two mesh rings bracketing this easting. Each
// quad is two triangles, so interpolate at the shared diagonal as well.
function roofHeight(x, z, t, floor) {
  const j = Math.min(rings - 1, Math.max(0, Math.floor(t * rings)))
  const left = archRing(j),
    right = archRing(j + 1)
  const u = (x - left[0].x) / (right[0].x - left[0].x)
  let roof = floor
  function test(a, b, c, d) {
    const lo = lerp(a.z, b.z, u),
      hi = lerp(c.z, d.z, u)
    if ((lo - z) * (hi - z) > 0 || hi === lo) return
    const y = lerp(lerp(a.y, b.y, u), lerp(c.y, d.y, u), (z - lo) / (hi - lo))
    roof = Math.max(roof, y)
  }
  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides
    test(left[i], right[i], left[next], right[i])
    test(left[next], right[i], left[next], right[next])
  }
  return roof
}

// Invert the arch spine to resolve its vertical envelope under the pilot.
// Stay on the side of the span occupied before the last thrust command.
export function bridgeClearance(x, z, y, previousY, floor = 0, walking = false) {
  if (Math.abs(x) > 35 || Math.abs(z + 57) > 37) return y
  const u = (2 * (x - 3.1)) / (35 + Math.sqrt(35 * 35 - 12.4 * (x - 3.1)))
  const section = archSection((1 + u) / 2)
  const outside = Math.abs(section.z - z) - (1.51 * section.w + 3)
  if (outside > 8) return y
  if (walking) return previousY < section.y - 1 ? floor : roofHeight(x, z, (1 + u) / 2, floor)
  const skirt = Math.max(0, outside) * 3
  const bottom = section.y - 1.47 * section.w - 4
  const top = section.y + 1.47 * section.w + 2
  return floor < bottom - 1 && previousY < section.y - 1
    ? Math.min(y, bottom + skirt)
    : Math.max(y, top - skirt)
}

// Flat-sided slabs detached from the scarps. Each has a bevel around
// its cap and shares the terrain's world-space bedding and fault light.
export function addMessina(scene, height, mat, cliffs) {
  const vertices = [],
    indices = []
  // Easting relative to the fault axis, north, breadth, length, height, tilt.
  for (const [offset, north, w, l, rise, lean] of [
    [-35, 49, 9, 10, 32, -4],
    [-27, 55, 5, 6, 18, -1],
    [35, 68, 10, 14, 39, 3],
    [30, 80, 7, 9, 26, 4],
    [-31, 102, 9, 11, 42, -4],
    [32, 130, 7, 13, 31, 4],
    [-33, 161, 8, 12, 46, 9],
    [-28, 158, 6, 7, 29, 5],
    [31, 181, 8, 12, 37, -6],
    [-40, 210, 10, 10, 40, 7],
    [48, 242, 9, 13, 34, 6],
    [-54, 282, 9, 12, 39, -4],
    [51, 314, 8, 9, 26, 5],
  ]) {
    const z = -north,
      x = messinaX(z) + offset
    const hull = Array.from({ length: 12 }, (_, i) => ({
      nx: Math.cos((i * Math.PI) / 6),
      nz: Math.sin((i * Math.PI) / 6),
      limit: 0,
    }))
    const block = { x, z, r: w, h: rise, hull, top: -Infinity, floe: true }
    const steps = [-0.3, 0.14, 0.41, 0.46, 0.49, 0.64, 0.82, 0.93, 1, 1.03]
    const start = vertices.length / 3
    const count = 13
    for (const [j, v] of steps.entries()) {
      for (let i = 0; i < count; i++) {
        const angle = (i * 2 * Math.PI) / count
        const c = Math.cos(angle),
          s = Math.sin(angle)
        const bevel = 1 - smooth(v, 0.92, 1.03)
        const crack = Math.sin(i * 7 + north) + 0.4 * Math.cos(i * 4 + 11 * v)
        const r = bevel * (1.04 - 0.23 * v + 0.1 * crack - (v === 0.46 ? 0.038 : 0))
        const dx = w * r * (c - 0.23 * s) + lean * v
        const dz = l * r * s + 0.21 * lean * v
        const y = rise * (v + 0.1 * r * c + 0.026 * r * crack)
        vertices.push(x + dx, y, z + dz)
        block.top = Math.max(block.top, y)
        for (const e of hull) e.limit = Math.max(e.limit, e.nx * dx + e.nz * dz + 0.28)
        if (!j) continue
        const a = start + (j - 1) * count + i
        const b = start + (j - 1) * count + ((i + 1) % count)
        indices.push(a, a + count, b)
        if (j < steps.length - 1) indices.push(b, a + count, b + count)
      }
    }
    cliffs.push(block)
  }
  // The broken end of a roof slab survives over the entrance, higher
  // at midspan. Its ends sink into the two banks, beyond the open span.
  const start = vertices.length / 3
  for (let j = 0; j <= rings; j++) {
    const { x, z } = archSection(j / rings)
    for (const [i, point] of archRing(j, height(x, z)).entries()) {
      vertices.push(point.x, point.y, point.z)
      if (!j) continue
      const k = start + (j - 1) * sides + i
      const next = start + (j - 1) * sides + ((i + 1) % sides)
      indices.push(k, k + sides, next, next, k + sides, next + sides)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mat.side = THREE.DoubleSide
  const slabs = new THREE.Mesh(geo, mat)
  slabs.name = 'outcrops'
  scene.add(slabs)
  return null
}

export const titaniaIce = /* glsl */ `
{
  vec3 normalIce=normalize(n);
  vec2 p=wp.xz;
  vec3 viewIce=normalize(cameraPosition-wp);
  float broad=texture2D(grit,p*.000081).r;
  float face=1.-smoothstep(.46,.91,normalIce.y+.27*(field-.5)+.1*(rock.r-.5));
  float belt=smoothstep(103.,158.,-p.y)*(1.-smoothstep(186.,237.,-p.y));
  float tilt=.11+.39*belt;
  float beds=wp.y+tilt*p.x-.066*p.y+5.1*broad+2.1*field+.48*rock.r+.14*detail.b;
  vec2 jointUV=vec2(.002*(p.y+.61*p.x-.25*wp.y),.00061*wp.y+.002*field);
  vec2 joint=texture2D(grit,jointUV).rb;
  float chips=texture2D(grit,vec2(.009*(p.x+p.y),.026*beds)).r;
  float crease=1.-smoothstep(.05,.28,abs(joint.r+.15*field+.07*rock.r-.607));
  beds+=.49*joint.r+.19*chips+.63*smoothstep(.53,.59,joint.r);

  float layer=sin(.78*beds)+.58*sin(2.17*beds+.5)+.41*sin(4.8*beds);
  float breakage=texture2D(grit,vec2(.0011*(p.y+.31*p.x-.11*wp.y),.00037*wp.y)).r;
  float fissure=1.-smoothstep(.006,.077,abs(breakage+.14*rock.r+.05*detail.r-.6));
  float splitting=1.-smoothstep(.03,.33,abs(layer+.19));
  vec3 host=mix(vec3(.036,.026,.041),vec3(.44,.33,.28),
    smoothstep(.12,.86,.46*field+.31*breakage+.23*rock.r+.15*layer));
  host*=1.-.38*splitting-.43*fissure;
  float frost=smoothstep(.53,.9,.44*field+.29*rock.r+.27*broad+.21*layer);
  host=mix(host,vec3(.72,.68,.69),.48*frost);
  // A broad, discontinuous blue-green exposure and thin satellite seams.
  float band=abs(fract(.048*beds-.27+.055*sin(.186*beds+3.*broad))-.5)*20.83;
  float windowIce=smoothstep(.26,.69,.46*broad+.23*field+.31*breakage+.13*layer);
  float lens=(1.-smoothstep(.62,3.6,band))*(.11+.89*windowIce);
  float line=1.-smoothstep(.02,.45,abs(band-1.26));
  float blue=clamp(lens+.63*line*windowIce+.39*windowIce*splitting,0.,1.);
  vec3 iceLight=mix(vec3(.023,.66,.95),vec3(.26,.44,.96),belt);
  host=mix(host,iceLight*(.63+.64*rock.r),blue);
  float freshet=clamp(.52+.93*chips+.41*(rock.r-.5)+.42*(joint.g-.5),.23,1.52);
  host*=freshet*(1.-.54*crease);

  // Exposed old ice on the floor carries pale rays from the northern crater.
  vec2 radial=p-vec2(31.,-278.);
  float distanceIce=length(radial);
  float bowl=1.-smoothstep(37.,91.,distanceIce);
  float rimIce=1.-smoothstep(.41,5.1,abs(distanceIce+3.*(field-.5)-42.));
  float dust=.54*broad+.29*field+.17*rock.r;
  vec3 floorIce=mix(vec3(.153,.126,.14),vec3(.84,.83,.87),smoothstep(.23,.79,dust));
  float rays=texture2D(grit,radial/max(distanceIce,.5)*.28+.007*field).r;
  floorIce=mix(floorIce,vec3(.19,.51,.61),bowl*.59);
  floorIce+=vec3(.32,.44,.52)*(rimIce+bowl*smoothstep(.58,.79,rays));
  float fractures=abs(field+.12*rock.r+.036*detail.g-.55);
  floorIce*=1.-.46*(1.-smoothstep(.01,.036,fractures));
  vec3 surfaceIce=mix(floorIce,host,face);
  surfaceIce*=tone*(.58+.36*detail.r+.32*rock.r+.21*grain.r+.19*grain.b);
  N=normalize(normalIce+bump*(.23+.29*face)+vec3(joint.r-.5, chips-.5, .5-rock.r)*face*.52);
  float shadeIce=0.;
  for(int i=1;i<=6;i++){
    float t=float(i)*(8.+float(i)*3.);
    vec3 point=wp+sun*t;
    shadeIce=max(shadeIce,smoothstep(2.,6.+t*.04,elevation(point.xz)-point.y));
  }
  float aoIce=.29+.71*shadow;
  shadow*=1.-.92*shadeIce;
  vec3 ambientIce=vec3(.15,.22,.39)*(.59+.41*N.y);
  vec3 keyIce=vec3(1.,.77,.57)*max(0.,dot(N,sun))*shadow*2.21;
  float edgeIce=pow(max(0.,1.-abs(dot(normalIce,viewIce))),4.);
  color=surfaceIce*(ambientIce+keyIce)*aoIce;
  color+=vec3(.06,.15,.23)*edgeIce*(.15+.85*face);
  color*=mix(vec3(.04,.135,.38),vec3(1.),pow(weather.y,1.4));
  color+=iceLight*face*blue*(.09+.32*line+.32*lens+.18*layer*layer)*(.58+.74*rock.r)*freshet*(1.-.73*crease);
  shadow*=.38;
}
`
