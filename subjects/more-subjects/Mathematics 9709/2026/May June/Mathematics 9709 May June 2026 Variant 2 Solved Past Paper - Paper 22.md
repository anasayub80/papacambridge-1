# Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 22

**Cambridge International AS & A Level Mathematics 9709/22 – Paper 2 Pure Mathematics 2, May/June 2026 (Variant 2)**  
Total: 50 marks · Status: **ready** (all parts verified against the published mark scheme)  
PDF: [PDFs/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 22.pdf](<PDFs/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 22.pdf>) · JSON: [JSON/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 22.json](<JSON/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 22.json>)

---

## Question 1  [4]

*Find* — Find $\int_{a}^{2a}(1+\mathrm{e}^{-x})^{2}\,\mathrm{d}x$ in terms of the positive constant $a$.

Expand the bracket before integrating:

$$
\begin{aligned}
(1+\mathrm{e}^{-x})^{2} &= 1+2\mathrm{e}^{-x}+\mathrm{e}^{-2x}
\end{aligned}
$$

Integrate term by term and apply the limits:

$$
\begin{aligned}
\int_{a}^{2a}(1+\mathrm{e}^{-x})^{2}\,\mathrm{d}x &= \left[x-2\mathrm{e}^{-x}-\frac{1}{2}\mathrm{e}^{-2x}\right]_{a}^{2a} \\
 &= \left(2a-2\mathrm{e}^{-2a}-\frac{1}{2}\mathrm{e}^{-4a}\right)-\left(a-2\mathrm{e}^{-a}-\frac{1}{2}\mathrm{e}^{-2a}\right) \\
 &= a+2\mathrm{e}^{-a}-\frac{3}{2}\mathrm{e}^{-2a}-\frac{1}{2}\mathrm{e}^{-4a}
\end{aligned}
$$

**Answer:** $a+2\mathrm{e}^{-a}-\frac{3}{2}\mathrm{e}^{-2a}-\frac{1}{2}\mathrm{e}^{-4a}$

> **Why it earns marks:** The integrand must be expanded first: $(1+\mathrm{e}^{-x})^{2}$ cannot be integrated directly as a power of a bracket. Collect the two $\mathrm{e}^{-2a}$ terms ($-2\mathrm{e}^{-2a}+\frac{1}{2}\mathrm{e}^{-2a}=-\frac{3}{2}\mathrm{e}^{-2a}$) in the final answer.

<sub>Evidence: QP p. 3, Question 1; MS p. 9, Question 1; ER PDF p. 24, Paper 9709/22, Question 1.</sub>

---

## Question 2  [4]

*Solve* — Solve $3\,\mathrm{cosec}^{2}\theta = 7+\cot^{2}\theta$ for $-180^{\circ}<\theta<180^{\circ}$.

Use the identity $\mathrm{cosec}^{2}\theta = 1+\cot^{2}\theta$:

$$
\begin{aligned}
3(1+\cot^{2}\theta) &= 7+\cot^{2}\theta \\
2\cot^{2}\theta &= 4 \\
\cot^{2}\theta &= 2 \\
\tan^{2}\theta &= \frac{1}{2} \\
\tan\theta &= \pm\frac{1}{\sqrt{2}}
\end{aligned}
$$

Basic angle: $\tan^{-1}\left(\frac{1}{\sqrt{2}}\right) = 35.26^{\circ}$. $\tan\theta>0$ gives $\theta = 35.3^{\circ}$ or $35.26^{\circ}-180^{\circ}$; $\tan\theta<0$ gives $\theta = 180^{\circ}-35.26^{\circ}$ or $-35.3^{\circ}$.

$$\theta = -144.7^{\circ},\ -35.3^{\circ},\ 35.3^{\circ},\ 144.7^{\circ}$$

**Answer:** $\theta = \pm 35.3^{\circ},\ \pm 144.7^{\circ}$

> **Why it earns marks:** Writing everything in terms of $\cot\theta$ with $\mathrm{cosec}^{2}\theta = 1+\cot^{2}\theta$ is the most reliable route; candidates who converted to $\sin$ and $\cos$ made more errors. Both signs of $\tan\theta$ are needed for all four angles.

