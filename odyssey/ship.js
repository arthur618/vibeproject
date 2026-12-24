import * as THREE from 'three'

// The hull is baked into one buffer. Paint, glass and self-lit surfaces
// share the same shader, including a studio-like reflection of the sky.
const porcelain = 0xe2e7ed,
  ice = 0xb2c4d8,
  steel = 0x667993,
  lead = 0x364359,
  carbon = 0x171e30,
  rubber = 0x070c16,
  orange = 0xff7800,
  gold = 0xffb329
const glass = [0x08192b, 1],
  blue = [0x188aff, 2],
  aqua = [0x70faff, 2],
  hot = [0xeeffff, 2],
  amber = [0xff9d1c, 2]
const TAU = Math.PI * 2
const v3 = (p) => new THREE.Vector3(...p)
const circle = (N) => Array.from({ length: N }, (_, i) => [Math.cos((i * TAU) / N), Math.sin((i * TAU) / N)])
const oval = circle(48),
  pipe = circle(12),
  duct = circle(24)
const bevel = [
  [1, 0.16],
  [0.83, 0.65],
  [0.53, 0.94],
  [0.34, 1],
  [-0.34, 1],
  [-0.53, 0.94],
  [-0.83, 0.65],
  [-1, 0.16],
  [-1, -0.23],
  [-0.77, -0.77],
  [-0.46, -1],
  [0.46, -1],
  [0.77, -0.77],
  [1, -0.23],
]

