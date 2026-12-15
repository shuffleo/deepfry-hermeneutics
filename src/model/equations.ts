// PN5: each measure's formula as LaTeX for its hover card: one display equation, and a sentence naming its symbols,
// whose `$…$` spans are inline math. They say what G_Formula in content/metrics.json says. `pnpm math` turns them into
// MathML in src/app/analyzer/equations.mathml.ts, so no TeX reaches the page.
export type Equation = { tex: string; where: string }

export const EQUATIONS: Record<string, Equation> = {
  colorfulness: {
    tex: String.raw`\begin{aligned} rg &= R - G \qquad yb = \tfrac{1}{2}(R + G) - B \\ M &= \sqrt{\sigma_{rg}^2 + \sigma_{yb}^2} + 0.3\sqrt{\mu_{rg}^2 + \mu_{yb}^2} \end{aligned}`,
    where: String.raw`Per pixel, with $R$, $G$ and $B$ on 0..255; $\sigma$ and $\mu$ are the spread and the mean over the frame.`,
  },
  harmony: {
    tex: String.raw`\begin{aligned} F &= \sum_i d(h_i, E_T(h_i))\, s_i \\ \mathrm{Harmony} &= 1 - \frac{\min_{T} F}{90^\circ \sum_i s_i} \end{aligned}`,
    where: String.raw`$h_i$ and $s_i$ are each pixel's hue and saturation, $d$ the arc to $E_T$, the nearest sector border of Matsuda's template $T$ (i, V, L, I, T, Y or X), each tried at every 1° turn.`,
  },
  colorEntropy: {
    tex: String.raw`H = -\sum_{i=1}^{512} p_i \log_2 p_i`,
    where: String.raw`$p_i$ is the share of pixels in bin $i$ of an 8 × 8 × 8 RGB histogram.`,
  },
  drift: {
    tex: String.raw`d = \sum_l \frac{1}{H_l W_l} \sum_{h,w} \lVert w_l \odot (\hat{y}^l_{hw} - \hat{y}^l_{1,hw}) \rVert_2^2`,
    where: String.raw`LPIPS: $\hat{y}^l$ and $\hat{y}^l_1$ are layer $l$'s deep AlexNet features of this frame and of frame 01, and $w_l$ weighs them by what human judges found different (v0.1 weights).`,
  },
  similarity: {
    tex: String.raw`\mathrm{SSIM} = \frac{(2\mu_x\mu_y + C_1)(2\sigma_{xy} + C_2)}{(\mu_x^2 + \mu_y^2 + C_1)(\sigma_x^2 + \sigma_y^2 + C_2)}`,
    where: String.raw`Averaged over Gaussian windows ($\sigma = 1.5$) of luma, $x$ this frame and $y$ frame 01.`,
  },
  quality: {
    tex: String.raw`Q = \operatorname{softmax}(\cos(v, t_{+}),\, \cos(v, t_{-}))_{+}`,
    where: String.raw`CLIP-IQA: $v$ is the image's CLIP embedding, $t_{+}$ and $t_{-}$ the antonym prompts “Good photo.” and “Bad photo.”; $Q$ is the share for “Good photo.”.`,
  },
  rmsContrast: {
    tex: String.raw`C = \sqrt{\tfrac{1}{N} \textstyle\sum_i (Y_i - \bar{Y})^2}`,
    where: String.raw`The standard deviation of luma $Y$ on 0..1 (Rec. 709 weights) over the frame's $N$ pixels.`,
  },
  nearBlack: {
    tex: String.raw`B = \frac{\lvert \{\, i : Y_i < 0.08 \,\} \rvert}{N}`,
    where: String.raw`The share of the $N$ pixels whose luma $Y$ (Rec. 709 weights, 0..1) is under 0.08.`,
  },
  redCast: {
    tex: String.raw`\bar{a}^{*} = \frac{1}{N} \sum_i a^{*}_i`,
    where: String.raw`The mean CIELAB $a^{*}$ over the frame's $N$ pixels, D65.`,
  },
  chroma: {
    tex: String.raw`\bar{C}^{*}_{ab} = \frac{1}{N} \sum_i \sqrt{a_i^{*2} + b_i^{*2}}`,
    where: String.raw`Per pixel in CIELAB, D65, averaged over the frame's $N$ pixels.`,
  },
  noise: {
    tex: String.raw`\hat{\sigma} = \frac{\operatorname{median}_i \lvert d_i \rvert}{0.6745}`,
    where: String.raw`Donoho's wavelet estimate: $d_i$ are the finest diagonal wavelet coefficients of 8-bit luma.`,
  },
  stepSsim: {
    tex: String.raw`\mathrm{SSIM}(x_t,\, x_{t-1})`,
    where: String.raw`SSIM to the previous frame, with the same settings as Similarity; 1 at frame 01.`,
  },
}
