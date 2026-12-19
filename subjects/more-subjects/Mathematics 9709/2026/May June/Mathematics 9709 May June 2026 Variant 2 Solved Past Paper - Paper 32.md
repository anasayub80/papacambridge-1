# Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 32

**Cambridge International AS & A Level Mathematics 9709/32, Paper 3 Pure Mathematics 3, May/June 2026**  
Total: 75 marks · Questions 1–10 (20 parts) · Status: **ready** (all parts verified against the 9709/32 mark scheme)  
Give non-exact answers to 3 significant figures (angles in degrees to 1 d.p.) unless the question says otherwise.

PDF: [PDFs/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 32.pdf](PDFs/Mathematics%209709%20May%20June%202026%20Variant%202%20Solved%20Past%20Paper%20-%20Paper%2032.pdf) · JSON: [JSON/Mathematics 9709 May June 2026 Variant 2 Solved Past Paper - Paper 32.json](JSON/Mathematics%209709%20May%20June%202026%20Variant%202%20Solved%20Past%20Paper%20-%20Paper%2032.json)

---

## Question 1

### 1  [3 marks]

*Task:* Divide $4x^3-4x^2+7x+2$ by $2x-1$ and state the quotient and the remainder.

Algebraic long division by $2x-1$:

$$\begin{aligned}
4x^3 \div 2x = 2x^2: & \quad 2x^2(2x-1) = 4x^3-2x^2 \\
 & \quad (4x^3-4x^2+7x+2)-(4x^3-2x^2) = -2x^2+7x+2 \\
-2x^2 \div 2x = -x: & \quad -x(2x-1) = -2x^2+x \\
 & \quad (-2x^2+7x+2)-(-2x^2+x) = 6x+2 \\
6x \div 2x = 3: & \quad 3(2x-1) = 6x-3 \\
 & \quad (6x+2)-(6x-3) = 5
\end{aligned}$$

Check:

$$4x^3-4x^2+7x+2 = (2x-1)(2x^2-x+3)+5$$

**Quotient** $2x^2-x+3$,   **remainder** $5$

> *Why it earns marks:* M1 for reaching a partial quotient $2x^2+kx$; A1 for the quotient; A1 for the remainder. The examiner report notes slips at the last subtraction, such as $2-(-3)=6$: take care with signs.

---

## Question 2

### 2  [4 marks]

*Task:* Solve $2^{5-2x}=\frac{4^{x+1}}{3}$, giving $x$ in the form $\frac{\ln a}{\ln b}$ with $a$, $b$ integers.

Write every power with base 2:

$$\begin{aligned}
3\times 2^{5-2x} &= 4^{x+1} = 2^{2x+2} \\
3 &= \dfrac{2^{2x+2}}{2^{5-2x}} = 2^{4x-3}
\end{aligned}$$

Take natural logarithms:

$$\begin{aligned}
\ln 3 &= (4x-3)\ln 2 \\
4x\ln 2 &= \ln 3 + 3\ln 2 = \ln 3+\ln 8 = \ln 24 \\
x &= \dfrac{\ln 24}{4\ln 2} = \dfrac{\ln 24}{\ln 16}
\end{aligned}$$

**Answer:**  $x = \dfrac{\ln 24}{\ln 16}$

> *Why it earns marks:* B1 for a single base, B1 for an equation with a single index term ($3=2^{4x-3}$), M1 for taking logs to get a linear equation, A1 for $\frac{\ln 24}{\ln 16}$. Leaving $\frac{\ln 24}{4\ln 2}$ is not in the required form, so combine the logs fully.

---

## Question 3

### 3(a)  [2 marks]

*Task:* Write $st$ in the form $r\mathrm{e}^{\mathrm{i}\theta}$ with $-\pi<\theta\leqslant\pi$, $r>0$.

$s = 3\mathrm{e}^{2\mathrm{i}}$ (modulus 3, argument 2) and $t = 2\mathrm{e}^{-\mathrm{i}}$ (modulus 2, argument $-1$).

Multiply the moduli and add the arguments:

$$\begin{aligned}
st &= (3\times 2)\,\mathrm{e}^{\mathrm{i}(2-1)} \\
 &= 6\mathrm{e}^{\mathrm{i}}
\end{aligned}$$

So $r = 6$ and $\theta = 1$ (which lies in $-\pi<\theta\leqslant\pi$).

### 3(b)  [2 marks]

*Task:* State the two geometric effects on $OA$ of multiplying $s$ by $t$.

$|st| = 6 = 2|s|$ and $\arg(st) = 1 = \arg s - 1$, so $OB$ is obtained from $OA$ by:

• an **enlargement** (centre $O$) with **scale factor 2** (the length $OA=3$ is doubled to $OB=6$);

• a **clockwise rotation** about $O$ through **1 radian** (equivalently a rotation of $-1$ radian).

> *Why it earns marks:* Each B1 needs both the type and the size: 'enlargement, scale factor 2' and 'rotation, clockwise, 1 radian'. Terms like 'stretch along the $y$-axis' or a rotation without a direction do not score.

---

## Question 4

### 4  [5 marks]

*Task:* Form a quartic equation and find the square roots of $3-6\sqrt{2}\,\mathrm{i}$ in exact Cartesian form.

Let $(x+\mathrm{i}y)^2 = 3-6\sqrt{2}\,\mathrm{i}$. Then $x^2-y^2+2xy\,\mathrm{i} = 3-6\sqrt{2}\,\mathrm{i}$, so

$$\begin{aligned}
x^2-y^2 &= 3 \\
2xy &= -6\sqrt{2} \quad\Rightarrow\quad y = -\dfrac{3\sqrt{2}}{x}
\end{aligned}$$

Substitute for $y$:

$$\begin{aligned}
x^2-\dfrac{18}{x^2} &= 3 \\
x^4-3x^2-18 &= 0 \\
(x^2-6)(x^2+3) &= 0
\end{aligned}$$

$x$ is real, so $x^2 = 6$, giving $x = \pm\sqrt{6}$ and $y = -\dfrac{3\sqrt{2}}{\pm\sqrt{6}} = \mp\sqrt{3}$.

**Square roots:**  $\sqrt{6}-\sqrt{3}\,\mathrm{i}$  and  $-\sqrt{6}+\sqrt{3}\,\mathrm{i}$,  i.e.  $\pm\left(\sqrt{6}-\sqrt{3}\,\mathrm{i}\right)$

> *Why it earns marks:* Both roots are needed, written as $x+\mathrm{i}y$. The factor $x^2+3$ gives no real $x$, so it is rejected.

---

## Question 5

### 5(a)  [6 marks]

*Task:* For $x=2\theta-\tan 2\theta$, $y=6\theta+2\ln(\cos 2\theta)$, find $\frac{\mathrm{d}y}{\mathrm{d}x}$ in terms of $\tan 2\theta$.

$$\begin{aligned}
\dfrac{\mathrm{d}x}{\mathrm{d}\theta} &= 2-2\sec^2 2\theta \\
\dfrac{\mathrm{d}y}{\mathrm{d}\theta} &= 6+2\times\dfrac{-2\sin 2\theta}{\cos 2\theta} = 6-\dfrac{4\sin 2\theta}{\cos 2\theta}
\end{aligned}$$

Use $\sec^2 2\theta = 1+\tan^2 2\theta$ and $\dfrac{\sin 2\theta}{\cos 2\theta} = \tan 2\theta$:

$$\begin{aligned}
\dfrac{\mathrm{d}x}{\mathrm{d}\theta} &= 2-2(1+\tan^2 2\theta) = -2\tan^2 2\theta \\
\dfrac{\mathrm{d}y}{\mathrm{d}\theta} &= 6-4\tan 2\theta
\end{aligned}$$

$$\begin{aligned}
\dfrac{\mathrm{d}y}{\mathrm{d}x} &= \dfrac{\mathrm{d}y}{\mathrm{d}\theta}\div\dfrac{\mathrm{d}x}{\mathrm{d}\theta} = \dfrac{6-4\tan 2\theta}{-2\tan^2 2\theta} \\
 &= \dfrac{2\tan 2\theta-3}{\tan^2 2\theta}