function buildHull() {
  const pos = [],
    norms = [],
    paint = [],
    color = new THREE.Color()
  let mirror = 0
  function face(points, mat, smooth) {
    const a = v3(points[0])
    const n = v3(points[1]).sub(a).cross(v3(points[2]).sub(a)).normalize().toArray()
    color.setHex(mat[0] ?? mat)
    const kind = mat[1] ?? 0
    for (let s = 1; s >= (mirror ? -1 : 1); s -= 2) {
      for (const i of points.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) {
        const [x, y, z] = points[i],
          [nx, ny, nz] = smooth?.[i] ?? n
        pos.push(x * s, y, z)
        norms.push(nx * s, ny, nz)
        paint.push(color.r, color.g, color.b, kind)
      }
    }
  }

  // Stations are [longitudinal position, half-width, half-height, centre height, centre X].
  function loft(stations, mat, section = bevel, smooth = false, caps = true) {
    const rings = stations.map(([z, w, h, y = 0, x = 0]) =>
      section.map(([u, v]) => [x + u * w, y + v * h, z]),
    )
    const N = section.length
    for (let k = 1; k < rings.length; k++) {
      const a = rings[k - 1],
        b = rings[k]
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N
        const normal = (index, ring) => {
          const from = mat === glass ? rings[Math.max(0, ring - 1)] : a
          const to = mat === glass ? rings[Math.min(rings.length - 1, ring + 1)] : b
          return v3(a[(index + 1) % N])
            .sub(v3(a[(index + N - 1) % N]))
            .cross(v3(to[index]).sub(v3(from[index])))
            .normalize()
            .toArray()
        }
        const normals = smooth && [normal(i, k - 1), normal(j, k - 1), normal(j, k), normal(i, k)]
        face([a[i], a[j], b[j], b[i]], typeof mat === 'function' ? mat(k - 1, i) : mat, normals || null)
      }
    }
    if (caps)
      for (const k of [0, stations.length - 1]) {
        const [z, , , y = 0, x = 0] = stations[k],
          ring = rings[k]
        for (let i = 0; i < N; i++)
          face(
            [ring[i], ring[(i + 1) % N], [x, y, z]],
            typeof mat === 'function' ? mat(k === 0 ? 0 : k - 1, i) : mat,
          )
      }
  }

  // Bevelled sheet-metal parts. The optional projection folds the wing
  // profile or sweeps the vertical stabilisers out from the centreline.
  function plate(poly, y, h, mat, project = (x, y, z) => [x, y, z], inset = 0.04, edge = lead) {
    const N = poly.length
    const cx = poly.reduce((a, p) => a + p[0], 0) / N,
      cz = poly.reduce((a, p) => a + p[1], 0) / N
    const ring = (level, f) => poly.map(([x, z]) => project(x + (cx - x) * f, level, z + (cz - z) * f))
    const top = ring(y, inset),
      rim = ring(y - h * 0.28, 0),
      base = ring(y - h, 0)
    const tris = THREE.ShapeUtils.triangulateShape(
      poly.map((p) => new THREE.Vector2(...p)),
      [],
    )
    for (const t of tris) {
      face(
        t.map((i) => top[i]),
        mat,
      )
      face(
        t.map((i) => base[i]),
        edge,
      )
    }
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N
      face([top[i], top[j], rim[j], rim[i]], mat)
      face([rim[i], rim[j], base[j], base[i]], edge)
    }
  }
  function box(x, y, z, w, h, d, mat) {
    const quad = [
      [x - w / 2, z - d / 2],
      [x + w / 2, z - d / 2],
      [x + w / 2, z + d / 2],
      [x - w / 2, z + d / 2],
    ]
    plate(quad, y + h / 2, h, mat, undefined, 0.015, mat)
  }

  // Pressure vessel, keel and faceted dorsal cowlings.
  loft(
    [
      [-5.86, 0.11, 0.09, -0.19],
      [-4, 0.62, 0.38, -0.09],
      [-1.2, 1.33, 0.72],
      [0.62, 1.5, 0.72],
      [2.36, 1.14, 0.61, -0.03],
      [3.18, 0.9, 0.44, -0.05],
    ],
    (k, i) => (i >= 8 && i < 13 ? carbon : lead),
  )
  loft(
    [
      [-5.77, 0.2, 0.1, -0.12],
      [-4.1, 0.66, 0.32, 0.1],
      [-2.25, 1.02, 0.46, 0.21],
      [-0.43, 1.28, 0.49, 0.24],
      [0.3, 1.26, 0.42, 0.24],
    ],
    (k, i) => (i >= 8 && i < 13 ? lead : k === 0 && i === 3 ? orange : porcelain),
  )
  loft(
    [
      [-5.87, 0.12, 0.08, -0.12],
      [-5.56, 0.27, 0.14, -0.08],
    ],
    carbon,
  )
  loft(
    [
      [-4.11, 0.666, 0.328, 0.1],
      [-3.97, 0.697, 0.338, 0.109],
    ],
    orange,
  )
  loft(
    [
      [-4.0, 0.29, 0.16, 0.33],
      [-2.5, 0.72, 0.42, 0.49],
      [-1.06, 0.84, 0.56, 0.54],
      [0.6, 0.77, 0.45, 0.51],
      [1.85, 0.49, 0.22, 0.53],
      [2.57, 0.32, 0.12, 0.46],
    ],
    carbon,
  )
  // Smoked sapphire flight canopy with a raised titanium frame.
  const hood = [
    [-3.92, 0.2, 0.11, 0.37],
    [-3.31, 0.46, 0.36, 0.42],
    [-2.46, 0.63, 0.66, 0.51],
    [-1.6, 0.706, 0.77, 0.55],
    [-0.6, 0.71, 0.76, 0.56],
    [0.07, 0.663, 0.62, 0.55],
    [0.36, 0.616, 0.515, 0.55],
  ]
  loft(hood, glass, oval, true)
  for (const [i, j] of [
    [2, 3],
    [4, 5],
  ]) {
    const a = hood[i],
      b = hood[j]
    loft(
      [
        [...a],
        [
          a[0] + 0.057,
          a[1] + (0.057 * (b[1] - a[1])) / (b[0] - a[0]),
          a[2] + (0.057 * (b[2] - a[2])) / (b[0] - a[0]),
          a[3],
        ],
      ].map(([z, w, h, y]) => [z, w + 0.013, h + 0.016, y]),
      lead,
      oval,
      true,
    )
  }
  loft(
    [
      [0.22, 0.68, 0.553, 0.556],
      [0.42, 0.693, 0.55, 0.54],
      [1.56, 0.56, 0.366, 0.531],
      [2.66, 0.41, 0.205, 0.46],
    ],
    (k, i) => (i === 3 && k > 0 ? carbon : porcelain),
  )
  for (let i = 0; i < 7; i++) {
    const z = 0.69 + i * 0.23
    box(0, 1.144 - z * 0.17, z, 0.45 - i * 0.022, 0.078, 0.107, steel)
  }
  loft(
    [
      [2.19, 1.04, 0.59, -0.018],
      [2.82, 0.96, 0.497, -0.015],
      [3.22, 0.9, 0.44, -0.05],
      [3.3, 0.77, 0.37, -0.05],
    ],
    (k, i) => (k === 2 ? steel : i < 7 ? porcelain : lead),
  )
  loft(
    [
      [3.288, 0.75, 0.348, -0.053],
      [3.38, 0.698, 0.296, -0.053],
    ],
    rubber,
  )
  loft(
    [
      [3.37, 0.529, 0.114, -0.056],
      [3.394, 0.528, 0.106, -0.056],
    ],
    blue,
  )
  box(0, -0.055, 3.398, 0.84, 0.078, 0.016, aqua)
  // A tapered, vented service hatch ties the spine into the rear bumper.
  loft(
    [
      [2.37, 0.454, 0.161, 0.477],
      [2.739, 0.394, 0.171, 0.427],
      [3.254, 0.281, 0.165, 0.301],
      [3.312, 0.218, 0.114, 0.271],
    ],
    (k, i) => (k === 2 ? lead : i <= 6 ? steel : carbon),
  )
  loft(
    [
      [2.455, 0.324, 0.084, 0.582],
      [2.76, 0.291, 0.073, 0.539],
      [3.235, 0.175, 0.05, 0.439],
    ],
    (k, i) => (i < 7 ? orange : carbon),
  )
  mirror = 1
  for (let i = 0; i < 3; i++) box(0.595 - i * 0.018, -0.016 + i * 0.076, 3.381, 0.09, 0.034, 0.026, steel)
  for (let i = 0; i < 3; i++) {
    const z = 2.691 + 0.184 * i
    box(0.54, 0.496 - 0.189 * (z - 2.69), z, 0.158, 0.078, 0.075, carbon)
    box(0.54, 0.54 - 0.189 * (z - 2.69), z, 0.123, 0.023, 0.035, i === 2 ? aqua : ice)
  }
  loft(
    [
      [0.506, 0.088, 0.063, 0.752, 0.624],
      [1.009, 0.075, 0.064, 0.7, 0.594],
      [1.947, 0.073, 0.059, 0.598, 0.507],
      [2.49, 0.046, 0.044, 0.524, 0.426],
    ],
    orange,
    pipe,
    true,
  )
  const wing = (x, y, z) => [x, y - 0.15 - 0.115 * (x - 2.8) + 0.018 * (z - 1), z]
  const foil = (poly, y, h, m, inset, edge) => plate(poly, y, h, m, wing, inset, edge)
  // Long swept spars with stepped trailing edges.
  foil(
    [
      [0.54, -3.48],
      [1.14, -3.13],
      [2.47, -1.41],
      [4.98, 2.49],
      [5, 3.25],
      [4.3, 3.19],
      [3.75, 2.78],
      [2.89, 2.78],
      [2.32, 2.44],
      [0.74, 2.57],
    ],
    0.08,
    0.286,
    carbon,
    0.031,
    rubber,
  )
  foil(
    [
      [0.55, -3.41],
      [1.03, -3.26],
      [2.42, -1.46],
      [4.986, 2.49],
      [4.96, 2.8],
      [4, 2.42],
      [2.1, 0.67],
    ],
    0.145,
    0.15,
    ice,
  )
  foil(
    [
      [2.05, -1.72],
      [3.1, -0.16],
      [3.82, 1.32],
      [3.78, 2.54],
      [2.99, 2.49],
      [2.27, 2.05],
    ],
    0.236,
    0.16,
    porcelain,
  )
  foil(
    [
      [3.184, 0.005],
      [4.94, 2.614],
      [4.95, 3.21],
      [4.43, 3.07],
      [3.84, 2.607],
      [3.86, 1.32],
    ],
    0.215,
    0.13,
    porcelain,
  )
  foil(
    [
      [3.21, 0.106],
      [4.87, 2.63],
      [4.81, 3.235],
      [4.46, 3.083],
      [4.52, 2.55],
    ],
    0.248,
    0.044,
    orange,
  )
  foil(
    [
      [4.04, 1.939],
      [4.32, 2.32],
      [4.28, 2.836],
      [4.04, 2.69],
    ],
    0.248,
    0.044,
    carbon,
  )
  foil(
    [
      [2.99, 2.53],
      [3.77, 2.59],
      [3.77, 2.765],
      [3.06, 2.75],
    ],
    0.168,
    0.084,
    steel,
  )
  for (let i = 0; i < 4; i++) {
    const x = 3.141 + 0.153 * i
    box(x, -0.083 - (x - 3.141) * 0.115, 2.784, 0.102, 0.074, 0.04, steel)
  }
  foil(
    [
      [4.16, 2.444],
      [4.233, 2.562],
      [4.21, 2.809],
      [4.145, 2.746],
    ],
    0.262,
    0.023,
    ice,
  )
  for (let i = 0; i < 5; i++)
    foil(
      [
        [3.12, 0.74 + i * 0.234],
        [3.56, 1.36 + i * 0.234],
        [3.56, 1.46 + i * 0.234],
        [3.12, 0.84 + i * 0.234],
      ],
      0.25,
      0.032,
      lead,
    )
  loft(
    [
      [1.97, 0.04, 0.038, -0.36, 4.75],
      [2.88, 0.123, 0.127, -0.26, 4.875],
      [3.4, 0.107, 0.09, -0.24, 4.875],
    ],
    carbon,
  )
  box(4.875, -0.22, 3.411, 0.14, 0.057, 0.02, aqua)

  // Canted rudders and their painted tips.
  const fin = (h, t, z) => [2.24 + h * 0.665 + t, h, z]
  plate(
    [
      [0.04, -0.55],
      [0.32, -0.13],
      [1.87, 2.2],
      [2.065, 3.13],
      [1.69, 3.15],
      [0.069, 2.34],
    ],
    0.105,
    0.21,
    lead,
    fin,
    0.09,
    carbon,
  )
  plate(
    [
      [0.248, -0.04],
      [1.84, 2.24],
      [1.966, 2.954],
      [1.673, 2.97],
      [0.24, 2.113],
    ],
    0.128,
    0.254,
    porcelain,
    fin,
    0.065,
    ice,
  )
  plate(
    [
      [1.329, 1.437],
      [1.844, 2.245],
      [1.973, 2.97],
      [1.599, 2.95],
    ],
    0.139,
    0.278,
    orange,
    fin,
    0.024,
    orange,
  )
  plate(
    [
      [0.588, 0.772],
      [1.013, 1.529],
      [1.238, 2.589],
      [0.8, 2.369],
    ],
    0.14,
    0.28,
    carbon,
    fin,
    0.018,
    carbon,
  )
  // A flight badge is inlaid on both sides of each stabiliser.
  plate(
    [
      [0.93, 1.673],
      [1.126, 2.412],
      [1.016, 2.21],
      [0.93, 2.26],
    ],
    0.149,
    0.298,
    ice,
    fin,
    0.02,
    ice,
  )
  plate(
    [
      [0.803, 1.466],
      [0.871, 1.631],
      [0.922, 2.163],
      [0.857, 2.231],
    ],
    0.149,
    0.298,
    orange,
    fin,
    0.02,
    orange,
  )
  box(3.51, 1.909, 3.142, 0.197, 0.06, 0.038, amber)

  // Nacelle fairings, intakes and orange identification bands.
  const X = 1.682,
    Y = 0.025
  loft(
    [
      [1.001, 0.054, 0.056, 0.419, 0.927],
      [1.391, 0.098, 0.081, 0.521, 0.927],
      [2.413, 0.08, 0.08, 0.411, 0.921],
      [2.82, 0.055, 0.05, 0.332, 0.925],
    ],
    steel,
    pipe,
    true,
  )
  for (let i = 0; i < 4; i++) box(0.928, 0.59 - i * 0.016, 1.522 + 0.17 * i, 0.125, 0.092, 0.057, carbon)
  loft(
    [
      [-3.35, 0.146, 0.119, 0.08, 0.97],
      [-2.32, 0.5, 0.424, 0.11, 1.277],
      [-0.49, 0.742, 0.713, Y, X],
      [0.76, 0.827, 0.801, Y, X],
      [2.47, 0.819, 0.761, Y, X],
      [3.16, 0.69, 0.667, Y, X],
    ],
    carbon,
    duct,
    true,
  )
  loft(
    [
      [-3.26, 0.13, 0.096, 0.091, 0.988],
      [-2.31, 0.534, 0.411, 0.149, 1.267],
      [-0.57, 0.763, 0.666, 0.112, 1.646],
      [0.364, 0.86, 0.75, 0.088, X],
    ],
    (k, i) => (i === 3 ? orange : i < 7 ? porcelain : steel),
  )
  loft(
    [
      [0.409, 0.864, 0.752, 0.092, X],
      [0.78, 0.88, 0.741, 0.102, X],
      [1.92, 0.862, 0.738, 0.093, X],
      [2.388, 0.808, 0.717, 0.067, X],
    ],
    (k, i) => (i === 3 ? lead : i < 7 ? porcelain : steel),
  )
  loft(
    [
      [1.889, 0.868, 0.744, 0.095, X],
      [2.18, 0.838, 0.734, 0.079, X],
    ],
    orange,
  )
  loft(
    [
      [1.798, 0.875, 0.745, 0.095, X],
      [1.841, 0.871, 0.745, 0.095, X],
    ],
    gold,
  )
  for (let i = 0; i < 6; i++) box(X, 0.846, 0.665 + i * 0.182, 0.454, 0.049, 0.084, carbon)
  loft(
    [
      [0.744, 0.068, 0.048, 0.629, 1.071],
      [1.651, 0.062, 0.04, 0.632, 1.071],
    ],
    carbon,
    pipe,
    true,
  )
  for (let i = 0; i < 3; i++) box(1.071, 0.673, 1.018 + i * 0.168, 0.087, 0.032, 0.08, aqua)
  for (let i = 0; i < 4; i++) {
    const z = 0.71 + i * 0.234
    const panel = (x, y, z) => [x, 0.852 - (x - X - 0.286) * 0.191 + y, z]
    plate(
      [
        [2.023, z],
        [2.108, z + 0.029],
        [2.108, z + 0.16],
        [2.023, z + 0.128],
      ],
      0.013,
      0.058,
      lead,
      panel,
      0.116,
      steel,
    )
  }
  loft(
    [
      [2.394, 0.782, 0.748, Y, X],
      [2.49, 0.804, 0.773, Y, X],
      [2.692, 0.799, 0.747, Y, X],
    ],
    ice,
    oval,
    true,
  )
  // Corrugated heat shields and multi-stage ion nozzles.
  const tube = (profile, m) =>
    loft(
      profile.map(([z, r]) => [z, r, r, Y, X]),
      m,
      oval,
      true,
      false,
    )
  tube(
    [
      [2.668, 0.712],
      [2.769, 0.766],
      [3.493, 0.69],
      [3.58, 0.668],
      [3.612, 0.533],
    ],
    (k, i) => (k === 3 ? steel : k === 0 ? lead : i % 2 === 1 ? lead : carbon),
  )
  for (let i = 0; i < 4; i++)
    tube(
      [
        [2.763 + i * 0.091, 0.756 - i * 0.009],
        [2.793 + i * 0.091, 0.787 - i * 0.009],
        [2.823 + i * 0.091, 0.769 - i * 0.009],
      ],
      i === 1 ? orange : i === 0 ? steel : lead,
    )
  tube(
    [
      [3.139, 0.737],
      [3.227, 0.77],
      [3.504, 0.709],
      [3.535, 0.68],
    ],
    (k, i) => (i % 4 === 3 ? rubber : k === 2 ? steel : lead),
  )
  tube(
    [
      [3.53, 0.664],
      [3.544, 0.667],
      [3.548, 0.65],
    ],
    (k, i) => (i % 4 === 3 ? aqua : lead),
  )
  tube(
    [
      [3.533, 0.672],
      [3.597, 0.632],
      [3.61, 0.61],
      [3.622, 0.564],
      [3.65, 0.547],
      [3.65, 0.473],
      [3.623, 0.4],
      [3.623, 0.377],
      [3.64, 0.27],
      [3.65, 0],
    ],
    (k, i) => [carbon, ice, rubber, lead, i % 4 === 3 ? carbon : blue, carbon, aqua, blue, hot][k],
  )
  const geo = new THREE.BufferGeometry()
  for (const [name, values, size] of [
    ['position', pos, 3],
    ['normal', norms, 3],
    ['paint', paint, 4],
  ])
    geo.setAttribute(name, new THREE.Float32BufferAttribute(values, size))
  return geo
}