<sub>Evidence: QP p. 4, Question 2; MS p. 9, Question 2; ER PDF p. 24, Paper 9709/22, Question 2.</sub>

---

## Question 3  [5]

*Find* — $y = ka^{x+2}$; the graph of $\ln y$ against $x$ is a straight line through $(1.5,\ 3.22)$ and $(4.0,\ 4.69)$. Find $k$ and $a$ to 2 significant figures.

Take natural logarithms of $y = ka^{x+2}$:

$$\ln y = \ln k+(x+2)\ln a$$

This is linear in $x$ with gradient $\ln a$:

$$
\begin{aligned}
\ln a &= \frac{4.69-3.22}{4.0-1.5} = \frac{1.47}{2.5} = 0.588 \\
a &= \mathrm{e}^{0.588} = 1.800\ldots
\end{aligned}
$$

Substitute the point $(1.5,\ 3.22)$:

$$
\begin{aligned}
3.22 &= \ln k+(1.5+2)(0.588) \\
\ln k &= 3.22-2.058 = 1.162 \\
k &= \mathrm{e}^{1.162} = 3.196\ldots
\end{aligned}
$$

**Answer:** $k = 3.2,\quad a = 1.8$

> **Why it earns marks:** The intercept of the line on the $\ln y$ axis is $\ln k+2\ln a$, not $\ln k$, so $\ln k$ must be found by substituting a point into $\ln y = \ln k+(x+2)\ln a$. Few candidates wrote this equation correctly.

<sub>Evidence: QP p. 5, Question 3; MS pp. 10–11, Question 3; ER PDF pp. 24–25, Paper 9709/22, Question 3.</sub>

---

## Question 4  [6]

*Find* — For $y = \frac{\mathrm{e}^{2x}}{\mathrm{e}^{x}+2}$, find the equation of the normal at the $y$-intercept $P$ in the form $ax+by+c=0$ with integers $a$, $b$, $c$.

Quotient rule with $u = \mathrm{e}^{2x}$ and $v = \mathrm{e}^{x}+2$:

$$
\begin{aligned}
\frac{\mathrm{d}y}{\mathrm{d}x} &= \frac{2\mathrm{e}^{2x}(\mathrm{e}^{x}+2)-\mathrm{e}^{2x}\times\mathrm{e}^{x}}{(\mathrm{e}^{x}+2)^{2}} \\
 &= \frac{\mathrm{e}^{3x}+4\mathrm{e}^{2x}}{(\mathrm{e}^{x}+2)^{2}}
\end{aligned}
$$

At $P$, $x = 0$, so $y = \frac{\mathrm{e}^{0}}{\mathrm{e}^{0}+2} = \frac{1}{3}$ and

$$
\begin{aligned}
\frac{\mathrm{d}y}{\mathrm{d}x} &= \frac{1+4}{(1+2)^{2}} = \frac{5}{9}
\end{aligned}
$$

Gradient of the normal $= -\frac{9}{5}$ (negative reciprocal). Normal through $\left(0,\ \frac{1}{3}\right)$:

$$
\begin{aligned}
y-\frac{1}{3} &= -\frac{9}{5}x \\
15y-5 &= -27x
\end{aligned}
$$

**Answer:** $27x+15y-5 = 0$

> **Why it earns marks:** The question asks for the normal, not the tangent, and the final equation must have integer coefficients and be equated to zero.

<sub>Evidence: QP p. 6, Question 4; MS p. 11, Question 4; ER PDF p. 25, Paper 9709/22, Question 4.</sub>

---

## Question 5(a)  [4]

*Solve* — Solve $\left|4x-7\right|\leqslant\left|2x+3\right|$.

Find the critical values:

$$4x-7 = 2x+3\ \ \Rightarrow\ \ 2x = 10\ \ \Rightarrow\ \ x = 5$$

$$4x-7 = -(2x+3)\ \ \Rightarrow\ \ 6x = 4\ \ \Rightarrow\ \ x = \frac{2}{3}$$

