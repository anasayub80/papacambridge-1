# Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 52

**Cambridge International AS & A Level Mathematics 9709/52 — Paper 5 Probability & Statistics 1, May/June 2026 (Variant 2)**

Total: 50 marks · 7 questions · Status: **ready** (every part checked against the published mark scheme).

PDF: [PDFs/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 52.pdf](PDFs/Mathematics%209709%20May%20June%202026%20Variant%202%20Solved%20Past%20Paper%20-%20Paper%2052.pdf) · JSON: [JSON/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 52.json](JSON/Mathematics%209709%20May%20June%202026%20Variant%202%20Solved%20Past%20Paper%20-%20Paper%2052.json)

---

## Question 1

*A club has 15 members made up of 6 men and 9 women. Every Friday a team of 5 members is selected at random to represent the club in a competition.*

### 1(a) [4 marks]

**Task:** Team of 5 chosen at random from 6 men and 9 women: probability that the team has more men than women.

More men than women means 5 men and 0 women, 4 men and 1 woman, or 3 men and 2 women.

$$
\begin{aligned}
5\mathrm{M}\;0\mathrm{W}{:} & \quad {}^{6}\mathrm{C}_{5} = 6 \\
4\mathrm{M}\;1\mathrm{W}{:} & \quad {}^{6}\mathrm{C}_{4}\times {}^{9}\mathrm{C}_{1} = 15\times 9 = 135 \\
3\mathrm{M}\;2\mathrm{W}{:} & \quad {}^{6}\mathrm{C}_{3}\times {}^{9}\mathrm{C}_{2} = 20\times 36 = 720 \\
\mathrm{Total}{:} & \quad 6+135+720 = 861
\end{aligned}
$$

Total number of possible teams $= {}^{15}\mathrm{C}_{5} = 3003$

$$
\begin{aligned}
\mathrm{P}(\mathrm{more\ men}) & = \dfrac{861}{3003} = \dfrac{41}{143} \\
 & = 0.287\ (3\ \mathrm{s.f.})
\end{aligned}
$$

**Answer:** $\dfrac{41}{143}$ or $0.287$

> **Why it earns marks:** Each of the three cases must be identified and added, and the denominator ${}^{15}\mathrm{C}_{5}$ must be shown. The examiner report notes that the 5 men, 0 women case was often left out.

*Another club has 13 members.*

### 1(b) [2 marks]

**Task:** Number of ways to divide 13 people into groups of 6, 4 and 3.

Choose the group of 6, then the group of 4 from the 7 left; the remaining 3 form the last group. The groups are of different sizes, so no division is needed.

$$
\begin{aligned}
{}^{13}\mathrm{C}_{6}\times {}^{7}\mathrm{C}_{4}\times {}^{3}\mathrm{C}_{3} & = 1716\times 35\times 1 \\
 & = 60\,060
\end{aligned}
$$

(Equivalently $\dfrac{13!}{6!\,4!\,3!} = 60\,060$.)

**Answer:** $60\,060$ ways

> **Why it earns marks:** Multiply the choices, do not add them, and each later group is chosen only from the members still left (not ${}^{13}\mathrm{C}_{6}\times{}^{13}\mathrm{C}_{4}\times{}^{13}\mathrm{C}_{3}$).

---

## Question 2

*Ling has three coins. Each coin is biased so that the probability of obtaining a head is $\frac{1}{3}$. Ling throws all three coins at the same time. The random variable $X$ denotes the number of heads that Ling obtains.*

### 2(a) [3 marks]

**Task:** Probability distribution of $X$, the number of heads when three coins each with $\mathrm{P}(\mathrm{head}) = \frac{1}{3}$ are thrown.

$X \sim \mathrm{B}\left(3, \dfrac{1}{3}\right)$, so $\mathrm{P}(X=x) = {}^{3}\mathrm{C}_{x}\left(\dfrac{1}{3}\right)^{x}\left(\dfrac{2}{3}\right)^{3-x}$.

