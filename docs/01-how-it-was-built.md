# 1. How the Calculator Was Built

This document explains how Mathematical Calculator was made: the tools it uses, how the
code is organised, and how a calculation travels from the moment you type it to the moment
the answer appears on the page.

---

## 1.1 The big picture

Mathematical Calculator is a **website**. It runs completely inside your web browser.
There is no server doing the maths in the background: when you press **Work it out**, your
own browser does all the work. This makes it fast, free to host, and able to work without
sending your input anywhere.

The project was built in three stages:

| Stage | What was done |
|---|---|
| **Stage 1 — Design** | The look of the site: an old mathematics book with parchment pages, old typefaces and a wax-seal button. At this stage the answers were only examples. |
| **Stage 2 — Engine** | The "brain" of the calculator, which really works out the answers and writes the steps. |
| **Stage 3 — Publishing** | Putting the site on the internet with GitHub Pages, so anyone can open it with a link. |

Later, **imaginary numbers** were added, so problems with no real answer (like x² + 1 = 0)
can still be solved. After that came a **degrees / radians switch** for trigonometry.

The site was then redesigned as a student's **exercise book**, all the wording was rewritten
in plain English, calculus got full step-by-step working, and movable graphs were added.

---

## 1.2 The tools used

| Tool | What it is | Why it is used |
|---|---|---|
| **React** | A popular library for building web pages out of small pieces called *components*. | Each part of the page (question, working, graph) is its own component, which keeps the code tidy. |
| **Vite** | A build tool for web projects. | Starts a fast local test server while developing, and packs everything into small files for publishing. |
| **math.js** | A maths library for JavaScript. | Reads (parses) what you type and works out numbers, including imaginary numbers. Used for Arithmetic and for quick number checks. |
| **nerdamer** | A *computer algebra system* — a library that can work with letters like x, not only numbers. | Solves equations, and simplifies, expands and factors. In calculus it is only a backup for functions outside the calculator's own rules. |
| **KaTeX** | A library that draws mathematical formulas. | Turns answers into proper maths writing, with real fractions, square-root signs and integral signs. |
| **Google Fonts** | Free web typefaces. | Supplies Andika (see the Design document). |
| **GitHub + GitHub Pages** | Code storage and free website hosting. | Keeps the code safe and publishes the site. |
| **GitHub Actions** | Automatic tasks that run on GitHub. | Every time new code is pushed, it rebuilds and republishes the site automatically. |

---

## 1.3 How the code is organised

```
Mathematical-Calculator/
├── index.html              ← the single web page; loads the fonts and the app
├── public/favicon.svg      ← the small icon in the browser tab
├── src/
│   ├── main.jsx            ← starting point: puts the app on the page
│   ├── App.jsx             ← the question, the working and the topic tabs
│   ├── App.css, index.css  ← the look of the exercise book
│   ├── Graph.jsx           ← the movable graph
│   ├── graphView.js        ← the sums behind the graph
│   ├── topics.js           ← the five topics, with their boxes, examples and symbols
│   └── engine/             ← the "brain" that does the maths
│       ├── index.js        ← one entry point: compute(topic, values, mode)
│       ├── common.js       ← shared helpers (cleaning input, formatting answers)
│       ├── sym.js          ← exact algebra: fractions, simplifying, polynomials, LaTeX
│       ├── arithmetic.js
│       ├── algebra.js
│       ├── derivative.js
│       ├── antiderivative.js ← the usual integration methods, and the search
│       ├── methods.js      ← methods for harder integrals
│       ├── ratfun.js       ← fractions of polynomials
│       ├── special.js      ← erf, Si, Ci, Ei, Fresnel and Li₂ as numbers
│       ├── integral.js     ← the Integrals page
│       ├── definite.js     ← definite integrals: choosing a method
│       ├── famous.js       ← definite integrals with well-known values
│       ├── area.js         ← measuring areas as numbers
│       └── limit.js
├── scripts/hard-integrals.mjs ← 191 hard integrals and where they came from
├── scripts/hard-definite.mjs ← 188 hard definite integrals with published values
├── scripts/engine-check.mjs ← a test script that runs many example problems
└── .github/workflows/deploy.yml ← automatic publishing to GitHub Pages
```

