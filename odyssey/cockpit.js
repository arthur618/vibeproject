import * as T from 'three'

// The windscreen and the instrument binnacle have independent widths. This keeps
// the front pillars in view without squeezing the flight display on narrow screens.
const black = 0x080f19,
  gasket = 0x111d2c,
  alloy = 0x567087,
  silver = 0xb4c4d1,
  hull = 0x2e3e50,
  enamel = 0xc55b22
const ice = [0x95faff, 1],
  blue = [0x279fdc, 1],
  amber = [0xffae41, 1],
  status = [0xa8ffdd, 2]
const vec = (x, y, z) => new T.Vector3(x, y, z)
const X = vec(1, 0, 0),
  Z = vec(0, 0, 1)

function builder(material) {
  const positions = [],
    normals = [],
    colors = [],
    indices = [],
    color = new T.Color()
  const matrix = new T.Matrix4()
  function frame(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    matrix.makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)
  }
  const n = vec(),
    delta = vec(),
    v = vec()
  function face(a, b, c, d, mat, smooth) {
    const offset = positions.length / 3
    if (!smooth) n.subVectors(b, a).cross(delta.subVectors(c, a)).normalize().transformDirection(matrix)
    color.setHex(mat[0] ?? mat, T.LinearSRGBColorSpace)
    let k = 0
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      if (smooth) n.copy(smooth[k++]).transformDirection(matrix)
      v.copy(p).applyMatrix4(matrix)
      positions.push(v.x, v.y, v.z)
      normals.push(n.x, n.y, n.z)
      colors.push(color.r, color.g, color.b, mat[1] ?? 0)
    }
    indices.push(offset, offset + 1, offset + 2)
    if (d) indices.push(offset, offset + 2, offset + 3)
  }
  function ring(a, b, mat, from, to) {
    for (let i = 0; i < a.length; i++) {
      const j = (i + 1) % a.length
      face(a[i], a[j], b[j], b[i], mat, from && [from[i], from[j], to[j], to[i]])
    }
  }
  function cap(row, mat) {
    for (let i = 2; i < row.length; i++) face(row[0], row[i - 1], row[i], null, mat)
  }
  function panel(x, y, z, w, h, d, mat, r = 0, b = 0) {
    const layer = (depth, shrink) => {
      const u = w / 2 - shrink,
        v = h / 2 - shrink,
        t = Math.max(0.0001, r - shrink * 0.55)
      const coords = r
        ? [
            [u - t, v],
            [-u + t, v],
            [-u, v - t],
            [-u, -v + t],
            [-u + t, -v],
            [u - t, -v],
            [u, -v + t],
            [u, v - t],
          ]
        : [
            [u, v],
            [-u, v],
            [-u, -v],
            [u, -v],
          ]
      return coords.map(([dx, dy]) => vec(x + dx, y + dy, z + depth))
    }
    const back = layer(-d, 0),
      lip = layer(-b, 0),
      top = b ? layer(0, b) : lip
    ring(back, lip, mat)
    if (b) ring(lip, top, mat)
    cap(top, mat)
  }
  // Sweep circular and oval profiles along the struts, cable looms and handles.
  function tube(points, r, mat, depth = r, sides = 8, axis = Z) {
    let prev, previousNormals
    for (let i = 0; i < points.length; i++) {
      const direction = points[Math.min(points.length - 1, i + 1)].clone().sub(points[Math.max(0, i - 1)])
      const u = direction.clone().cross(axis).normalize()
      const v = u.clone().cross(direction).normalize()
      const radial = points.length > 2 ? [] : null
      const row = Array.from({ length: sides }, (_, j) => {
        const a = (j * 2 * Math.PI) / sides
        if (radial)
          radial.push(
            u
              .clone()
              .multiplyScalar(Math.cos(a) / r)
              .addScaledVector(v, Math.sin(a) / depth),
          )
        return points[i]
          .clone()
          .addScaledVector(u, r * Math.cos(a))
          .addScaledVector(v, depth * Math.sin(a))
      })
      if (prev) ring(prev, row, mat, previousNormals, radial)
      if ((i === 0 && axis !== X) || i === points.length - 1) cap(row, mat)
      prev = row
      previousNormals = radial
    }
  }
  function button(x, y, z, r, d, mat, sides = 12) {
    tube([vec(x, y, z - d), vec(x, y, z)], r, mat, r, sides, X)
  }
  function bolt(x, y, z, size = 0.01) {
    button(x, y, z + 0.001, size, 0.003, black, 8)
    button(x, y, z + 0.003, size * 0.7, 0.003, silver, 6)
    button(x, y, z + 0.0035, size * 0.34, 0.001, black, 6)
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    g.setAttribute('paint', new T.Float32BufferAttribute(colors, 4))
    g.setIndex(indices)
    return new T.Mesh(g, material)
  }
  return { frame, panel, tube, button, bolt, finish }
}

