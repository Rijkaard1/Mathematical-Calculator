// Named functions that have no formula in everyday functions, worked out numerically.

const EULER = 0.5772156649015329
const TINY = 1e-300

export function erf(x) {
  if (x < 0) return -erf(-x)
  if (x > 6) return 1
  if (x < 2.5) {
    let t = x
    let s = x
    for (let n = 1; n < 100 && Math.abs(t) > 1e-17 * Math.abs(s); n++) {
      t *= (-x * x) / n
      s += t / (2 * n + 1)
    }
    return (2 / Math.sqrt(Math.PI)) * s
  }
  let f = 0
  for (let k = 60; k > 0; k--) f = k / 2 / (x + f)
  return 1 - Math.exp(-x * x) / Math.sqrt(Math.PI) / (x + f)
}

export function erfi(x) {
  if (Math.abs(x) > 26) return x > 0 ? Infinity : -Infinity
  let t = x
  let s = x
  for (let n = 1; n < 2000 && Math.abs(t) > 1e-17 * Math.abs(s); n++) {
    t *= (x * x) / n
    s += t / (2 * n + 1)
  }
  return (2 / Math.sqrt(Math.PI)) * s
}

/** Ci(x) and Si(x) for x > 0. */
function cisi(x) {
  if (x > 2) {
    // Continued fraction for E₁(ix)
    let [br, bi] = [1, x]
    let [cr, ci] = [1 / TINY, 0]
    let m = br * br + bi * bi
    let [dr, di] = [br / m, -bi / m]
    let [hr, hi] = [dr, di]
    for (let i = 1; i < 300; i++) {
      const a = -i * i
      br += 2
      ;[dr, di] = [a * dr + br, a * di + bi]
      m = dr * dr + di * di
      ;[dr, di] = [dr / m, -di / m]
      m = cr * cr + ci * ci
      ;[cr, ci] = [br + (a * cr) / m, bi - (a * ci) / m]
      const [er, ei] = [cr * dr - ci * di, cr * di + ci * dr]
      ;[hr, hi] = [hr * er - hi * ei, hr * ei + hi * er]
      if (Math.abs(er - 1) + Math.abs(ei) < 1e-16) break
    }
    const [c, s] = [Math.cos(x), Math.sin(x)]
    return [-(c * hr + s * hi), Math.PI / 2 + c * hi - s * hr]
  }
  let [si, ci] = [0, EULER + Math.log(x)]
  let t = 1
  for (let k = 1; k < 60; k++) {
    t *= x / k
    const sign = k % 4 === 1 || k % 4 === 0 ? 1 : -1
    if (k % 2) si += (sign * t) / k
    else ci += (sign * t) / k
  }
  return [ci, si]
}

export const Si = (x) => (x === 0 ? 0 : x < 0 ? -cisi(-x)[1] : cisi(x)[1])
export const Ci = (x) => (x === 0 ? -Infinity : cisi(Math.abs(x))[0])

export function Ei(x) {
  if (x === 0) return -Infinity
  if (x < -1) {
    const y = -x
    let f = 0
    for (let k = 120; k > 0; k--) f = k / (1 + k / (y + f))
    return -Math.exp(-y) / (y + f)
  }
  if (x > 40) {
    let t = 1
    let s = 1
    for (let k = 1; k < 40 && k < x; k++) s += t *= k / x
    return (Math.exp(x) / x) * s
  }
  let t = 1
  let s = 0
  for (let k = 1; k < 250; k++) {
    t *= x / k
    s += t / k
  }
  return EULER + Math.log(Math.abs(x)) + s
}

export const li = (x) => (x === 0 ? 0 : x < 0 ? NaN : Ei(Math.log(x)))

/** Fresnel integrals: S(x) = ∫₀ˣ sin(πt²/2) dt and C(x) with a cosine. */
function fresnel(x) {
  const y = Math.abs(x)
  const sign = x < 0 ? -1 : 1
  if (y < 2.4) {
    const q = (Math.PI / 2) * y * y
    let t = y
    let [s, c] = [0, 0]
    for (let k = 0; k < 80; k++) {
      const term = (t / (2 * k + 1)) * (k % 4 < 2 ? 1 : -1)
      if (k % 2) s += term
      else c += term
      t *= q / (k + 1)
    }
    return [sign * s, sign * c]
  }
  const p = Math.PI * y * y
  let [br, bi] = [1, -p]
  let [cr, ci] = [1 / TINY, 0]
  let m = br * br + bi * bi
  let [dr, di] = [br / m, -bi / m]
  let [hr, hi] = [dr, di]
  let n = -1
  for (let k = 2; k < 200; k++) {
    n += 2
    const a = -n * (n + 1)
    br += 4
    ;[dr, di] = [a * dr + br, a * di + bi]
    m = dr * dr + di * di
    ;[dr, di] = [dr / m, -di / m]
    m = cr * cr + ci * ci
    ;[cr, ci] = [br + (a * cr) / m, bi - (a * ci) / m]
    const [er, ei] = [cr * dr - ci * di, cr * di + ci * dr]
    ;[hr, hi] = [hr * er - hi * ei, hr * ei + hi * er]
    if (Math.abs(er - 1) + Math.abs(ei) < 1e-16) break
  }
  // h·(y − iy), then (1+i)/2 · (1 − e^{iπy²/2} h)
  ;[hr, hi] = [y * hr + y * hi, y * hi - y * hr]
  const [c, s] = [Math.cos(p / 2), Math.sin(p / 2)]
  const [er, ei] = [1 - (c * hr - s * hi), -(c * hi + s * hr)]
  return [(sign * (er + ei)) / 2, (sign * (er - ei)) / 2]
}

export const FresnelS = (x) => fresnel(x)[0]
export const FresnelC = (x) => fresnel(x)[1]

/** The gamma function (Lanczos), which extends factorials: Γ(n) = (n − 1)! */
export function Gamma(x) {
  if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * Gamma(1 - x))
  if (Number.isInteger(x) && x < 23) {
    let r = 1
    for (let i = 2; i < x; i++) r *= i
    return r
  }
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7]
  const y = x - 1
  const t = y + 7.5
  return Math.sqrt(2 * Math.PI) * t ** (y + 0.5) * Math.exp(-t) * c.slice(1).reduce((s, k, i) => s + k / (y + i + 1), c[0])
}

/** The Riemann zeta function for x > 1. */
export function zeta(x) {
  const n = 30
  let s = 0
  for (let k = 1; k < n; k++) s += k ** -x
  return s + n ** (1 - x) / (x - 1) + n ** -x / 2 + (x * n ** (-x - 1)) / 12 - (x * (x + 1) * (x + 2) * n ** (-x - 3)) / 720 + (x * (x + 1) * (x + 2) * (x + 3) * (x + 4) * n ** (-x - 5)) / 30240
}

/** The dilogarithm, −∫₀ˣ ln(1 − t)/t dt. */
export function Li2(x) {
  if (x > 1) return NaN
  if (x === 1) return Math.PI ** 2 / 6
  if (x < -1) return -(Math.PI ** 2) / 6 - Math.log(-x) ** 2 / 2 - Li2(1 / x)
  if (x > 0.5) return Math.PI ** 2 / 6 - Math.log(x) * Math.log(1 - x) - Li2(1 - x)
  if (x < -0.5) return -Li2(x / (x - 1)) - Math.log(1 - x) ** 2 / 2
  let t = 1
  let s = 0
  for (let k = 1; k < 80; k++) {
    t *= x
    s += t / (k * k)
  }
  return s
}