A key idea is that the **look** and the **maths** are kept apart. The files `App.jsx` and
`App.css` only care about showing things. The `engine/` folder only cares about getting
the right answer. They talk to each other through one simple function:

```js
compute('algebra', { expr: 'x^2 + 1 = 0', var: 'x' }, 'Solve')
```

This returns either an answer…

```js
{
  given:  'x^{2}+1 = 0',            // the problem, as a formula
  steps:  [ { title: '...', why: '...', tex: ['...'] }, ... ],   // the working
  result: 'x = \\pm i',              // the final answer
  graph:  { curves: [...], ... }    // what to draw, if anything
}
```

…or an error message written in plain words, such as
*"Fill in both limits, from and to."*

---

## 1.4 The journey of one calculation

Here is what happens when you type `x^2 · sin(x)` under Derivatives and press
**Work it out**:

1. **Reading the input.** The page collects what you typed in each box.
2. **Cleaning the input.** `common.js` turns friendly symbols into ones the maths libraries
   understand:
   - `×` → `*`, `÷` → `/`, `−` → `-`
   - `π` → `pi`, `∞` → `Infinity`, `√` → `sqrt`
   - `ln(` → natural logarithm, `log(` → logarithm with base 10
3. **Understanding the structure.** math.js breaks the expression into a *tree*. For
   `x^2 · sin(x)` the top of the tree is a multiplication with two branches, `x^2` and
   `sin(x)`.
4. **Choosing the rule.** Because the top is a multiplication of two parts that both contain
   x, the engine knows the **product rule** is needed and writes that as a step.
5. **Doing the maths.** `sym.js` works out the derivative of each part. If a part needs a rule of
   its own, that rule gets its own steps.
6. **Checking.** Where possible, the engine checks its own answer (more on this below).
7. **Writing the answer.** Every step and the result are turned into LaTeX (a common way of
   writing formulas) and KaTeX draws them on the page.

---

## 1.5 How each topic works

### Arithmetic — one operation at a time
The expression is turned into a tree. The engine then repeatedly finds the **deepest
operation whose inputs are all plain numbers**, works it out, and puts the result back into
the tree. Each time, it writes a step. Because it always starts from the deepest part, the
steps automatically follow the correct order of operations (brackets first, then powers,
then × and ÷, then + and −).

Example — `(3 + 4) × 12 ÷ 7`:

```
Add        3 + 4 = 7      =  7 × 12 ÷ 7
Multiply   7 × 12 = 84    =  84 ÷ 7
Divide     84 ÷ 7 = 12
```

If the answer is a decimal that is really a simple fraction, the fraction is shown too
(1/3 + 1/4 = 7/12 ≈ 0.5833).

### Algebra — with a teacher's explanation
nerdamer does the simplifying, expanding, factoring and solving. Around that, the engine
adds explanation steps: moving everything to one side of the equation, showing the factored
form, or — for a quadratic that does not factor — showing the **quadratic formula** and the
**discriminant** (Δ = b² − 4ac).

### Derivatives — every rule, all the way down
The engine looks at the outside of the function and picks the rule: sum, product, quotient,
chain, power, exponential, or taking logs first (for things like xˣ). Then it does the same
to each part inside, until only standard derivatives are left. A big problem therefore gets
more steps than a small one.

### Integrals — trying methods in order
`antiderivative.js` keeps a list of methods and tries them in the order a teacher would:

1. standard integrals, constants and sums
2. substitution
3. multiplying out
4. trig identities (odd and even powers, products of different angles)
5. long division and partial fractions
6. integration by parts, as many times as needed, including the kind that comes back to itself
7. trig substitution for √(a² − x²)
8. the harder methods in `methods.js`: half-angle and tangent substitutions, roots of quadratics,
   clearing roots, conjugates, quartics that only factor with a root, and working backwards from
   the product rule
9. named functions such as erf and Si, only if nothing else works

If several methods work, the shortest answer is shown.

The answer is then
**differentiated back** and compared with the original function at several points. If they
differ, it is thrown away.