function canopy(material) {
  const { frame, panel, tube, button, bolt, finish } = builder(material)
  for (const s of [-1, 1]) {
    // The curved A post carries an outer pressure seal, a metal spar with a
    // recessed harness, a brushed lip, then the inner light guide.
    const path = new T.CatmullRomCurve3([
      vec(0.69, -0.55, -1.13),
      vec(0.84, -0.31, -0.99),
      vec(0.93, -0.01, -0.91),
      vec(0.9, 0.26, -0.84),
      vec(0.78, 0.43, -0.79),
      vec(0.55, 0.54, -0.76),
      vec(0.24, 0.61, -0.71),
      vec(0, 0.62, -0.7),
    ])
    function rail(a, b, dx, dz, r, d, mat, count = 32) {
      tube(
        Array.from({ length: count + 1 }, (_, i) => {
          const t = a + ((b - a) * i) / count,
            p = path.getPoint(t),
            n = path.getTangent(t)
          return vec(s * (p.x + n.y * dx), p.y - n.x * dx, p.z + dz)
        }),
        r,
        mat,
        d,
        8,
      )
    }
    frame()
    rail(0, 1, 0, -0.018, 0.07, 0.055, black)
    rail(0, 1, -0.057, 0.002, 0.009, 0.015, silver)
    rail(0, 1, -0.04, 0.009, 0.017, 0.017, hull)
    rail(0, 1, 0.025, 0.009, 0.048, 0.043, alloy)
    rail(0, 1, 0.06, 0.02, 0.011, 0.021, gasket)
    rail(0, 1, 0.015, 0.048, 0.023, 0.009, gasket)
    rail(0.06, 0.83, 0.016, 0.059, 0.006, 0.006, enamel)
    rail(0, 1, -0.019, 0.031, 0.012, 0.013, black)
    for (const [a, b] of [
      [0.05, 0.2],
      [0.215, 0.29],
      [0.46, 0.6],
      [0.62, 0.69],
      [0.71, 0.85],
    ])
      rail(a, b, -0.019, 0.044, 0.0038, 0.003, ice, 8)
    for (const t of [0.13, 0.2, 0.3, 0.452, 0.61, 0.7, 0.86]) {
      rail(t - 0.012, t + 0.012, 0.017, 0.026, 0.048, 0.045, hull, 2)
      rail(t - 0.012, t - 0.009, 0.017, 0.027, 0.049, 0.046, silver, 1)
      const p = path.getPoint(t),
        n = path.getTangent(t)
      bolt(s * (p.x + n.y * 0.017), p.y - n.x * 0.017, p.z + 0.071)
    }
    // Rounded grab rail on two stanchions.
    const grip = new T.CatmullRomCurve3([
      vec(s * 0.815, -0.336, -0.982),
      vec(s * 0.738, -0.272, -0.923),
      vec(s * 0.752, -0.224, -0.9),
      vec(s * 0.795, -0.113, -0.864),
      vec(s * 0.83, -0.087, -0.86),
      vec(s * 0.913, -0.08, -0.915),
    ])
    tube(grip.getPoints(16), 0.014, silver)
    tube([grip.getPoint(0.28), grip.getPoint(0.68)], 0.021, gasket)
    for (let i = 0; i < 8; i++) {
      const t = 0.29 + i * 0.052
      tube([grip.getPoint(t), grip.getPoint(t + 0.018)], 0.022, i === 0 || i === 7 ? enamel : hull)
    }
    // Continuous sill and overhead cross member, extending behind the pilot.
    frame(s * 0.946, -0.6, 0, 0, (-s * Math.PI) / 2)
    panel(0, -0.1, 0, 2.15, 1, 0.21, gasket, 0.09, 0.025)
    panel(0, 0.141, 0.04, 2.06, 0.39, 0.105, hull, 0.06, 0.023)
    panel(0, 0.32, 0.06, 2.09, 0.056, 0.1, alloy, 0.015, 0.01)
    panel(0, 0.285, 0.061, 2.04, 0.019, 0.03, black)
    panel(0, 0.285, 0.062, 1.98, 0.005, 0.009, blue)
    for (let i = -2; i <= 2; i++) {
      const x = i * 0.39
      panel(x, 0.112, 0.056, 0.382, 0.28, 0.022, gasket, 0.027, 0.008)
      panel(x, 0.147, 0.063, 0.32, 0.144, 0.01, black, 0.02)
      if (i % 2 === 0) {
        for (let j = 0; j < 7; j++)
          panel(x - 0.12 + j * 0.04, 0.147, 0.068, 0.024, 0.09, 0.013, hull, 0.008, 0.004)
      } else {
        panel(x, 0.147, 0.068, 0.304, 0.127, 0.015, hull, 0.014, 0.004)
        panel(x, 0.148, 0.08, 0.184, 0.065, 0.027, black, 0.012, 0.004)
        panel(x, 0.149, 0.081, 0.14, 0.011, 0.002, amber)
        for (const k of [-1, 1]) bolt(x + 0.12 * k, 0.147, 0.068, 0.012)
        for (let j = 0; j < 8; j++)
          panel(x - 0.106 + j * 0.03, 0.044, 0.067, 0.017, 0.018, 0.014, j < 5 ? blue : black, 0.003)
      }
      for (const k of [-1, 1]) bolt(x + k * 0.157, 0.022, 0.056)
    }
    for (const x of [-0.56, 0.51]) {
      tube([vec(x, 0.335, 0), vec(x + 0.12, 1.2, 0.18)], 0.033, hull, 0.05)
      tube([vec(x - 0.028, 0.335, 0.02), vec(x + 0.092, 1.2, 0.2)], 0.007, silver)
      panel(x, 0.342, 0.044, 0.14, 0.11, 0.1, alloy, 0.028, 0.009)
      bolt(x, 0.36, 0.044, 0.017)
    }
    panel(0, 1.26, 0.2, 2.04, 0.16, 0.14, hull, 0.025, 0.012)
    panel(0, 1.193, 0.218, 2.02, 0.014, 0.07, alloy)
    panel(0, 1.225, 0.216, 1.95, 0.005, 0.024, ice)
    frame()
    tube([vec(s * 0.9, 0.305, -0.845), vec(s * 0.844, 0.519, -0.61), vec(s * 0.8, 0.61, -0.46)], 0.029, hull)
    tube(
      [vec(s * 0.934, -0.18, -0.934), vec(s * 0.934, -0.25, -0.78), vec(s * 0.923, -0.27, -0.51)],
      0.046,
      black,
    )
    // Two raked switch boxes flank the main display.
    frame(s * 0.762, -0.588, -1.064, -0.31, -s * 0.26)
    panel(0, -0.132, -0.04, 0.66, 0.61, 0.33, black, 0.091, 0.025)
    panel(0, -0.093, 0, 0.573, 0.488, 0.17, hull, 0.052, 0.017)
    panel(0, 0.12, 0.015, 0.528, 0.042, 0.058, gasket, 0.009, 0.004)
    panel(0, 0.12, 0.017, 0.49, 0.004, 0.004, blue)
    panel(0, -0.058, 0.008, 0.535, 0.29, 0.032, gasket, 0.03, 0.006)
    const x = -s * 0.137
    button(x, 0, 0.022, 0.096, 0.04, black, 36)
    button(x, 0, 0.027, 0.086, 0.009, alloy, 36)
    button(x, 0, 0.031, 0.079, 0.008, black, 36)
    for (let j = 0; j < 23; j++) {
      const t = (j - 11) * 0.21
      panel(x + Math.sin(t) * 0.065, Math.cos(t) * 0.065, 0.034, 0.008, 0.008, 0.004, [
        j > 18 ? amber[0] : ice[0],
        (s === 1 ? 4 : 3) + j / 24,
      ])
    }
    button(x, 0, 0.041, 0.041, 0.012, hull, 24)
    button(x, 0, 0.043, 0.031, 0.003, gasket, 24)
    panel(x, 0.021, 0.045, 0.006, 0.026, 0.004, ice)
    for (let j = 0; j < 9; j++) {
      panel(s * (0.185 - j * 0.046), -0.137, 0.022, 0.034, 0.041, 0.021, hull, 0.006, 0.004)
      panel(s * (0.185 - j * 0.046), -0.134, 0.024, 0.019, 0.005, 0.003, j % 4 === 0 ? amber : blue)
    }
    for (let j = 0; j < 5; j++) {
      const k = s * (0.018 + j * 0.049)
      panel(k, -0.005, 0.022, 0.044, 0.157, 0.02, black, 0.006)
      panel(
        k,
        0.052,
        0.024,
        0.03,
        0.009,
        0.004,
        (j + (s === 1 ? 0 : 2)) % 4 === 0 ? amber : j === 2 ? alloy : status,
      )
      panel(k, -0.015, 0.035, 0.028, 0.074, 0.015, hull, 0.004, 0.003)
      panel(k, j % 3 === 0 ? -0.033 : 0.003, 0.05, 0.024, 0.027, 0.016, silver, 0.004, 0.003)
    }
    for (const k of [-1, 1]) bolt(k * 0.253, 0.084, 0.01)
  }
  frame()
  panel(0, -0.923, -1.125, 1.94, 0.9, 0.205, black, 0.05, 0.03)
  panel(0, -1.12, -0.68, 1.93, 0.65, 0.67, gasket)
  panel(0, -0.893, -0.812, 1.22, 0.226, 0.24, black, 0.055, 0.013)
  // Recessed service keys in the lower deck, visible when the pilot looks down.
  frame(0, -0.788, -0.785, -1.35)
  panel(0, 0, 0.012, 0.98, 0.2, 0.08, hull, 0.03, 0.009)
  for (const s of [-1, 1]) {
    panel(s * 0.27, 0, 0.016, 0.37, 0.14, 0.048, gasket, 0.021, 0.006)
    for (let j = 0; j < 6; j++) {
      const x = s * (0.136 + j * 0.053)
      panel(x, 0, 0.03, 0.042, 0.082, 0.022, black, 0.005, 0.003)
      panel(x, 0.017, 0.034, 0.026, 0.011, 0.008, j === 5 ? amber : j < 3 ? blue : hull)
    }
    bolt(s * 0.058, 0, 0.014, 0.011)
  }
  frame()
  panel(0, 0.785, -0.672, 1.52, 0.24, 0.105, gasket, 0.06, 0.015)
  panel(0, 0.671, -0.647, 1.25, 0.042, 0.05, alloy, 0.012, 0.005)
  // Pressure lock between the halves of the overhead hoop.
  frame(0, 0.626, -0.59, 0.6)
  panel(0, 0, 0, 0.297, 0.145, 0.122, hull, 0.024, 0.009)
  panel(0, 0, 0.009, 0.202, 0.102, 0.027, gasket, 0.018, 0.007)
  panel(0, 0, 0.016, 0.158, 0.036, 0.012, enamel, 0.007, 0.004)
  panel(0, 0, 0.017, 0.129, 0.006, 0.003, amber)
  for (const s of [-1, 1]) bolt(s * 0.122, 0, 0, 0.011)
  // Narrow demister manifold between the forward glazing and the cowl.
  frame(0, -0.478, -1.185, -1.5)
  panel(0, 0, 0.004, 0.916, 0.212, 0.053, gasket, 0.032, 0.008)
  panel(0, 0, 0.009, 0.726, 0.12, 0.02, black, 0.017, 0.006)
  for (let i = -9; i <= 9; i++) panel(i * 0.035, 0, 0.016, 0.014, 0.099, 0.012, hull, 0.005, 0.003)
  return finish()
}