(Or square both sides: $(4x-7)^{2}\leqslant(2x+3)^{2}$ gives $12x^{2}-68x+40\leqslant 0$, i.e. $4(3x-2)(x-5)\leqslant 0$, with the same critical values.)

Test a value between them, e.g. $x = 1$: $\left|{-3}\right| = 3\leqslant 5 = \left|5\right|$, so the inequality holds between the critical values.

**Answer:** $\frac{2}{3}\leqslant x\leqslant 5$

> **Why it earns marks:** Both critical values are needed (B1 for $x=5$, M1 A1 for $x=\frac{2}{3}$), and the final A1 needs the non-strict signs $\leqslant$ in the combined inequality.

<sub>Evidence: QP p. 7, Question 5(a); MS p. 12, Question 5(a); ER PDF p. 25, Paper 9709/22, Question 5(a).</sub>

---

## Question 5(b)  [3]

*Hence, find* — Hence find the smallest and largest integers $N$ satisfying $\left|4\ln\left(\frac{1}{2}N\right)-7\right|\leqslant\left|2\ln\left(\frac{1}{2}N\right)+3\right|$.

This is part (a) with $x$ replaced by $\ln\left(\frac{1}{2}N\right)$, so

$$
\begin{aligned}
\frac{2}{3} &\leqslant \ln\left(\frac{1}{2}N\right)\leqslant 5 \\
\mathrm{e}^{\frac{2}{3}} &\leqslant \frac{1}{2}N\leqslant \mathrm{e}^{5} \\
2\mathrm{e}^{\frac{2}{3}} &\leqslant N\leqslant 2\mathrm{e}^{5} \\
3.895\ldots &\leqslant N\leqslant 296.8\ldots
\end{aligned}
$$

**Answer:** Smallest integer $N = 4$; largest integer $N = 296$

> **Why it earns marks:** "Hence" means use the critical values from (a); do not start again. The answers must be integers: $3.895$ rounds up to $4$ and $296.8$ rounds down to $296$ (many candidates stopped at the decimals).

<sub>Evidence: QP p. 7, Question 5(b); MS p. 12, Question 5(b); ER PDF p. 25, Paper 9709/22, Question 5(b).</sub>

---

## Question 6(a)  [2]

*Find* — $\mathrm{f}(x) = ax^{4}+4x^{3}-3ax^{2}-21x-18$ and $(x+2)$ is a factor of $\mathrm{f}(x)$. Find $a$.

By the factor theorem, $\mathrm{f}(-2) = 0$:

$$
\begin{aligned}
a(-2)^{4}+4(-2)^{3}-3a(-2)^{2}-21(-2)-18 &= 0 \\
16a-32-12a+42-18 &= 0 \\
4a-8 &= 0
\end{aligned}
$$

**Answer:** $a = 2$

> **Why it earns marks:** Use $\mathrm{f}(-2)$, not $\mathrm{f}(2)$: the factor $(x+2)$ corresponds to the root $x=-2$.

<sub>Evidence: QP p. 8, Question 6(a); MS p. 13, Question 6(a); ER PDF p. 25, Paper 9709/22, Question 6(a).</sub>

---

## Question 6(b)  [3]

*Show that* — Show that the positive root of $\mathrm{f}(x) = 0$ satisfies $x = \sqrt[3]{3x+4.5}$.

With $a = 2$, $\mathrm{f}(x) = 2x^{4}+4x^{3}-6x^{2}-21x-18$. Divide by $(x+2)$:

$$
\begin{aligned}
2x^{4}+4x^{3}-6x^{2}-21x-18 &= 2x^{3}(x+2)-6x^{2}-21x-18 \\
 &= 2x^{3}(x+2)-6x(x+2)-9x-18 \\
 &= 2x^{3}(x+2)-6x(x+2)-9(x+2) \\
\mathrm{f}(x) &= (x+2)(2x^{3}-6x-9)
\end{aligned}
$$

The factor $(x+2)$ gives the negative root $x = -2$, so the positive root satisfies

