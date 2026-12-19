# Mathematics 9709 May/June 2026 Variant 2 — Paper 62 (Probability & Statistics 2): Worked Solutions

**Cambridge International AS & A Level Mathematics 9709/62, May/June 2026** · Total 50 marks · 1 hour 15 minutes · Formula list MF19

Status: **ready** — every part checked against the published mark scheme (status `verified`).

PDF: [`PDFs/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 62.pdf`](<PDFs/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 62.pdf>) · JSON: [`JSON/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 62.json`](<JSON/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 62.json>)

> Note: Cambridge reports that, owing to a series-specific issue, all candidates were awarded full marks for Question 2 and its mark scheme was not used by examiners. A full solution matching the published mark scheme answer is still given.

## Question 1

### 1 [3 marks] · `q01`

*Task:* Find unbiased estimates of the population mean and variance of $X$ from ten given values.

From the data: $n = 10$, $\sum x = 88.9$, $\sum x^2 = 794.47$

$$
\begin{aligned}
\mathrm{Est}(\mu) = \bar{x} &= \dfrac{88.9}{10} = 8.89 \\
\mathrm{Est}(\sigma^2) = s^2 &= \dfrac{1}{n-1}\left(\sum x^2 - \dfrac{\left(\sum x\right)^2}{n}\right) \\
 &= \dfrac{1}{9}\left(794.47 - \dfrac{88.9^2}{10}\right) \\
 &= \dfrac{1}{9}\left(794.47 - 790.321\right) = \dfrac{4.149}{9} \\
 &= 0.461\quad\text{(3 s.f.)}
\end{aligned}
$$

**Answer:** Unbiased estimate of mean $= 8.89$; unbiased estimate of variance $= 0.461$

> *Why it earns marks:* Divide by $n - 1 = 9$. Dividing by $10$ gives the biased value $0.415$, which scores no marks.

## Question 2

### 2 [5 marks] · `q02`

*Task:* Journey times $A$, $B$, $C$ are independent normal variables; find $\mathrm{P}(C > 2(A + B))$.

Let $Y = C - 2(A + B)$. Then $\mathrm{P}(C > 2(A + B)) = \mathrm{P}(Y > 0)$.

$$
\begin{aligned}
\mathrm{E}(Y) &= 99 - 2(28 + 23) = -3 \\
\mathrm{Var}(Y) &= \mathrm{Var}(C) + 2^2\left(\mathrm{Var}(A) + \mathrm{Var}(B)\right) \\
 &= 24 + 4(15 + 8) = 116
\end{aligned}
$$

So $Y \sim \mathrm{N}(-3,\ 116)$.

$$
\begin{aligned}
\mathrm{P}(Y > 0) &= \mathrm{P}\left(Z > \dfrac{0 - (-3)}{\sqrt{116}}\right) = \mathrm{P}(Z > 0.2785) \\
 &= 1 - \Phi(0.2785) = 1 - 0.6097 \\
 &= 0.390\quad\text{(3 s.f.)}
\end{aligned}
$$

**Answer:** $\mathrm{P}(C > 2(A + B)) = 0.390$

> *Why it earns marks:* The variance of $2(A + B)$ uses the factor $2^2 = 4$, not $2$; variances of $C$ and $2(A + B)$ are added even though they are subtracted.

## Question 3

### 3(a) [1 mark] · `q03a`

*Task:* State the null and alternative hypotheses for a test of whether the Poisson mean has increased from 2.4.

$\mathrm{H}_0$: population mean $\lambda = 2.4$

$\mathrm{H}_1$: population mean $\lambda > 2.4$

> *Why it earns marks:* Say ‘population mean’ or use $\lambda$ (or $\mu$); writing just ‘mean’ is not accepted. The test is one-tailed because it asks about an increase.

### 3(b) [4 marks] · `q03b`

*Task:* Find the smallest value of $X$ that leads to rejection of $\mathrm{H}_0$ at the 5% level.

Under $\mathrm{H}_0$, $X \sim \mathrm{Po}(2.4)$. Find the smallest $c$ with $\mathrm{P}(X \geqslant c) < 0.05$.

$$
\begin{aligned}
\mathrm{P}(X \geqslant 5) &= 1 - \mathrm{e}^{-2.4}\left(1 + 2.4 + \dfrac{2.4^2}{2!} + \dfrac{2.4^3}{3!} + \dfrac{2.4^4}{4!}\right) \\
 &= 1 - 0.9041 = 0.0959 > 0.05 \\