\end{aligned}$$

> *Why it earns marks:* B1 for $\frac{\mathrm{d}x}{\mathrm{d}\theta}$; M1 A1 for the chain rule on $\ln(\cos 2\theta)$; M1 for $\frac{\mathrm{d}y}{\mathrm{d}\theta}\div\frac{\mathrm{d}x}{\mathrm{d}\theta}$; M1 for using $\sec^2 2\theta=1+\tan^2 2\theta$; A1 for the answer in terms of $\tan 2\theta$. A common error was losing the factors of 2 from $2\theta$.

### 5(b)  [4 marks]

*Task:* Find the exact coordinates of the point where the gradient of the tangent is $-1$.

Let $T = \tan 2\theta$. Set $\dfrac{\mathrm{d}y}{\mathrm{d}x} = -1$:

$$\begin{aligned}
\dfrac{2T-3}{T^2} &= -1 \\
T^2+2T-3 &= 0 \\
(T-1)(T+3) &= 0
\end{aligned}$$

For $0\leqslant\theta\leqslant\frac{1}{4}\pi$, $0\leqslant 2\theta\leqslant\frac{1}{2}\pi$, so $\tan 2\theta\geqslant 0$ and $T=-3$ is rejected.

$\tan 2\theta = 1 \Rightarrow 2\theta = \frac{1}{4}\pi \Rightarrow \theta = \frac{1}{8}\pi$.

$$\begin{aligned}
x &= \dfrac{1}{4}\pi-\tan\dfrac{1}{4}\pi = \dfrac{1}{4}\pi-1 \\
y &= \dfrac{3}{4}\pi+2\ln\left(\cos\dfrac{1}{4}\pi\right) = \dfrac{3}{4}\pi+2\ln\dfrac{\sqrt{2}}{2} = \dfrac{3}{4}\pi-\ln 2
\end{aligned}$$

**Coordinates:**  $\left(\dfrac{1}{4}\pi-1,\ \dfrac{3}{4}\pi-\ln 2\right)$

> *Why it earns marks:* The trigonometric values must be evaluated exactly; an answer left with $\tan^{-1}1$ or $45^\circ$ scores A0.

---

## Question 6

### 6(a)  [4 marks]

*Task:* Find the exact gradient of $y=x\tan^{-1}3x$ at $x=\frac{1}{3}$.

$\dfrac{\mathrm{d}}{\mathrm{d}x}\left(\tan^{-1}3x\right) = \dfrac{3}{1+(3x)^2} = \dfrac{3}{1+9x^2}$. Product rule:

$$\dfrac{\mathrm{d}y}{\mathrm{d}x} = x\times\dfrac{3}{1+9x^2}+\tan^{-1}3x = \dfrac{3x}{1+9x^2}+\tan^{-1}3x$$

At $x = \frac{1}{3}$:

$$\begin{aligned}
\dfrac{\mathrm{d}y}{\mathrm{d}x} &= \dfrac{1}{1+1}+\tan^{-1}1 \\
 &= \dfrac{1}{4}\pi+\dfrac{1}{2}
\end{aligned}$$

> *Why it earns marks:* Use radians: $\tan^{-1}1=\frac{1}{4}\pi$, not $45^\circ$. The examiner report notes $\frac{3}{1+3x^2}$ and $\frac{1}{1+9x^2}$ as common wrong derivatives.

### 6(b)  [6 marks]

*Task:* Find the exact value of $\int_0^{1/3} x\tan^{-1}3x\,\mathrm{d}x$.

Integrate by parts with $u = \tan^{-1}3x$, $\dfrac{\mathrm{d}v}{\mathrm{d}x} = x$:

$$\int x\tan^{-1}3x\,\mathrm{d}x = \dfrac{1}{2}x^2\tan^{-1}3x-\int\dfrac{1}{2}x^2\times\dfrac{3}{1+9x^2}\,\mathrm{d}x$$