function consolePanel(material) {
  const { panel, bolt, finish } = builder(material)
  panel(0, -0.145, -0.026, 1.056, 0.59, 0.147, black, 0.065, 0.013)
  panel(0, -0.119, -0.018, 1.04, 0.49, 0.068, alloy, 0.045, 0.012)
  panel(0, -0.13, -0.009, 1.023, 0.505, 0.036, hull, 0.046, 0.008)
  panel(0, 0, -0.002, 0.925, 0.229, 0.014, black, 0.016, 0.006)
  panel(0, 0.137, 0.016, 0.96, 0.019, 0.117, gasket, 0.008, 0.005)
  panel(0, 0.135, 0.017, 0.353, 0.003, 0.003, ice)
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) bolt(s * 0.484, j * 0.082, -0.009, 0.011)
    for (let i = 0; i < 6; i++)
      panel(s * 0.484, 0.042 - i * 0.017, 0.001, 0.02, 0.009, 0.013, i === 0 ? amber : i < 4 ? blue : black)
    for (let i = 0; i < 7; i++) {
      const x = s * (0.037 + i * 0.07)
      panel(x, -0.178, 0.004, 0.061, 0.054, 0.015, gasket, 0.009, 0.004)
      panel(x, -0.165, 0.006, 0.036, 0.005, 0.005, i % 4 === 0 ? amber : ice)
    }
  }
  return finish()
}