$$
\begin{aligned}
\mathrm{P}(X=0) & = \left(\dfrac{2}{3}\right)^{3} = \dfrac{8}{27} \\
\mathrm{P}(X=1) & = 3\times\dfrac{1}{3}\times\left(\dfrac{2}{3}\right)^{2} = \dfrac{12}{27} = \dfrac{4}{9} \\
\mathrm{P}(X=2) & = 3\times\left(\dfrac{1}{3}\right)^{2}\times\dfrac{2}{3} = \dfrac{6}{27} = \dfrac{2}{9} \\
\mathrm{P}(X=3) & = \left(\dfrac{1}{3}\right)^{3} = \dfrac{1}{27}
\end{aligned}
$$

| $x$ | 0 | 1 | 2 | 3 |
|:---:|:---:|:---:|:---:|:---:|
| $\mathrm{P}(X=x)$ | $\dfrac{8}{27}$ | $\dfrac{4}{9}$ | $\dfrac{2}{9}$ | $\dfrac{1}{27}$ |

Check: $\dfrac{8}{27}+\dfrac{12}{27}+\dfrac{6}{27}+\dfrac{1}{27} = 1$.

> **Why it earns marks:** Include $x = 0$ and link every probability to its value of $x$ in a ruled table; keep exact fractions (decimals need at least 3 s.f.).

*Ling throws all three coins at the same time repeatedly.*

### 2(b) [2 marks]

**Task:** Probability that at least two heads are obtained for the first time on the 7th throw.

$$
\begin{aligned}
p = \mathrm{P}(X\geqslant 2) & = \dfrac{6}{27}+\dfrac{1}{27} = \dfrac{7}{27}
\end{aligned}
$$

The first success is on the 7th throw, so the first 6 throws are failures:

$$
\begin{aligned}
\mathrm{P} & = \left(\dfrac{20}{27}\right)^{6}\times\dfrac{7}{27} \\
 & = 0.0428\ (3\ \mathrm{s.f.})
\end{aligned}
$$

**Answer:** $0.0428$

> **Why it earns marks:** Success means $X = 2$ or $X = 3$ combined, $p = \frac{7}{27}$; finding the two cases separately and adding them does not give the same result.

### 2(c) [3 marks]

**Task:** Probability that at least two heads are obtained for the second time on the 6th or the 7th throw.

Second success on throw 6: exactly one success in the first 5 throws, then a success.

$$
\begin{aligned}
\mathrm{P}(6\mathrm{th}) & = 5\times\dfrac{7}{27}\left(\dfrac{20}{27}\right)^{4}\times\dfrac{7}{27} = 5\left(\dfrac{20}{27}\right)^{4}\left(\dfrac{7}{27}\right)^{2}
\end{aligned}
$$

Second success on throw 7: exactly one success in the first 6 throws, then a success.

$$
\begin{aligned}
\mathrm{P}(7\mathrm{th}) & = 6\times\dfrac{7}{27}\left(\dfrac{20}{27}\right)^{5}\times\dfrac{7}{27} = 6\left(\dfrac{20}{27}\right)^{5}\left(\dfrac{7}{27}\right)^{2}
\end{aligned}
$$

$$
\begin{aligned}
\mathrm{P} & = 5\left(\dfrac{20}{27}\right)^{4}\left(\dfrac{7}{27}\right)^{2} + 6\left(\dfrac{20}{27}\right)^{5}\left(\dfrac{7}{27}\right)^{2} \\
 & = 0.10118\ldots + 0.08994\ldots \\
 & = 0.191\ (3\ \mathrm{s.f.})
\end{aligned}
$$

**Answer:** $0.191$

> **Why it earns marks:** The first success can be on any of the earlier throws, which gives the factors 5 and 6; the throw on which the second success happens is fixed, so it is not counted in the coefficient.

---

## Question 3

### 3(a) [1 mark]

**Task:** Number of 3-digit numbers greater than 200 from digits 1–7, repetition allowed, divisible by 5.

Divisible by 5 means the last digit is 5. Greater than 200 means the first digit is 2, 3, 4, 5, 6 or 7 (6 choices); the middle digit can be any of the 7 digits.

$$
\begin{aligned}
6\times 7\times 1 & = 42
\end{aligned}
$$

**Answer:** $42$

### 3(b) [3 marks]

