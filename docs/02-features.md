# 2. Features

This document lists everything the calculator can do for you, and how to use it.

---

## 2.1 Quick tour

1. **Pick a topic** from the tabs: Arithmetic, Algebra, Derivatives, Integrals or Limits.
2. **Type your question.** It appears as proper maths underneath as you type, so you can see
   whether the calculator has understood you.
3. **Press Work it out**, or the Enter key.

Each topic opens with a worked example. The **Try one** buttons load more, including some big ones.

---

## 2.2 Step-by-step working

Each step has a title, the maths, and beside it in red the **reason** for doing it, like a
teacher's note in the margin. The answer is double-underlined at the end.

There are two ways to read it:

| Choice | What it does |
|---|---|
| **All steps** | The whole solution on one page. |
| **One step at a time** | Shows the first step only. Try the next one yourself, then press **Next step** to check. |

Your choice is remembered. Bigger problems get more steps: a derivative with four nested rules
shows all four.

---

## 2.2a Graphs

Algebra, Derivatives, Integrals and Limits come with a graph. A red point sits on the curve, and
its **x** and **y** are shown underneath.

| To… | Do this |
|---|---|
| Run along the curve | Scroll over the graph, drag the red point, use the slider, or use the arrow keys |
| Go to an exact x | Type it in the **x** box |
| Jump to a spot | Click or tap there |
| Look around | Drag the paper |
| Zoom | **+** and **−**, Ctrl + scroll, or pinch |
| Start again | **Reset graph** |

Each topic adds something of its own:

| Topic | Extra on the graph |
|---|---|
| Algebra | The solutions as dots. If the right side isn't 0, both sides are drawn, and they cross at the solutions. |
| Derivatives | The tangent line and its slope at the point, and the derivative as a dashed line |
| Integrals | The shaded area, and the area up to the point. Without limits, the antiderivative F is drawn as a dashed line. |
| Limits | An open circle at the limit, or a dashed line it approaches |

---

## 2.3 Exact answers *and* decimals

Where possible, answers are given **exactly**, with a decimal approximation next to them:

| Problem | Answer shown |
|---|---|
| 1/3 + 1/4 | 7/12 ≈ 0.5833333333 |
| x² = 2 | x = √2 ≈ 1.414213562 |
| ∫₀¹ x² dx | 1/3 ≈ 0.3333333333 |
| lim x→∞ (1 + 1/x)ˣ | e ≈ 2.718281828 |

---

## 2.4 Imaginary numbers

When a problem has no answer among the ordinary (real) numbers, the calculator moves into
the **imaginary numbers**, where **i = √−1** and **i² = −1**.

- In **Arithmetic**: √(−4) = 2i, (3 + 2i) × (1 − i) = 5 − i, e^(iπ) = −1.
- In **Algebra**: x² + 1 = 0 gives **x = ±i**, and x² + 2x + 5 = 0 gives **x = −1 ± 2i**.

A step always explains *why* the answer became imaginary. Imaginary roots are shown in the
form **a ± bi**, with each root paired with its "mirror" partner (its conjugate).

---

## 2.5 Symbols

Under the question is a row of symbols that are hard to find on a keyboard, such as √, π, ∞ and
xⁿ. Each topic shows the ones it needs.

- They go into **whichever box you used last**, at the cursor, so you can press **∞** straight
  into the "To" box.
- Function symbols add the opening bracket: pressing **sin** types `sin(`.
- `2x` and `2*x` both work, and `^` means "to the power of".

---

## 2.5a Degrees or radians

Different fields measure angles differently. Surveying, navigation, engineering drawings and
most school geometry use **degrees**. Physics, higher mathematics and calculus use
**radians**. So Arithmetic and Algebra have a **Degrees / Radians** switch above the question.

| | Degrees | Radians |
|---|---|---|
| `sin(30)` | 0.5 | −0.988 (30 radians) |
| `asin(0.5)` | 30° | 0.5236 rad |
| `sin(x) = 1/2` | x = 30° + 360°n, 150° + 360°n | x = π/6 + 2πn, 5π/6 + 2πn |

How it works:

- **Switching recalculates at once**, so you can compare both answers.
- **Your choice is remembered** the next time you open the site, on the same browser.
- Angles are drawn with a ° sign in the working, e.g. sin(30°).
- Inverse functions (asin, acos, atan) give their answer in the chosen measure, marked
  ° or rad.
- **Exact values at right angles:** cos 90° gives exactly 0 (not a tiny rounding error), and
  tan 90° gives a clear message that it is undefined.
- **The ° key** marks one angle in degrees even when Radians is chosen: `sin(30°)` = 0.5
  in both modes.
- **Helpful warnings:**
  - In Radians mode, `sin(30)` gets a note that 30 means 30 radians, in case you meant degrees.
  - In Degrees mode, `sin(π/2)` gets a note that π/2 is only 1.57°, in case you meant a right angle.
- **Derivatives, Integrals and Limits always use radians**, and say so on the page. Rules like
  d/dx sin x = cos x are only true when x is in radians.

## 2.6 Other conveniences

| Feature | How it helps |
|---|---|
| **Remembers you** | The last topic, the angle setting and how you like to see steps. |
| **Works on phones** | Everything stacks in one column. Long formulas scroll sideways inside their own line. |
| **Accessible** | Every button and the graph work from the keyboard, and have labels for screen readers. |
| **Private** | All the maths happens in your own browser. Nothing you type is sent anywhere. |

---

## 2.7 Messages

| You type | It says |
|---|---|
| `x + 1` in Arithmetic | Arithmetic works with numbers only, and this has the letter "x". Use Algebra for letters. |
| `2*(3+` | That can't be read. Check for a missing bracket or symbol. |
| `t^2` with the variable set to x | This function uses "t", not "x". Change the variable to t. |
| A definite integral with a limit missing | Fill in both limits, from and to. |
| `x^2 = 4` under Simplify | This is an equation, so choose "Solve". For the other options, remove the equals sign. |

---

## 2.8 Input cheat-sheet

| To write… | Type… |
|---|---|
| x squared | `x^2` |
| square root of x | `sqrt(x)` or `√(x)` |
| natural log | `ln(x)` |
| log base 10 | `log(x)` |
| e to the x | `e^x` or `exp(x)` |
| absolute value | `abs(x)` |
| pi | `pi` or `π` |
| infinity | `∞`, `inf` or `Infinity` |
| imaginary unit | `i` |
| 5 factorial | `5!` |
| an equation | `x^2 - 5x + 6 = 0` |

In Arithmetic and Algebra, angles follow the **Degrees / Radians** switch (see 2.5a). In the other topics they are always in radians.