Rewrite the remaining integrand:

$$\dfrac{3x^2}{2(1+9x^2)} = \dfrac{1}{6}\times\dfrac{9x^2}{1+9x^2} = \dfrac{1}{6}-\dfrac{1}{6(1+9x^2)}$$

So

$$\int x\tan^{-1}3x\,\mathrm{d}x = \dfrac{1}{2}x^2\tan^{-1}3x-\dfrac{1}{6}x+\dfrac{1}{18}\tan^{-1}3x$$

Apply the limits:

$$\begin{aligned}
\int_0^{\frac{1}{3}} y\,\mathrm{d}x &= \left[\dfrac{1}{2}x^2\tan^{-1}3x-\dfrac{1}{6}x+\dfrac{1}{18}\tan^{-1}3x\right]_0^{\frac{1}{3}} \\
 &= \dfrac{1}{18}\times\dfrac{\pi}{4}-\dfrac{1}{18}+\dfrac{1}{18}\times\dfrac{\pi}{4}-0 \\
 &= \dfrac{1}{36}\pi-\dfrac{1}{18}
\end{aligned}$$

> *Why it earns marks:* Note $\int\frac{1}{1+9x^2}\,\mathrm{d}x=\frac{1}{3}\tan^{-1}3x$. The examiner report flags $\int\frac{x^2}{1+9x^2}\,\mathrm{d}x=k\ln(1+9x^2)$ as a common error; divide first.

---

## Question 7

### 7(a)  [4 marks]

*Task:* Show that $a$ satisfies $\sin^2 3a+6\sin 3a-3=0$, where the gradient of $y=\frac{3+\sin 3x}{2-\cos 3x}$ is $-\frac{3}{2}$ at $x=a$.

Quotient rule:

$$\begin{aligned}
\dfrac{\mathrm{d}y}{\mathrm{d}x} &= \dfrac{(2-\cos 3x)(3\cos 3x)-(3+\sin 3x)(3\sin 3x)}{(2-\cos 3x)^2} \\
 &= \dfrac{6\cos 3x-9\sin 3x-3(\cos^2 3x+\sin^2 3x)}{(2-\cos 3x)^2} = \dfrac{6\cos 3x-9\sin 3x-3}{(2-\cos 3x)^2}
\end{aligned}$$

Set the gradient equal to $-\frac{3}{2}$ at $x=a$:

$$\begin{aligned}
2(6\cos 3a-9\sin 3a-3) &= -3(2-\cos 3a)^2 \\
12\cos 3a-18\sin 3a-6 &= -12+12\cos 3a-3\cos^2 3a \\
3\cos^2 3a-18\sin 3a+6 &= 0 \\
3(1-\sin^2 3a)-18\sin 3a+6 &= 0 \\
-3\sin^2 3a-18\sin 3a+9 &= 0 \\
\sin^2 3a+6\sin 3a-3 &= 0
\end{aligned}$$

> *Why it earns marks:* This is a 'show that' (answer given), so every line must be shown with brackets used correctly, and the final line written in terms of $a$.

### 7(b)  [3 marks]

*Task:* Hence find the values of $a$ for $0\leqslant a\leqslant\pi$.

$$\begin{aligned}
\sin 3a &= \dfrac{-6\pm\sqrt{36+12}}{2} = -3\pm 2\sqrt{3}
\end{aligned}$$

$-3-2\sqrt{3}<-1$ is impossible, so $\sin 3a = -3+2\sqrt{3} = 0.46410\ldots$

For $0\leqslant a\leqslant\pi$, $0\leqslant 3a\leqslant 3\pi$:

$$\begin{aligned}
3a &= 0.48276,\ \ \pi-0.48276,\ \ 2\pi+0.48276,\ \ 3\pi-0.48276 \\
3a &= 0.48276,\ \ 2.65883,\ \ 6.76595,\ \ 8.94202
\end{aligned}$$

**Answer:**  $a = 0.161,\ 0.886,\ 2.26,\ 2.98$