**Task:** Number of 3-digit numbers greater than 200 from digits 1–7, no repetition, even.

Consider the last digit, which must be 2, 4 or 6.

For each even last digit, the first digit is chosen from $\{2, 3, 4, 5, 6, 7\}$ without the last digit: 5 choices. The middle digit is any of the 5 digits not yet used: 5 choices.

$$
\begin{aligned}
\mathrm{Last\ digit\ 2}{:} & \quad 5\times 5 = 25 \\
\mathrm{Last\ digit\ 4}{:} & \quad 5\times 5 = 25 \\
\mathrm{Last\ digit\ 6}{:} & \quad 5\times 5 = 25 \\
\mathrm{Total}{:} & \quad 25+25+25 = 75
\end{aligned}
$$

**Answer:** $75$

> **Why it earns marks:** Label each case clearly. A common error was to fix a first digit and then use ${}^{6}\mathrm{P}_{2}$ for the other two digits, which ignores the condition that the number is even.

---

## Question 4

*Every day Haz attempts to complete a particular type of puzzle in less than 10 minutes. On any attempt, the probability that she will succeed is 0.6.*

### 4(a) [3 marks]

**Task:** $\mathrm{P}(\text{at least 7 successes in 9 days})$ when $\mathrm{P}(\text{success}) = 0.6$.

Let $X$ be the number of days she succeeds: $X\sim\mathrm{B}(9,\,0.6)$.

$$
\begin{aligned}
\mathrm{P}(X\geqslant 7) & = \mathrm{P}(7)+\mathrm{P}(8)+\mathrm{P}(9) \\
 & = {}^{9}\mathrm{C}_{7}(0.6)^{7}(0.4)^{2} + {}^{9}\mathrm{C}_{8}(0.6)^{8}(0.4) + (0.6)^{9} \\
 & = 0.161243 + 0.060466 + 0.010078 \\
 & = 0.232\ (3\ \mathrm{s.f.})
\end{aligned}
$$

**Answer:** $0.232$

> **Why it earns marks:** At least 7 includes 7, 8 and 9 (not just 8 and 9), and each term needs its binomial coefficient.

*120 days are chosen at random.*

### 4(b) [5 marks]

**Task:** Normal approximation to $\mathrm{B}(120,\,0.6)$: probability of fewer than 66 successes in 120 days.

$X\sim\mathrm{B}(120,\,0.6)$. Since $np = 72$ and $nq = 48$ are both greater than 5, use a normal approximation.

$$
\begin{aligned}
\mathrm{Mean} & = 120\times 0.6 = 72 \\
\mathrm{Variance} & = 120\times 0.6\times 0.4 = 28.8
\end{aligned}
$$

So $X\approx Y\sim\mathrm{N}(72,\,28.8)$. Fewer than 66 means $X\leqslant 65$, so with a continuity correction use $65.5$:

$$
\begin{aligned}
\mathrm{P}(X<66) & = \mathrm{P}(Y<65.5) \\
 & = \mathrm{P}\left(Z<\dfrac{65.5-72}{\sqrt{28.8}}\right) \\
 & = \mathrm{P}(Z<-1.211) \\
 & = 1-\Phi(1.211) \\
 & = 1-0.8871 \\
 & = 0.113\ (3\ \mathrm{s.f.})
\end{aligned}
$$

**Answer:** $0.113$

> **Why it earns marks:** Marks go for the mean and variance (28.8 is the variance, not the standard deviation), the standardisation with the square root, the continuity correction 65.5, and the correct tail area.

---

## Question 5

*A box contains 3 red pens, 5 blue pens and 2 green pens. Lui chooses one pen at random from the box and keeps it. A green pen is added to the box. Mira now chooses one pen at random from the box and keeps it.*

### 5(a) [1 mark]

**Task:** Probability that Lui and Mira both have a blue pen.

Lui takes a blue pen (5 out of 10). A green pen is added, so 10 pens remain, of which 4 are blue.

$$
\begin{aligned}
\mathrm{P}(B,\,B) & = \dfrac{5}{10}\times\dfrac{4}{10} = \dfrac{1}{5}
\end{aligned}
$$