const hullMaterial = () =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { base: { value: new THREE.Color(porcelain) }, stripe: { value: new THREE.Color(orange) } },
    vertexShader: `
    uniform vec3 base, stripe;
    attribute vec4 paint;
    varying vec4 coating;
    varying vec3 N, eye, pt;
    void main() {
      pt = position;
      N = normal;
      coating = paint;
      if(paint.a==0.){
        if(paint.r>.7 && paint.b>.7) coating.rgb=base;
        else if(paint.r>.9 && paint.b<.02) coating.rgb=stripe;
      }
      vec4 v = modelViewMatrix * vec4(position,1.);
      eye = -v.xyz * mat3(modelViewMatrix);
      gl_Position = projectionMatrix * v;
    }
  `,
    fragmentShader: `
    varying vec4 coating;
    varying vec3 N, eye, pt;
    void main(){
      vec3 v = normalize(eye);
      vec3 n = normalize(N);
      if(dot(v,n) < 0.) n *= -1.;
      vec3 r = reflect(-v,n);
      float rim = pow(1.-clamp(dot(v,n),0.,1.),3.);
      float sun = dot(n,normalize(vec3(-.88,.85,-.24)));
      float fill = dot(n,normalize(vec3(.95,.65,.22)));
      float x = abs(pt.x);
      float y = pt.y;
      float z = pt.z;
      // Broad contact shadows under the canopy, spars and wing roots.
      float slot = abs(x-.877)+abs(y-.43);
      float cowl = abs(x-2.395)+abs(y-.19);
      float rudder=abs(x-2.24-.665*y)+abs(min(0.,z-.59));
      float occlusion = .36 + .64*smoothstep(.035,.47,slot);
      occlusion *= .465 + .535*smoothstep(.038,.48,cowl);
      occlusion *= .42 + .58*smoothstep(.048,.76,rudder+y*.16);
      occlusion *= .42 + .58*smoothstep(-.6,.3,y);
      occlusion *= 1.-.36*smoothstep(.24,.58,z-2.08)*smoothstep(.4,.8,1.-abs(z-2.83))*(1.-smoothstep(.59,.91,abs(x-1.68)));
      // Penumbra cast by the nacelles onto the low wings.
      float shadow = smoothstep(2.31,2.62,pt.x)*(1.-smoothstep(2.64,3.62,pt.x))*(1.-smoothstep(.04,.54,y));
      vec3 light = vec3(.048,.067,.109) + max(0.,sun)*vec3(1.172,1.108,.991)*(1.-.87*shadow)
          + max(0.,fill)*vec3(.131,.194,.341);
      vec3 tint = coating.rgb;
      float spec = max(0.,dot(r,normalize(vec3(-.66,.5,-.55))));
      float cloud = smoothstep(.11,.15,r.y)*(1.-smoothstep(.17,.55,r.y));
      float bevel = pow(abs(r.x),17.);
      float sky = smoothstep(-.64,.37,r.y);
      vec3 highlight = vec3(.76,.84,1.)*(.037*cloud + .068*bevel + .09*pow(spec,13.) + .98*pow(spec,210.));
      vec3 color = light*tint + highlight + rim*vec3(.088,.136,.22);
      color*=.82+.24*sky;
      // Seams, dark seals and shadows on the ceramic panel edges.
      float nacelle = abs(x-1.682);
      float shell = max(0.,1.-nacelle*1.2);
      float shade = 1.-.24*shell*(1.-smoothstep(.3,.41,nacelle));
      float joint = min(abs(z-.38),abs(z-2.382));
      float seam = min(joint,min(abs(z+.554),abs(z+2.31)));
      float motor = smoothstep(.89,1.31,x)*(1.-smoothstep(2.33,2.54,x));
      color*=mix(1.,shade*(.73+.27*smoothstep(.012,.116,joint))*(.4+.6*smoothstep(.012,.026,seam)),motor);
      if(coating.a > .5) {
        // A reflected strip of atmosphere across the cabin windows.
        float band = r.y+.14*r.x+.24;
        float horizon = smoothstep(.35,.39,band)*(1.-smoothstep(.38,.82,band));
        color = .29*tint + vec3(.015,.035,.069)*sky + vec3(.073,.18,.33)*horizon
          + rim*vec3(.08,.16,.34) + highlight*vec3(.48,.77,.85);
      }
      float grain = fract(52.982*fract(dot(floor(pt*144.),vec3(.06711,.00584,.326))));
      color *= occlusion * (.93+grain*.145);
      // Blue spill across the rear engine hardware.
      float d = length(vec3(x-1.682,pt.y-.025,pt.z-3.65));
      color += vec3(.005,.044,.175)*exp(-8.*max(0.,d-.48));
      if(coating.a > 1.5) color = tint*1.38;
      gl_FragColor = vec4(color,1.);
      #include <colorspace_fragment>
    }
  `,
  })