\mathrm{P}(X \geqslant 6) &= 0.0959 - \mathrm{e}^{-2.4}\times\dfrac{2.4^5}{5!} \\
 &= 0.0959 - 0.0602 = 0.0357 < 0.05
\end{aligned}
$$

$X = 5$ is not significant but $X = 6$ is significant at the 5% level.

**Answer:** Smallest value of $X$ is $6$

> *Why it earns marks:* Use cumulative tail probabilities $\mathrm{P}(X \geqslant 5)$ and $\mathrm{P}(X \geqslant 6)$, both shown with full Poisson expressions; comparing single point probabilities earns no marks.

### 3(c) [1 mark] · `q03c`

*Task:* State the probability of a Type I error for this test.

A Type I error happens when $X \geqslant 6$ although $\lambda = 2.4$.

$$
\begin{aligned}
\mathrm{P}(\mathrm{Type\ I\ error}) &= \mathrm{P}(X \geqslant 6 \mid \lambda = 2.4) = 0.0357
\end{aligned}
$$

**Answer:** $\mathrm{P}(\mathrm{Type\ I\ error}) = 0.0357$

> *Why it earns marks:* For a discrete distribution this is the actual tail probability from part (b), not the nominal $0.05$.

## Question 4

### 4(a) [3 marks] · `q04a`

*Task:* With $D \sim \mathrm{Po}(1.7)$ and $E \sim \mathrm{Po}(2.1)$ independent, find $\mathrm{P}(D + E < 4)$.

$D + E \sim \mathrm{Po}(1.7 + 2.1) = \mathrm{Po}(3.8)$

$$
\begin{aligned}
\mathrm{P}(D + E < 4) &= \mathrm{e}^{-3.8}\left(1 + 3.8 + \dfrac{3.8^2}{2!} + \dfrac{3.8^3}{3!}\right) \\
 &= 0.02237 + 0.08501 + 0.16152 + 0.20459 \\
 &= 0.473\quad\text{(3 s.f.)}
\end{aligned}
$$

**Answer:** $\mathrm{P}(D + E < 4) = 0.473$

> *Why it earns marks:* ‘$< 4$’ means the values $0, 1, 2, 3$ only; including $4$ is a common end error.

### 4(b) [3 marks] · `q04b`

*Task:* Given $D + E < 4$, find the conditional probability that $D = 1$.

If $D = 1$ and $D + E < 4$ then $E \leqslant 2$, so

$$
\begin{aligned}
\mathrm{P}(D = 1 \mid D + E < 4) &= \dfrac{\mathrm{P}(D = 1)\times\mathrm{P}(E \leqslant 2)}{\mathrm{P}(D + E < 4)} \\
\mathrm{P}(D = 1) &= \mathrm{e}^{-1.7}\times 1.7 = 0.31056 \\
\mathrm{P}(E \leqslant 2) &= \mathrm{e}^{-2.1}\left(1 + 2.1 + \dfrac{2.1^2}{2}\right) = 0.64963 \\
\mathrm{P}(D = 1 \mid D + E < 4) &= \dfrac{0.31056 \times 0.64963}{0.47348} = \dfrac{0.20175}{0.47348} \\
 &= 0.426\quad\text{(3 s.f.)}
\end{aligned}
$$

**Answer:** $\mathrm{P}(D = 1 \mid D + E < 4) = 0.426$

> *Why it earns marks:* The numerator must use $D \sim \mathrm{Po}(1.7)$ for $D = 1$ and $E \sim \mathrm{Po}(2.1)$ for $E = 0, 1, 2$; the denominator is the answer to part (a). Keep at least 4 s.f. in working.

### 4(c) [4 marks] · `q04c`

*Task:* $T$ is the total of 100 values of $D$; use a normal approximation to find $\mathrm{P}(T > 190)$.

$T \sim \mathrm{Po}(100 \times 1.7) = \mathrm{Po}(170)$, approximated by $\mathrm{N}(170,\ 170)$.

$T > 190$ means $T \geqslant 191$, so with a continuity correction use $190.5$.

$$
\begin{aligned}
\mathrm{P}(T > 190) &\approx \mathrm{P}\left(Z > \dfrac{190.5 - 170}{\sqrt{170}}\right) = \mathrm{P}(Z > 1.572) \\
 &= 1 - \Phi(1.572) = 1 - 0.9420 \\
 &= 0.0580\quad\text{(3 s.f.)}