$$
\begin{aligned}
2x^{3}-6x-9 &= 0 \\
x^{3} &= 3x+4.5 \\
x &= \sqrt[3]{3x+4.5}
\end{aligned}
$$

> **Why it earns marks:** This is a given answer, so the quotient $2x^{3}-6x-9$ must be shown in full and the rearrangement written out step by step.

<sub>Evidence: QP p. 8, Question 6(b); MS p. 13, Question 6(b); ER PDF p. 25, Paper 9709/22, Question 6(b).</sub>

---

## Question 6(c)  [3]

*Use (iterative formula)* — Use $x_{n+1} = \sqrt[3]{3x_{n}+4.5}$ to find the positive root to 4 significant figures, giving each iterate to 6 significant figures.

Iterative formula $x_{n+1} = \sqrt[3]{3x_{n}+4.5}$ with $x_{1} = 2$ (the graph shows the root just above 2):

$$
\begin{aligned}
x_{1} &= 2 \\
x_{2} &= \sqrt[3]{3(2)+4.5} = 2.18976 \\
x_{3} &= 2.22864 \\
x_{4} &= 2.23644 \\
x_{5} &= 2.23800 \\
x_{6} &= 2.23831 \\
x_{7} &= 2.23837 \\
x_{8} &= 2.23838
\end{aligned}
$$

The iterates agree to 4 significant figures from $x_{5}$ onwards. (Check: $x^{3}-3x-4.5$ is $-0.0107$ at $x = 2.2375$ and $+0.0014$ at $x = 2.2385$, a change of sign.)

**Answer:** $x = 2.238$

> **Why it earns marks:** Each iterate must be written to 6 significant figures and the final answer to exactly 4 significant figures; enough iterations must be shown for the values to settle.

<sub>Evidence: QP p. 9, Question 6(c); MS p. 13, Question 6(c); ER PDF p. 26, Paper 9709/22, Question 6(c).</sub>

---

## Question 7  [7]

*Find (exact)* — Find the exact area of the region bounded by $y = 8\cos 2x-\frac{1}{\cos^{2}2x}$ and the $x$-axis.

The curve meets the $x$-axis where

$$
\begin{aligned}
8\cos 2x-\frac{1}{\cos^{2}2x} &= 0 \\
\cos^{3}2x &= \frac{1}{8} \\
\cos 2x &= \frac{1}{2} \\
2x &= \pm\frac{1}{3}\pi\ \ \Rightarrow\ \ x = \pm\frac{1}{6}\pi
\end{aligned}
$$

Since $\frac{1}{\cos^{2}2x} = \sec^{2}2x$ and $\frac{\mathrm{d}}{\mathrm{d}x}(\tan 2x) = 2\sec^{2}2x$, and writing $\alpha = \frac{1}{6}\pi$ (so $\sin 2\alpha = \frac{\sqrt{3}}{2}$ and $\tan 2\alpha = \sqrt{3}$):

$$
\begin{aligned}
\mathrm{Area} &= \int_{-\alpha}^{\alpha}\left(8\cos 2x-\sec^{2}2x\right)\mathrm{d}x \\
 &= \left[4\sin 2x-\frac{1}{2}\tan 2x\right]_{-\alpha}^{\alpha} \\
 &= \left(4\sin 2\alpha-\frac{1}{2}\tan 2\alpha\right)-\left(-4\sin 2\alpha+\frac{1}{2}\tan 2\alpha\right) \\
 &= 8\sin 2\alpha-\tan 2\alpha \\
 &= 8\times\frac{\sqrt{3}}{2}-\sqrt{3} \\
 &= 3\sqrt{3}
\end{aligned}
$$

**Answer:** Exact area $= 3\sqrt{3}$

> **Why it earns marks:** The key step is recognising $\frac{1}{\cos^{2}2x}$ as $\sec^{2}2x$, whose integral is $\frac{1}{2}\tan 2x$. Using symmetry (integrating from $0$ to $\frac{1}{6}\pi$ and doubling) is also accepted. A decimal ($5.196$) does not earn the final mark: the answer must be exact.