**Answer:** $\dfrac{1}{5}$ (or $0.2$)

### 5(b) [3 marks]

**Task:** Probability that Mira's pen is red.

After Lui’s pen is removed and a green pen is added, there are always 10 pens for Mira.

$$
\begin{aligned}
\mathrm{P}(\mathrm{Mira\ red}) & = \mathrm{P}(R,R)+\mathrm{P}(B,R)+\mathrm{P}(G,R) \\
 & = \dfrac{3}{10}\times\dfrac{2}{10}+\dfrac{5}{10}\times\dfrac{3}{10}+\dfrac{2}{10}\times\dfrac{3}{10} \\
 & = \dfrac{6}{100}+\dfrac{15}{100}+\dfrac{6}{100} \\
 & = \dfrac{27}{100}
\end{aligned}
$$

**Answer:** $\dfrac{27}{100}$ (or $0.27$)

> **Why it earns marks:** Include P(red, red) and remember that the extra green pen keeps the total at 10 for Mira.

### 5(c) [3 marks]

**Task:** Probability that Lui's pen is red given that Mira's pen is blue or green.

Mira’s pen is blue or green exactly when it is not red.

$$
\begin{aligned}
\mathrm{P}(R_{1}\mid B_{2}\ \mathrm{or}\ G_{2}) & = \dfrac{\mathrm{P}(R_{1}\ \mathrm{and}\ (B_{2}\ \mathrm{or}\ G_{2}))}{\mathrm{P}(B_{2}\ \mathrm{or}\ G_{2})} \\
 & = \dfrac{\dfrac{3}{10}\times\dfrac{8}{10}}{1-\dfrac{27}{100}} \\
 & = \dfrac{0.24}{0.73} = \dfrac{24}{73} \\
 & = 0.329\ (3\ \mathrm{s.f.})
\end{aligned}
$$

**Answer:** $\dfrac{24}{73}$ (or $0.329$)

> **Why it earns marks:** After Lui takes a red pen and a green pen is added, 8 of the 10 pens are blue or green. The denominator is $1-\frac{27}{100}$, not $\mathrm{P}(\mathrm{red}) = \frac{3}{10}$.

---

## Question 6

*The heights, in cm, of the 15 rugby players in each of two teams, the Hippos and the Zebras, are given in a table (Hippos: 165, 168, 172, 172, 176, 178, 181, 184, 185, 188, 188, 190, 191, 192, 195; Zebras: 183, 192, 172, 167, 184, 189, 171, 194, 191, 179, 186, 182, 177, 175, 186).*

### 6(a) [4 marks]

**Task:** Back-to-back stem-and-leaf diagram of the heights, Hippos on the left.

![Back-to-back stem-and-leaf diagram of the heights of the Hippos and the Zebras](JSON/visuals/Mathematics%209709%20May%20June%202026%20Variant%202%20Solved%20Past%20Paper%20-%20Paper%2052%20-%20fig-6a-stem-leaf.svg)

Key: 2 | 17 | 9 represents 172 cm for Hippos and 179 cm for Zebras

> **Why it earns marks:** Stems 16 to 19 (not a split stem), Hippos leaves increase from right to left, leaves lined up vertically with no commas, and one key that names both teams and gives the units (cm).

### 6(b) [2 marks]

**Task:** Interquartile range of the Hippos heights.

There are 15 Hippos heights in order. The median is the 8th value, 184. The lower quartile is the median of the lower 7 values (the 4th value) and the upper quartile is the median of the upper 7 values (the 12th value).

$$
\begin{aligned}
\mathrm{LQ} & = 172, \quad \mathrm{UQ} = 190 \\
\mathrm{IQR} & = 190-172 = 18\ \mathrm{cm}
\end{aligned}
$$

**Answer:** $18\ \mathrm{cm}$

*The player in the Hippos with height $184\ \mathrm{cm}$ is injured. A new player replaces him, and this causes the mean height of the 15 players in the team to increase by $0.5\ \mathrm{cm}$.*

### 6(c) [2 marks]

**Task:** Height of the replacement player when the mean rises by $0.5\ \mathrm{cm}$.