export function createCockpit() {
  const model = new T.Group(),
    screen = new T.Group()
  const uniforms = {
    lightTint: { value: new T.Color() },
    clock: { value: 0 },
    power: { value: 0 },
    bank: { value: 0 },
    opacity: { value: 1 },
  }
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
    uniforms,
    vertexShader: `
      attribute vec4 paint;
      varying vec4 pigment;
      varying vec3 n,p;
      void main(){
        n=normalize(normalMatrix*normal * mat3(viewMatrix));
        vec4 eye=modelViewMatrix*vec4(position,1.);
        p=eye.xyz*mat3(viewMatrix);
        pigment=paint;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader: `
      varying vec4 pigment;
      varying vec3 n,p;
      uniform vec3 lightTint;
      uniform float clock,power,bank,opacity;
      void main(){
        vec3 v=normalize(-p), N=faceforward(normalize(n),-v,n);
        vec3 R=reflect(-v,N);
        float edge=pow(max(0.,1.-abs(dot(N,v))),3.);
        vec3 sky=.7*sqrt(lightTint)+.3*vec3(.68,.85,1.);
        vec3 light=normalize(vec3(.42+bank*.38,.9,-.47));
        float sun=max(0.,dot(R,light));
        float rim=smoothstep(.12,.92,R.y);
        vec3 base=pigment.rgb*(vec3(.29,.35,.47)+sky*(.87*max(dot(light,N),0.)+.26*rim));
        float bands=1.-smoothstep(.008,.11,abs(R.y+.12+bank*.12));
        float rail=1.-smoothstep(.06,.52,abs(R.x+.26));
        base+=sky*(.15*rim+.09*bands+.63*pow(sun,16.)+.25*edge)*(.19+pigment.b);
        base+=mix(vec3(.22,.38,.52),sky,.19)*rail*pigment.b*(.22+smoothstep(-.54,.31,p.y));
        // The broad window catches the local planet colour on curved trim.
        base+=lightTint*(.14+.24*pigment.b)*smoothstep(.14,.96,-R.z+.10*R.y);
        float panel=1.-smoothstep(.02,.22,abs(p.y+.50));
        base+=vec3(.012,.055,.083)*panel*(1.-smoothstep(.17,.65,abs(p.x)));
        base+=vec3(.013,.066,.105)*(1.+power*.6)*max(0.,-N.y);
        float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
        base+=(noise-.5)*.027;
        if(pigment.a>.5)base=pigment.rgb;
        if(pigment.a>1.5)base*=.87+.13*sin(clock*3.+p.x*41.);
        // Integer channels select the two instruments. Fractional values
        // encode the segment position along a sweep, from zero to one.
        if(pigment.a>=3.) {
          float level=pigment.a>=4.? .46+bank*.43 : .13+.82*power;
          base*=mix(.21,1.,step(fract(pigment.a),level));
        }
        gl_FragColor=vec4(base,opacity);
      }`,
  })
  const shell = canopy(material)
  screen.rotation.x = -0.23
  screen.add(consolePanel(material))
  model.add(shell, screen)
  // On foot, fade the entire cabin as a single silhouette. A depth-only
  // pass during the transition keeps rear faces from showing through.
  const depthMaterial = new T.MeshBasicMaterial({ side: T.DoubleSide, colorWrite: false })
  const masks = new Map()
  function fade(walk) {
    const opacity = 1 - T.MathUtils.clamp(walk, 0, 1)
    model.visible = opacity > 0
    uniforms.opacity.value = opacity
    function apply(mesh) {
      if (!mesh.isMesh) return
      if (mesh.material !== material) {
        mesh.material.transparent = true
        mesh.material.opacity = opacity
      }
      if (opacity < 1 && !masks.has(mesh)) {
        const mask = new T.Mesh(mesh.geometry, depthMaterial)
        mesh.add(mask)
        masks.set(mesh, mask)
      }
      if (masks.has(mesh)) masks.get(mesh).visible = opacity < 1
    }
    apply(shell)
    screen.children.forEach(apply)
  }
  function update(aspect, timeSec = 0, tint = 0x94cbff, throttle = 0, bank = 0, walk = 0) {
    fade(walk)
    shell.scale.x = (aspect * 9) / 16
    // Pull the floating display towards the pilot in a narrow viewport,
    // clear of both posts. Scaling about the eye preserves its angular size.
    const depth = 0.81 + 0.19 * T.MathUtils.smoothstep(aspect, 0.9, 1.6)
    const width = Math.min(1.04, aspect * 1.1),
      height = Math.min(1, 0.13 + 0.85 * width)
    screen.scale.set(width * depth, height * depth, depth)
    screen.position.set(0, (-0.499 - 0.112 * (1 - height)) * depth, -1.01 * depth)
    uniforms.lightTint.value.set(tint)
    uniforms.clock.value = timeSec
    uniforms.power.value = throttle
    uniforms.bank.value = bank
  }
  update(16 / 9)
  return { model, screen, update }
}