**With limits**, `definite.js` first measures the area carefully as a number (`area.js`), including
areas that run to infinity, blow up at a point or never stop waving. If the area is infinite, it says
where the trouble is. Then it looks for an exact answer:

1. symmetry that makes the area 0
2. splitting at corners of absolute values, and counting repeats of a wave
3. famous results such as the Dirichlet, Gaussian, gamma and zeta integrals (`famous.js`)
4. the antiderivative at the two limits, in pieces if it jumps
5. the mirror trick (swap x for a + b − x) and x = tan t

An exact answer is only shown if it agrees with the measured area. Otherwise the decimal is given.

### Limits — the working must agree with the numbers
The engine first moves in on the point with numbers, from the left and from the right, to see
where the function is heading. Then it works out the limit with algebra: cancelling factors,
dividing by the highest power, multiplying by the conjugate, squeezing, taking logs, or
l'Hôpital's rule as many times as needed. The working is only shown if its answer agrees with
the numbers.

---

## 1.5a How degrees mode works

- **Arithmetic:** math.js lets you hand it your own versions of functions in a *scope*. In
  degrees mode the engine passes degree versions of sin, cos, tan (and sec, csc, cot) that
  first multiply the angle by π/180. It also passes asin, acos and atan versions that turn
  the answer back into degrees. At whole quarter turns (0°, 90°, 180°, 270°) the exact
  values are used, so cos 90° is exactly 0. tan 90° stops with a clear message.
- **Algebra (solving):** in degrees mode, every angle in the equation is rewritten before
  solving: sin(u) becomes sin(π/180 · u), and asin(u) becomes (180/π) · asin(u). Then
  nerdamer solves it as usual, and the answers come out in degrees. Answers that repeat are
  tidied into the form a + b·n (e.g. 30 + 360n). Answers that aren't real numbers, like
  arcsin(2), are thrown away.
- **The ° sign** is turned into `*(pi/180)` in radians mode, and simply removed in degrees
  mode.
- The chosen mode is saved in the browser (localStorage), so it is remembered next time.

## 1.6 How the calculator checks itself

Maths libraries are clever but not perfect, so the calculator double-checks where it can:

| Check | Where |
|---|---|
| Differentiate the antiderivative back and compare | Integration |
| Compare the exact definite integral with a numerical one | Integration |
| Calculate left and right limits separately and compare | Limits |
| Compare the formula answer with a numerical approach | Limits |
| Reject inputs it cannot read, with a clear message | Every topic |

---

## 1.7 Testing

The file `scripts/engine-check.mjs` contains **example problems** covering all five
topics — including tricky ones like 5 ÷ 0, sin(1/x) near 0, the integral of 1/√x from 0 to 1,
and x⁴ + 1 = 0. Running it prints the full working for each one. After that it
tests a list of harder integrals by differentiating them back, and compares harder limits with
known values:

```bash
node scripts/engine-check.mjs
```

The site was also tested in a real browser at desktop and phone sizes, by typing problems
and using the keypad.

Some bugs found and fixed during testing:

- The two-sided limit of |x|/x at 0 came out as 0 (it should not exist).
- `ln` was not understood by the maths library, so it is now translated first.
- The integral of 1/√x from 0 to 1 gave 9.4 instead of 2. The method now avoids touching the
  "infinite" end point.
- Some answers showed giant fractions like 10533759911871435867/25000000000000000000; these
  are now shown as decimals.
- (x − sin x)/x³ at 0 was reported as having no limit, because very close to 0 the computer's
  rounding swamps the answer. The check now stops where the values settle.
- `2x + 3 = 7` was wrongly reported as having no x in it.

---

## 1.8 Running and publishing

**To run it on your own computer** (you need Node.js installed):

```bash
npm install
npm run dev
```

Then open `http://localhost:5173` in a browser.

**To publish a new version**, simply push the code to the `main` branch on GitHub. GitHub
Actions then:

1. installs everything,
2. builds the site (`npm run build`),
3. uploads it to GitHub Pages.

About a minute later the live site is updated at
**https://rijkaard1.github.io/Mathematical-Calculator/**.