\end{aligned}
$$

**Answer:** $\mathrm{P}(T > 190) = 0.0580$

> *Why it earns marks:* Mean and variance are both $170$, so the standard deviation is $\sqrt{170}$. Omitting the continuity correction, or using $189.5$, loses the accuracy mark.

## Question 5

### 5(a) [4 marks] · `q05a`

*Task:* From 100 throws with $x$ hits, an approximate 95% confidence interval for $p$ has width 0.165 (3 s.f.); find the two possible values of $x$.

Let $\hat{p} = \dfrac{x}{100}$. For a 95% interval $z = 1.96$, and the width is twice the margin of error:

$$
\begin{aligned}
2 \times 1.96\sqrt{\dfrac{\hat{p}(1 - \hat{p})}{100}} &= 0.165 \\
\sqrt{\hat{p}(1 - \hat{p})} &= \dfrac{0.165 \times 10}{3.92} = 0.42092 \\
\hat{p}(1 - \hat{p}) &= 0.177172 \\
\hat{p}^2 - \hat{p} + 0.177172 &= 0 \\
\hat{p} &= \dfrac{1 \pm \sqrt{1 - 4 \times 0.177172}}{2} = \dfrac{1 \pm 0.540}{2} \\
\hat{p} &= 0.77\ \ \mathrm{or}\ \ 0.23
\end{aligned}
$$

Since $x = 100\hat{p}$ must be a whole number:

**Answer:** $x = 77$ or $x = 23$

> *Why it earns marks:* Check: both $\hat{p} = 0.77$ and $\hat{p} = 0.23$ give width $3.92\sqrt{\dfrac{0.77 \times 0.23}{100}} = 0.16497$, which is $0.165$ to 3 s.f. The answers must be values of $x$ (integers), not of $p$.

### 5(b) [3 marks] · `q05b`

*Task:* Two independent approximate $\alpha$% confidence intervals ($\alpha > 90$); the probability that exactly one contains $p$ is 0.1128; find $\alpha$.

Each interval contains $p$ with probability $y = \dfrac{\alpha}{100}$, independently. Exactly one contains $p$:

$$
\begin{aligned}
2y(1 - y) &= 0.1128 \\
y^2 - y + 0.0564 &= 0 \\
y &= \dfrac{1 \pm \sqrt{1 - 4 \times 0.0564}}{2} = \dfrac{1 \pm 0.88}{2} \\
y &= 0.94\ \ \mathrm{or}\ \ 0.06
\end{aligned}
$$

Since $\alpha > 90$, $y = 0.94$.

**Answer:** $\alpha = 94$

> *Why it earns marks:* The factor $2$ counts the two orders (first contains $p$ and second does not, or vice versa); omitting it is the most common error.

## Question 6

### 6(a) [5 marks] · `q06a`

*Task:* Test at the 5% level whether the population mean time has decreased from 12.4, given $\overline{T} = 11.9$ from 75 customers and variance 9.2.

$\mathrm{H}_0$: $\mu = 12.4$

$\mathrm{H}_1$: $\mu < 12.4$

Under $\mathrm{H}_0$, $\overline{T} \sim \mathrm{N}\left(12.4,\ \dfrac{9.2}{75}\right)$.

$$
\begin{aligned}
z &= \dfrac{11.9 - 12.4}{\sqrt{\dfrac{9.2}{75}}} = -1.428
\end{aligned}
$$

One-tailed 5% critical value: $-1.645$. Since $-1.428 > -1.645$, the result is not in the rejection region; do not reject $\mathrm{H}_0$.

**Answer:** There is insufficient evidence at the 5% level that the mean time customers spend in the shop has decreased.

> *Why it earns marks:* Equivalent: $\mathrm{P}(Z < -1.428) = 0.0767 > 0.05$. Compare like with like ($z$ with $z$, or probability with $0.05$) and state the conclusion in context without certainty.

### 6(b) [1 mark] · `q06b`

*Task:* Explain whether the Central Limit Theorem was needed in part (a).

**Answer:** No. The population of times $T$ is normally distributed, so the sample mean $\overline{T}$ is normally distributed for any sample size; the Central Limit Theorem is not needed.

> *Why it earns marks:* Both ‘no’ and the reason are needed, and the reason must refer to the population (the distribution of $T$), not to ‘it’ or to $\overline{T}$.