<sub>Evidence: QP p. 10, Question 7; MS p. 14, Question 7; ER PDF p. 26, Paper 9709/22, Question 7.</sub>

---

## Question 8(a)  [4]

*Find* — For $x = 6t-\sin 2t$, $y = 3\cos 2t+5\sin t$, find the gradient of the curve at $t = 0$.

$$
\begin{aligned}
\frac{\mathrm{d}x}{\mathrm{d}t} &= 6-2\cos 2t \\
\frac{\mathrm{d}y}{\mathrm{d}t} &= -6\sin 2t+5\cos t \\
\frac{\mathrm{d}y}{\mathrm{d}x} &= \frac{-6\sin 2t+5\cos t}{6-2\cos 2t}
\end{aligned}
$$

At $t = 0$:

$$
\begin{aligned}
\frac{\mathrm{d}y}{\mathrm{d}x} &= \frac{0+5}{6-2} = \frac{5}{4}
\end{aligned}
$$

**Answer:** Gradient $= \frac{5}{4}$

> **Why it earns marks:** Watch the chain-rule factors: $\frac{\mathrm{d}}{\mathrm{d}t}(\sin 2t) = 2\cos 2t$ and $\frac{\mathrm{d}}{\mathrm{d}t}(3\cos 2t) = -6\sin 2t$.

<sub>Evidence: QP p. 12, Question 8(a); MS p. 15, Question 8(a); ER PDF p. 26, Paper 9709/22, Question 8(a).</sub>

---

## Question 8(b)  [5]

*Find (exact)* — Find the exact $y$-coordinate of the maximum point $M$, for $0\leqslant t<\frac{1}{2}\pi$.

At $M$, $\frac{\mathrm{d}y}{\mathrm{d}x} = 0$, so $\frac{\mathrm{d}y}{\mathrm{d}t} = 0$. Use $\sin 2t = 2\sin t\,\cos t$:

$$
\begin{aligned}
-6\sin 2t+5\cos t &= 0 \\
-12\sin t\,\cos t+5\cos t &= 0 \\
\cos t\,(5-12\sin t) &= 0
\end{aligned}
$$

For $0\leqslant t<\frac{1}{2}\pi$, $\cos t\neq 0$, so $\sin t = \frac{5}{12}$.

Write $y$ in terms of $\sin t$ using $\cos 2t = 1-2\sin^{2}t$:

$$
\begin{aligned}
y &= 3(1-2\sin^{2}t)+5\sin t \\
 &= 3-6\sin^{2}t+5\sin t \\
 &= 3-6\left(\frac{5}{12}\right)^{2}+5\left(\frac{5}{12}\right) \\
 &= 3-\frac{25}{24}+\frac{50}{24} \\
 &= \frac{97}{24}
\end{aligned}
$$

**Answer:** $y$-coordinate of $M = \frac{97}{24}$

> **Why it earns marks:** An exact answer is required, so keep $\sin t = \frac{5}{12}$ as a fraction and do not use a calculator value of $t$; show each exact step to $\frac{97}{24}$.

<sub>Evidence: QP p. 13, Question 8(b); MS p. 15, Question 8(b); ER PDF p. 26, Paper 9709/22, Question 8(b).</sub>

---

## Sources

- 9709/22 May/June 2026 question paper (Paper 2 Pure Mathematics 2) (question_paper): https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/9709_s26_qp_22.pdf
- 9709/22 May/June 2026 mark scheme (Maximum Mark 50) (mark_scheme): https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/9709_s26_ms_22.pdf
- 9709 Mathematics June 2026 Principal Examiner Report for Teachers (Paper 9709/22 section) (examiner_report): https://dynamicpapers.com/wp-content/uploads/2026/11/9709%20Mathematics%20June%202026%20Examiner%20Report.pdf
- Cambridge International AS & A Level Mathematics 9709 syllabus for examination in 2026 and 2027 (syllabus): https://www.cambridgeinternational.org/Images/697427-2026-2027-syllabus.pdf

## Gaps

None.