// Each exhaust uses a camera-facing plume and an additive lens bloom.
// Both are batched so the engine effects cost one additional draw call.
function buildExhaust() {
  const geo = new THREE.BufferGeometry(),
    positions = [],
    uv = [],
    data = []
  function quad(x, y, z, size, type) {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      positions.push(x, y, z)
      uv.push(i === 0 || i === 3 ? -1 : 1, i < 2 ? -1 : 1)
      data.push(size, type)
    }
  }
  for (const s of [-1, 1]) {
    quad(s * 1.682, 0.025, 3.69, 2.39, 0)
    quad(s * 1.682, 0.025, 3.69, 0.59, 1)
    quad(s * 4.875, -0.22, 3.431, 0.39, 0)
  }
  quad(0, -0.055, 3.42, 0.97, 0)
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setAttribute('fx', new THREE.Float32BufferAttribute(data, 2))
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    depthWrite: false,
    transparent: true,
    blending: THREE.AdditiveBlending,
    uniforms: { clock: { value: 0 }, power: { value: 0 } },
    vertexShader: `
      attribute vec2 fx;
      varying vec2 st;
      varying float kind, intensity;
      uniform float power;
      void main() {
        st=uv;
        kind=fx.y;
        vec4 p=modelViewMatrix*vec4(position,1.);
        vec3 axis=normalize(modelViewMatrix[2].xyz);
        vec3 eye=normalize(-p.xyz);
        float scale=length(modelViewMatrix[0].xyz);
        intensity=smoothstep(-.2,.7,dot(axis,eye));
        if(kind<.5) {
          p.xy+=uv*fx.x*scale;
          p.z+=.33*fx.x*scale;
        } else {
          st.y=uv.y*.5+.5;
          vec3 right=cross(eye,axis);
          right=normalize(right+vec3(.0001,0.,0.));
          p.xyz+=scale*(fx.x*uv.x*right+axis*st.y*(4.18+power*4.8));
          intensity=.996;
        }
        gl_Position=projectionMatrix*p;
      }
    `,
    fragmentShader: `
      varying vec2 st;
      varying float kind, intensity;
      uniform float clock, power;
      void main(){
        float x=abs(st.x), y=abs(st.y);
        float f=1.+.03*sin(clock*27.)+.022*sin(clock*59.);
        vec3 color;
        if(kind<.5){
          float d=length(st);
          float flare=exp(-y*101.)*pow(1.-x,2.);
          color=vec3(.02,.39,1.)*(exp(-d*d*12.)*.49 + exp(-d*d*4.)*.126)
             +vec3(.29,.84,1.)*(exp(-d*d*83.)*.87+flare*.48);
          color*=1.-smoothstep(.78,1.,d);
        }else{
          float shock=.88+.12*sin(30.*y-clock*9.);
          float radial=x/(1.-y*.55);
          float edge=pow(max(0.,1.-radial*radial),2.);
          color=vec3(.016,.482,.949)*edge*shock*(1.-y)
                +vec3(.63,1.,1.)*exp(-radial*radial*9.-y*4.9)*shock;
        }
        gl_FragColor=vec4(color,f*intensity*(.762+power*.323));
      }
    `,
  })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.frustumCulled = false
  return mesh
}

export function createShip() {
  const model = new THREE.Group()
  const hull = new THREE.Mesh(buildHull(), hullMaterial())
  const exhaust = buildExhaust()
  model.add(hull, exhaust)
  const { power, clock } = exhaust.material.uniforms
  function update(dt, throttle, boost) {
    clock.value = (clock.value + dt) % 360
    power.value = THREE.MathUtils.damp(power.value, boost ? 1.93 : throttle, 12, dt)
  }
  function repaint({ base, stripe }) {
    hull.material.uniforms.base.value.setHex(base)
    hull.material.uniforms.stripe.value.setHex(stripe)
  }
  return { model, update, repaint }
}
