# 3. Which Fields of Mathematics Can Be Computed

The calculator has five topics, going from the basics up to the start of calculus.

---

## Arithmetic

**What it does:** works out the value of any expression made of numbers, one operation at a
time.

| Topic | Examples | Answer |
|---|---|---|
| The four operations | `(3 + 4) × 12 ÷ 7` | 12 |
| Powers and factorials | `2^10 − 5!` | 904 |
| Fractions | `1/3 + 1/4` | 7/12 ≈ 0.583 |
| Roots | `√(16)`, `(−8)^(1/3)` | 4, −2 |
| Logarithms | `ln(e) + log(100)` | 3 |
| Trigonometry, radians | `sin(π/2)` | 1 |
| Trigonometry, degrees | `sin(30)`, `cos(90)`, `tan(45)` | 0.5, 0, 1 |
| Degree sign (any mode) | `sin(30°)` | 0.5 |
| Inverse trigonometry | `asin(1)` · `asin(0.5)` in degrees | 1.570796327 rad · 30° |
| Absolute value | `abs(−7)` | 7 |
| Constants | π, e | 3.14159…, 2.71828… |
| Dividing by zero | `5/0` | ∞ |
| **Imaginary numbers** | `√(−4)`, `(3+2i)×(1−i)`, `i^2`, `e^(i×π)` | 2i, 5 − i, −1, −1 |

**The order of operations** is followed exactly: brackets → powers and roots → × and ÷ →
+ and −. The steps show this order clearly.

---

## Algebra

**What it does:** works with expressions that contain an unknown, like x. There are four
modes.

### Solve
Finds every value of the unknown that makes the equation true.

| Equation | Answer | How it is shown |
|---|---|---|
| `2x + 3 = 7` | x = 2 | Move to one side, factor |
| `x² − 5x + 6 = 0` | x = 3, x = 2 | Factor into (x − 2)(x − 3) |
| `x² = 2` | x = ±√2 | Quadratic formula, Δ = 8 |
| `x³ + x = 0` | x = 0, x = ±i | Factor into x(x² + 1) |
| `x² + 1 = 0` | x = ±i | Δ = −4, so √−4 = 2i |
| `x² + 2x + 5 = 0` | x = −1 ± 2i | Δ = −16, so √−16 = 4i |
| `x³ = 1` | x = 1, x = −½ ± (√3/2)i | Factor, then imaginary roots |
| `sin(x) = 0` | x = nπ (radians) or 180°n (degrees) | n stands for any whole number |
| `sin(x) = 1/2` (degrees) | x = 30° + 360°n, 150° + 360°n | Angles converted, then solved |
| `tan(x) = 1` (degrees) | x = 45° + 180°n | The tangent repeats every 180° |
| `sin(x) = 2` | No real solution | A sine is never more than 1 |

**About imaginary roots:** if the discriminant Δ = b² − 4ac of a quadratic is negative, no
real number works, so the roots are imaginary. They always come in pairs, a + bi and a − bi.

### Simplify
`(x² − 1)/(x − 1)` → **x + 1**  ·  `sin²(x) + cos²(x)` → **1**

### Expand
`(x + 1)³` → **x³ + 3x² + 3x + 1**

### Factor
`x⁴ − 1` → **(x² + 1)(x − 1)(x + 1)**

---

## Derivatives

**What it does:** finds the derivative — the rate at which a function changes. You can
choose the variable and the order (1st up to 10th derivative).

Every rule is applied all the way down, so eˢⁱⁿ⁽ˣ²⁾/(x² + 1) shows the quotient rule and then two
chain rules inside it.

| Rule | Example | Derivative |
|---|---|---|
| Power rule | x³ | 3x² |
| Sum rule | x³ + 2x | 3x² + 2 |
| Constant multiple | 3 cos(x) | −3 sin(x) |
| Product rule | x² sin(x) | 2x sin(x) + x² cos(x) |
| Quotient rule | (x + 1)/(x − 1) | −2/(x − 1)² |
| Chain rule | sin(x²) | 2x cos(x²) |
| Chain rule | √(1 + x²) | x/√(x² + 1) |
| Exponential rule | e^(3x) | 3e^(3x) |
| Table of derivatives | ln(x) | 1/x |
| Logarithmic differentiation | xˣ | xˣ(ln(x) + 1) |
| Higher order | x³ + 2x, order 3 | 6 |

---

## Integrals

**What it does:** finds antiderivatives and areas under curves. There are two modes.

### Indefinite integrals (antiderivatives)
The answer always ends with **+ C**, and every answer is checked by differentiating it back.

| Integral | Answer | Method named |
|---|---|---|
| ∫ x² + 3x dx | x³/3 + 3x²/2 + C | Term by term |
| ∫ x cos(x²) dx | sin(x²)/2 + C | Substitution |
| ∫ x² eˣ dx | (x² − 2x + 2)eˣ + C | Parts, twice |
| ∫ e²ˣ cos(3x) dx | (2 cos 3x + 3 sin 3x)e²ˣ/13 + C | Parts, until the integral comes back |
| ∫ (3x + 5)/(x² + x − 2) dx | (8/3) ln\|x − 1\| + (1/3) ln\|x + 2\| + C | Partial fractions |
| ∫ (2x + 3)/(x² + 2x + 5) dx | ln(x² + 2x + 5) + ½ arctan((x + 1)/2) + C | Completing the square |
| ∫ sin³x cos²x dx | cos⁵x/5 − cos³x/3 + C | Trig identity, then substitution |
| ∫ sin²x dx | x/2 − sin(2x)/4 + C | Half-angle formula |
| ∫ √(4 − x²) dx | x√(4 − x²)/2 + 2 arcsin(x/2) + C | Trig substitution |
| ∫ 1/x dx | ln\|x\| + C | Standard integral |
| ∫ 1/(2 + cos x) dx | (2/√3) arctan(tan(x/2)/√3) + C | Half-angle substitution |
| ∫ √(tan x) dx | Logs and arctans of √(tan x) | Substitution, then a quartic split with √2 |
| ∫ x²/√(−x² + 3x − 2) dx | (19/8) arcsin(2x − 3) − … + C | Matching a trial answer with the same root |
| ∫ eˣ(1/x + ln x) dx | eˣ ln x + C | Working backwards from the product rule |
| ∫ e^(−x²) dx | (√π/2) erf(x) + C | A named function, explained in the steps |
| ∫ xˣ dx | No formula found | Suggests using limits instead |