> *Why it earns marks:* Work in radians and find all four solutions in $0\leqslant 3a\leqslant 3\pi$ before dividing by 3. Keep full accuracy until the end to avoid rounding errors.

---

## Question 8

### 8(a)  [2 marks]

*Task:* By sketching suitable graphs, show that $\mathrm{cosec}\,\frac{1}{2}x=\frac{1}{2}(x+3)$ has exactly one root in $0\leqslant x\leqslant\pi$.

Sketch $y = \mathrm{cosec}\,\frac{1}{2}x$ and $y = \frac{1}{2}(x+3)$ for $0\leqslant x\leqslant\pi$:

![Figure 8(a): sketch of $y=\mathrm{cosec}\,\tfrac{1}{2}x$ and $y=\tfrac{1}{2}(x+3)$ for $0\leqslant x\leqslant\pi$](JSON/visuals/Mathematics%209709%20May%20June%202026%20Variant%202%20Solved%20Past%20Paper%20-%20Paper%2032%20-%20fig-8a-sketch.svg)

$y=\mathrm{cosec}\,\frac{1}{2}x$ decreases from $+\infty$ (asymptote $x=0$) to its minimum value 1 at $x=\pi$, while the line $y=\frac{1}{2}(x+3)$ increases from $\frac{3}{2}$ to $\frac{1}{2}(\pi+3)$. The graphs cross **exactly once**, so the equation has exactly one root in the interval.

> *Why it earns marks:* M1 for the cosec curve (asymptote at the $y$-axis, minimum at $(\pi, 1)$ above the $x$-axis); A1 for the line through $(0, \frac{3}{2})$ on a consistent scale and a clear statement of the single intersection.

### 8(b)  [2 marks]

*Task:* Show by calculation that the root lies between 1 and 1.2.

Let $\mathrm{f}(x) = \mathrm{cosec}\,\frac{1}{2}x-\frac{1}{2}(x+3)$ (radians):

$$\begin{aligned}
\mathrm{f}(1) &= 2.0858\ldots-2 = 0.0858\ldots>0 \\
\mathrm{f}(1.2) &= 1.7710\ldots-2.1 = -0.3290\ldots<0
\end{aligned}$$

f is continuous on $[1, 1.2]$ and changes sign, so the root lies between 1 and 1.2.

> *Why it earns marks:* Both values must be calculated and the sign change stated as the reason. Working in degrees scores M0.

### 8(c)  [2 marks]

*Task:* Show that a convergent sequence from $x_{n+1}=2\sin^{-1}\left(\frac{2}{x_n+3}\right)$ converges to the root of the equation in 8(a).

If the sequence converges to $x$, then $x_{n+1}\to x$ and $x_n\to x$, so $x$ satisfies

$$\begin{aligned}
x &= 2\sin^{-1}\left(\dfrac{2}{x+3}\right) \\
\sin\tfrac{1}{2}x &= \dfrac{2}{x+3} \\
\dfrac{1}{\sin\frac{1}{2}x} &= \dfrac{x+3}{2} \\
\mathrm{cosec}\,\tfrac{1}{2}x &= \tfrac{1}{2}(x+3)
\end{aligned}$$

which is the equation in 8(a).

> *Why it earns marks:* Start by replacing $x_{n+1}$ and $x_n$ by $x$, then rearrange fully to the given equation (answer given).

### 8(d)  [3 marks]

*Task:* Use the iteration to find the root to 3 d.p., giving each iterate to 5 d.p.

Take $x_1 = 1$ (radians):

$$\begin{aligned}
x_1 &= 1 \\
x_2 &= 2\sin^{-1}\left(\dfrac{2}{4}\right) = 1.04720 \\
x_3 &= 1.03376 \\
x_4 &= 1.03755 \\
x_5 &= 1.03648 \\
x_6 &= 1.03678 \\
x_7 &= 1.03669
\end{aligned}$$

$x_6$ and $x_7$ both round to 1.037 (and the iterates oscillate about the root), so