The mean of 15 players goes up by $0.5\ \mathrm{cm}$, so the total height goes up by:

$$
\begin{aligned}
15\times 0.5 & = 7.5\ \mathrm{cm} \\
\mathrm{New\ player} & = 184 + 7.5 = 191.5\ \mathrm{cm}
\end{aligned}
$$

(Check: $\dfrac{2725}{15} = 181.67$ and $\dfrac{2725-184+191.5}{15} = 182.17$, an increase of $0.5$.)

**Answer:** $191.5\ \mathrm{cm}$

> **Why it earns marks:** The new player must be $15\times 0.5 = 7.5\ \mathrm{cm}$ taller than the injured player; adding just 0.5 cm is a common error.

---

## Question 7

*The lengths of the leaves of a certain type of tree are normally distributed with mean $\mu\ \mathrm{cm}$ and standard deviation $\sigma\ \mathrm{cm}$. It is known that 20% of the leaves have a length less than $3.60\ \mathrm{cm}$ and 70% of the leaves have a length greater than $5.40\ \mathrm{cm}$.*

### 7(a) [5 marks]

**Task:** Find $\mu$ and $\sigma$ given $\mathrm{P}(X<3.60) = 0.2$ and $\mathrm{P}(X>5.40) = 0.7$.

$\mathrm{P}(X<3.60) = 0.2$ gives $z = -0.842$. $\mathrm{P}(X>5.40) = 0.7$ means $\mathrm{P}(X<5.40) = 0.3$, which gives $z = -0.524$.

$$
\begin{aligned}
\dfrac{3.60-\mu}{\sigma} & = -0.842 \quad\Rightarrow\quad 3.60-\mu = -0.842\sigma \\
\dfrac{5.40-\mu}{\sigma} & = -0.524 \quad\Rightarrow\quad 5.40-\mu = -0.524\sigma
\end{aligned}
$$

Subtract the first equation from the second:

$$
\begin{aligned}
1.80 & = 0.318\sigma \\
\sigma & = \dfrac{1.80}{0.318} = 5.660\ldots \\
\mu & = 3.60 + 0.842\times 5.660 = 8.366\ldots
\end{aligned}
$$

**Answer:** $\mu = 8.37$, $\sigma = 5.66$

> **Why it earns marks:** Both $z$-values are negative because 3.60 and 5.40 are both below the mean. Use $z$-values ($0.842$, $0.524$) in the equations, not probabilities such as $0.7881$.

*The lengths of 600 randomly chosen leaves of a different type of tree are normally distributed with mean $4.63\ \mathrm{cm}$ and standard deviation $0.55\ \mathrm{cm}$.*

### 7(b) [4 marks]

**Task:** Expected number of 600 leaves, $X\sim\mathrm{N}(4.63,\,0.55^{2})$, within $0.6\ \mathrm{cm}$ of the mean.

$$
\begin{aligned}
\mathrm{P}(4.03<X<5.23) & = \mathrm{P}\left(\dfrac{-0.6}{0.55}<Z<\dfrac{0.6}{0.55}\right) \\
 & = \mathrm{P}(-1.091<Z<1.091) \\
 & = 2\Phi(1.091)-1 \\
 & = 2\times 0.8623-1 \\
 & = 0.7246
\end{aligned}
$$

$$
\begin{aligned}
\mathrm{Expected\ number} & = 600\times 0.7246 = 434.76
\end{aligned}
$$

**Answer:** $434$ leaves

> **Why it earns marks:** The question asks for a number of leaves, so multiply the probability by 600 and give a whole number.

---

## Sources

- Question paper 9709/52 May/June 2026: https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/9709_s26_qp_52.pdf
- Mark scheme 9709/52 May/June 2026: https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/9709_s26_ms_52.pdf
- Principal Examiner Report for Teachers, 9709 June 2026 (Paper 9709/52, PDF pp. 72–77): https://dynamicpapers.com/wp-content/uploads/2026/11/9709%20Mathematics%20June%202026%20Examiner%20Report.pdf
- Syllabus 9709 for 2026–2027 (Version 5): https://www.cambridgeinternational.org/Images/697427-2026-2027-syllabus.pdf

## Gaps

None.