### 6(c) [3 marks] · `q06c`

*Task:* With $\overline{T} = 11.8$ from a large sample of size $n$, the test gives evidence that $\mu < 12.4$; find the range of possible values of $n$.

For the result to be significant at the 5% level:

$$
\begin{aligned}
\dfrac{11.8 - 12.4}{\sqrt{\dfrac{9.2}{n}}} &< -1.645 \\
\dfrac{0.6\sqrt{n}}{\sqrt{9.2}} &> 1.645 \\
\sqrt{n} &> \dfrac{1.645\sqrt{9.2}}{0.6} \\
n &> \left(\dfrac{1.645}{0.6}\right)^2 \times 9.2 = 69.15\ldots
\end{aligned}
$$

$n$ is a whole number, so

**Answer:** $n \geqslant 70$

> *Why it earns marks:* Take care with the inequality when multiplying by negative quantities; the final range must be stated for the integer $n$ ($n > 70$ is wrong because it excludes $70$).

## Question 7

### 7(a) [6 marks] · `q07a`

*Task:* For the pdf $\mathrm{f}(x) = a - x$ on $0 \leqslant x \leqslant a$, show that $\mathrm{E}(X) = k\sqrt{2}$ and find $k$.

The total probability is $1$:

$$
\begin{aligned}
\int_0^a (a - x)\,\mathrm{d}x &= \left[ax - \dfrac{x^2}{2}\right]_0^a = \dfrac{a^2}{2} \\
\dfrac{a^2}{2} &= 1 \quad\Rightarrow\quad a = \sqrt{2}\ \ (a > 0)
\end{aligned}
$$

$$
\begin{aligned}
\mathrm{E}(X) &= \int_0^{\sqrt{2}} x\left(\sqrt{2} - x\right)\mathrm{d}x = \int_0^{\sqrt{2}} \left(\sqrt{2}\,x - x^2\right)\mathrm{d}x \\
 &= \left[\dfrac{\sqrt{2}\,x^2}{2} - \dfrac{x^3}{3}\right]_0^{\sqrt{2}} \\
 &= \dfrac{2\sqrt{2}}{2} - \dfrac{2\sqrt{2}}{3} = \sqrt{2} - \dfrac{2}{3}\sqrt{2} \\
 &= \dfrac{1}{3}\sqrt{2}
\end{aligned}
$$

**Answer:** $\mathrm{E}(X) = \dfrac{1}{3}\sqrt{2}$, so $k = \dfrac{1}{3}$

> *Why it earns marks:* In terms of $a$, $\mathrm{E}(X) = \dfrac{a^3}{6}$; the value $a = \sqrt{2}$ must then be substituted to reach the form $k\sqrt{2}$.

### 7(b) [4 marks] · `q07b`

*Task:* Find the exact median of $X$.

The median $m$ satisfies $\int_0^m \left(\sqrt{2} - x\right)\mathrm{d}x = \dfrac{1}{2}$:

$$
\begin{aligned}
\sqrt{2}\,m - \dfrac{m^2}{2} &= \dfrac{1}{2} \\
m^2 - 2\sqrt{2}\,m + 1 &= 0 \\
m &= \dfrac{2\sqrt{2} \pm \sqrt{8 - 4}}{2} = \sqrt{2} \pm 1
\end{aligned}
$$

$\sqrt{2} + 1 > \sqrt{2}$, so it lies outside the range $0 \leqslant x \leqslant \sqrt{2}$ and is rejected.

**Answer:** Median $= \sqrt{2} - 1$

> *Why it earns marks:* A valid reason for rejecting $\sqrt{2} + 1$ (it is greater than $a = \sqrt{2}$) is needed for the B mark; the answer must be exact.

## Sources

- 9709/62 May/June 2026 question paper (Paper 6 Probability & Statistics 2) — <https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/9709_s26_qp_62.pdf>
- 9709/62 May/June 2026 mark scheme — <https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/9709_s26_ms_62.pdf>
- 9709 Mathematics June 2026 Principal Examiner Report for Teachers — <https://dynamicpapers.com/wp-content/uploads/2026/11/9709%20Mathematics%20June%202026%20Examiner%20Report.pdf>
- Cambridge International AS & A Level Mathematics 9709 syllabus for examination in 2026 and 2027 — <https://www.cambridgeinternational.org/Images/697427-2026-2027-syllabus.pdf>

## Gaps

None.