**Root** $= 1.037$ (3 d.p.)

> *Why it earns marks:* Iterate until two consecutive values agree to 3 d.p. The examiner report notes that 1.036 was a common wrong conclusion from correct iterates.

---

## Question 9

### 9(a)  [2 marks]

*Task:* Find a vector equation for the line $m$ through $A$ and $B$.

$$\overrightarrow{AB} = \begin{pmatrix}4\\3\\1\end{pmatrix}-\begin{pmatrix}3\\4\\1\end{pmatrix}=\begin{pmatrix}1\\-1\\0\end{pmatrix}$$

$$m:\quad \mathbf{r} = \begin{pmatrix}3\\4\\1\end{pmatrix}+\lambda\begin{pmatrix}1\\-1\\0\end{pmatrix}$$

> *Why it earns marks:* M1 for using a point and the direction vector $\overrightarrow{AB}$; A1 for a complete equation beginning $\mathbf{r} = \ldots$ (starting with $m = \ldots$ or $\overrightarrow{AB} = \ldots$ scores A0).

### 9(b)  [4 marks]

*Task:* Determine whether $l$ and $m$ are parallel, intersect or are skew.

General points: on $l$, $(6+\mu,\ -1-\mu,\ -3-2\mu)$; on $m$, $(3+\lambda,\ 4-\lambda,\ 1)$.

Equate components:

$$\begin{aligned}
\mathbf{k}: & \quad -3-2\mu = 1 \quad\Rightarrow\quad \mu = -2 \\
\mathbf{i}: & \quad 6+\mu = 3+\lambda \quad\Rightarrow\quad 4 = 3+\lambda \quad\Rightarrow\quad \lambda = 1 \\
\mathbf{j}: & \quad -1-\mu = -1-(-2) = 1, \qquad 4-\lambda = 4-1 = 3, \qquad 1\neq 3
\end{aligned}$$

The three equations are not all satisfied, so the lines do **not** intersect.

Direction vectors:

$$l:\ \begin{pmatrix}1\\-1\\-2\end{pmatrix}\qquad m:\ \begin{pmatrix}1\\-1\\0\end{pmatrix}\qquad \begin{pmatrix}1\\-1\\-2\end{pmatrix}\neq k\begin{pmatrix}1\\-1\\0\end{pmatrix}$$

so the lines are **not parallel**.

Not parallel and not intersecting: the lines are **skew**.

> *Why it earns marks:* Show the contradiction explicitly and name which vectors are the direction vectors before concluding 'skew'.

### 9(c)  [6 marks]

*Task:* $P$ lies on $l$ with angle $PAB=60^\circ$. Find the position vector of $P$.

$$\overrightarrow{AP} = \begin{pmatrix}6+\mu\\-1-\mu\\-3-2\mu\end{pmatrix}-\begin{pmatrix}3\\4\\1\end{pmatrix}=\begin{pmatrix}3+\mu\\-5-\mu\\-4-2\mu\end{pmatrix},\qquad \overrightarrow{AB} = \begin{pmatrix}1\\-1\\0\end{pmatrix}$$

$$\begin{aligned}
\overrightarrow{AP}\cdot\overrightarrow{AB} &= (3+\mu)+(5+\mu)+0 = 8+2\mu \\
|\overrightarrow{AB}| &= \sqrt{2} \\
|\overrightarrow{AP}|^2 &= (3+\mu)^2+(5+\mu)^2+(4+2\mu)^2 = 6\mu^2+32\mu+50
\end{aligned}$$

Angle $PAB = 60^\circ$:

$$\begin{aligned}
\dfrac{8+2\mu}{\sqrt{2}\sqrt{6\mu^2+32\mu+50}} &= \cos 60^\circ = \dfrac{1}{2} \\
4(8+2\mu)^2 &= 2(6\mu^2+32\mu+50) \\
128+64\mu+8\mu^2 &= 6\mu^2+32\mu+50 \\
\mu^2+16\mu+39 &= 0 \\
(\mu+3)(\mu+13) &= 0
\end{aligned}$$