Some answers need a function with a name of its own, because no everyday function will do: erf, erfi,
Si, Ci, Ei, li, the Fresnel integrals S and C, and Li₂. The steps say what each one means.

The calculator is tested on 191 hard integrals from the MIT Integration Bee, McGill finals, Wikibooks
and Wikipedia. They are listed in `scripts/hard-integrals.mjs`.

### Definite integrals (areas)
You give a lower and upper bound. Bounds can be numbers, expressions like π/2, or **∞**.

| Integral | Answer | Method |
|---|---|---|
| ∫₀¹ x² dx | 1/3 | F(1) − F(0) |
| ∫₀^π sin(x) dx | 2 | F(π) − F(0) |
| ∫₁^∞ 1/x² dx | 1 | Limit at infinity |
| ∫₀^∞ e^(−x) dx | 1 | Limit at infinity |
| ∫₀¹ 1/√x dx | 2 | Infinite at one end, still works |
| ∫₀¹ x ln(x) dx | −1/4 | Limit at the lower end |
| ∫₋∞^∞ 1/(x² + 1) dx | π | Limits at both ends |
| ∫₀^2π \|1 + 2 sin x\| dx | 4√3 + 2π/3 | Split where the sign changes |
| ∫₀^(5π/2) 1/(2 + cos x) dx | 7π√3/9 | Antiderivative jumps, so take it in pieces |
| ∫₀¹ ln(1 + x)/(1 + x²) dx | (π/8) ln 2 | x = tan t, then the mirror trick |
| ∫₀^π x sin x/(1 + cos²x) dx | π²/4 | Mirror trick |
| ∫₀^2π (sin x + cos x)¹¹ dx | 0 | Symmetry |
| ∫₀^∞ sin(x)/x dx | π/2 | Dirichlet integral |
| ∫₀^∞ x³/(eˣ − 1) dx | π⁴/15 | Zeta function |
| ∫₀^∞ e⁻ˣ ln x dx | −γ | Derivative of the gamma function |
| ∫₀¹ e^(−x²) dx | (√π/2) erf(1) ≈ 0.7468 | Named function |
| ∫₀¹ xˣ dx | ≈ 0.7834 | Measured, because there is no formula |

Every exact answer is compared with the measured area before it is shown. Famous integrals are
explained and named, with the formula used. The calculator is tested on 188 hard definite integrals,
listed in `scripts/hard-definite.mjs`.

If the function blows up to infinity *inside* the interval (like 1/x² from −1 to 1), the
calculator says that it diverges, instead of giving a wrong number.

---

## Limits

**What it does:** finds the value a function gets closer and closer to as x approaches a
point. Three modes: **both sides**, **from the left** (x → a⁻), **from the right**
(x → a⁺). The point can be a number or ±∞.

| Limit | Answer | What is shown |
|---|---|---|
| sin(x)/x, x → 0 | 1 | 0/0 form, l'Hôpital's rule |
| (x² − 4)/(x − 2), x → 2 | 4 | Factor and cancel |
| x², x → 3 | 9 | Direct substitution |
| 1/x², x → 0 | ∞ | Both sides go to ∞ |
| (x − sin x)/x³, x → 0 | 1/6 | l'Hôpital's rule, three times |
| (1 + 1/x)ˣ, x → ∞ | e | Take logs, then l'Hôpital |
| 1/ln(x) − 1/(x − 1), x → 1 | 1/2 | One fraction, then l'Hôpital twice |
| √(x² + x) − x, x → ∞ | 1/2 | Multiply by the conjugate |
| 1/x, x → 0 | Does not exist | Left gives −∞, right gives +∞ |
| \|x\|/x, x → 0 | Does not exist | Left gives −1, right gives 1 |
| \|x\|/x, x → 0⁻ | −1 | One-sided limit |
| sin(1/x), x → 0 | Does not exist | Keeps oscillating |
| x sin(1/x), x → 0 | 0 | Squeezed between −\|x\| and \|x\| |

---

## What the calculator does *not* do (yet)

To be honest about its limits:

- **Degrees only in Arithmetic and Algebra.** Derivatives, Integrals and Limits always
  use radians, because the calculus rules only hold in radians. There is no gradians mode.
- **Imaginary numbers** work in Arithmetic and Algebra, but Derivatives, Integrals and
  Limits work with real numbers only.
- **One variable at a time** — no systems of equations (like solving for x and y together),
  no partial derivatives, no double integrals.
- **Some unusual functions get an answer without full working.** The page says so when that happens.
- **Algebra shows fewer steps than calculus.** Solving a cubic, for example, shows the factors but
  not how each one was found.
- **No matrices, statistics or differential equations.**
- Definite integrals with no formula are given as a **decimal**, not an exact value.