$\mu=-13$ gives $8+2\mu=-18<0$, i.e. $\cos PAB=-\frac{1}{2}$ (angle $120^\circ$), so reject it. Hence $\mu=-3$:

$$\overrightarrow{OP} = \begin{pmatrix}6\\-1\\-3\end{pmatrix}-3\begin{pmatrix}1\\-1\\-2\end{pmatrix}=\begin{pmatrix}3\\2\\3\end{pmatrix}$$

> *Why it earns marks:* Squaring introduces the extra root $\mu=-13$, which gives an angle of $120^\circ$; it must be rejected. Give $\overrightarrow{OP}$, not $\overrightarrow{AP}$.

---

## Question 10

### 10(a)  [4 marks]

*Task:* Express $\frac{x+3}{(x-1)(2x-6)}$ in partial fractions.

$$\dfrac{x+3}{(x-1)(2x-6)} = \dfrac{A}{x-1}+\dfrac{B}{2x-6} \quad\Rightarrow\quad x+3 = A(2x-6)+B(x-1)$$

$$\begin{aligned}
x = 1:\quad 4 &= -4A \quad\Rightarrow\quad A = -1 \\
x = 3:\quad 6 &= 2B \quad\Rightarrow\quad B = 3
\end{aligned}$$

$$\dfrac{x+3}{(x-1)(2x-6)} = -\dfrac{1}{x-1}+\dfrac{3}{2x-6}$$

> *Why it earns marks:* The examiner report notes that $2B=6$ was sometimes solved as $B=6$; check by substituting another value of $x$.

### 10(b)  [7 marks]

*Task:* Solve $(x-1)(2x-6)\frac{\mathrm{d}y}{\mathrm{d}x}=\frac{x+3}{\ln(2y)}$ given $y=1$ when $x=4$.

Separate the variables:

$$\int\ln(2y)\,\mathrm{d}y = \int\left(-\dfrac{1}{x-1}+\dfrac{3}{2x-6}\right)\mathrm{d}x$$

Left side by parts ($u=\ln 2y$, $\dfrac{\mathrm{d}v}{\mathrm{d}y}=1$):

$$\int\ln(2y)\,\mathrm{d}y = y\ln(2y)-\int y\times\dfrac{1}{y}\,\mathrm{d}y = y\ln(2y)-y$$

So

$$y\ln(2y)-y = -\ln(x-1)+\dfrac{3}{2}\ln(2x-6)+C$$

Use $x=4$, $y=1$:

$$\begin{aligned}
\ln 2-1 &= -\ln 3+\dfrac{3}{2}\ln 2+C \\
C &= \ln 3-\dfrac{1}{2}\ln 2-1
\end{aligned}$$

**Answer:**

$$y\ln(2y)-y = -\ln(x-1)+\dfrac{3}{2}\ln(2x-6)+\ln 3-\dfrac{1}{2}\ln 2-1$$

> *Why it earns marks:* B1 separation, B1 B1 for the two log terms, M1 A1 for integration by parts giving $y\ln 2y-y$, M1 A1 for the constant. $\int\ln 2y\,\mathrm{d}y$ is not $\frac{1}{2y}$.

---

## Sources

- 9709/32 May/June 2026 question paper (Paper 3 Pure Mathematics 3): https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/9709_s26_qp_32.pdf

- 9709/32 May/June 2026 mark scheme (Maximum Mark 75): https://pastpapers.papacambridge.com/directories/CAIE/CAIE-pastpapers/upload/9709_s26_ms_32.pdf

- 9709 Mathematics June 2026 Principal Examiner Report for Teachers (Paper 9709/32 section): https://dynamicpapers.com/wp-content/uploads/2026/11/9709%20Mathematics%20June%202026%20Examiner%20Report.pdf

- Cambridge International AS & A Level Mathematics 9709 syllabus for 2026 and 2027 (Version 5): https://www.cambridgeinternational.org/Images/697427-2026-2027-syllabus.pdf


No gaps: every part is verified against the exact mark scheme.
