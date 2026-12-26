# Deepfry Hermeneutics

Modern media and generative AI increasingly flatten cultural identity into hollow, nostalgic clichés. *Deepfry Hermeneutics* stages a performative autopsy of how mainstream image models map placeness. Instead of treating AI images as finished artworks, it approaches the model as an active urban terrain to be navigated via an algorithmic *dérive*, feeding its own output back into itself over and over to force a place’s identity further into its own spectacle with every round.

Each editing prompt acts as a shovel: a stratigraphic cut into the model's latent space. Asking for *"more and more"* forces the machine to excavate its most stereotypical or statistically common signifiers. Played in order, each sequence exposes the psychogeographic bias beneath the surface, like what the model fixates on, what it drops, and how minor background details mutate into dominant motifs. Early on, neon, double-decker trams, and crowded streets remain legible. Over time, they decay into fossilized signifiers: the brutal color of neon lights and extreme density stripped of coherent form.

Echoing Jacques Derrida’s *hauntology* and Mark Fisher’s *slow cancellation of the future*, the feedback loop traps the city in a hyper-accelerated present. The frame grows denser and more chaotic, yet stays locked in semiotic stasis, intensifying existing tropes instead of imagining anything new. Can a place become more recognizable to an algorithm while losing everything that makes it distinct—and felt—to humans? And what does it mean when an automated score climbs even as the lived city visibly falls apart?

Eventually, the demand for *"more Hong Kong"* becomes impossible to satisfy, and the system succumbs to visual entropy. In the late stages, the disintegration of form turns into a kind of post-human sublime, unanchored from reality.

"Hong Kong" is the first series, pairing sequences generated with GPT Image, Nano Banana Pro, and Krea. Future series will excavate other cities and iteration lengths.



## First series · Hong Kong

It began with the following prompt:

> A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing.

For each subsequent image, the instruction was the same:

> Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong

## Experience the work

[https://deepfry-hermeneutics.leolau.hk/](https://deepfry-hermeneutics.leolau.hk/) 

The interface is called **Deepfry Hermeneutics**. It contains several modes for you analyze the sequence:

- **Tag analysis:** Grounding DINO proposes boxes for Leo Lau’s curated taxonomy (`content/keyword-taxonomy.json`). Local Muse suggests label corrections; independent review decides what ships. RAM++ supplies optional frame tags. See the [accuracy-first workflow](analysis/ground/QUALITY.md).
- **Image data analysis:** Tracks color, decay, and contrast frame by frame.
- **Loupe:** Zoom in to inspect AI artefacts up close.
- **Play & fast forward:** Hit play, press the spacebar, or hold the arrow keys to watch the hallucination unfold.


## What the image data metrics measure

The playhead tracks shifts in color, structure, and recurring motifs. Most metrics compare each frame back to the first image to show cumulative drift.

| Measure | How it is calculated | How to read it |
| --- | --- | --- |
| Colorfulness | Combines the spread and average strength of red–green and yellow–blue differences. | Higher values indicate more vivid colour. |
| Chroma | Averages each pixel’s distance from neutral grey in CIELAB colour space. | Higher values indicate more saturated colour on average. |
| Red cast | Averages the green-to-red **a\*** channel in CIELAB. | Positive values lean red, and negative values lean green. |
| Color harmony | Fits the saturation-weighted hue distribution to a set of hue-wheel templates. | Higher values indicate a closer fit to one of the templates. |
| Color entropy | Calculates Shannon entropy over the RGB histogram. | Higher values mean colour values are distributed more evenly across the histogram. |
| Near-black share | Counts pixels with Rec. 709 luma below 0.08 on a 0–1 scale. | Lower values mean less of the frame is very dark. |
| RMS contrast | Takes the standard deviation of luma across the frame. | Higher values indicate a wider spread between light and dark. |
| Noise | Estimates fine-scale fluctuations using wavelet coefficients on the luma image. | Higher values indicate more fine-grained variation. |
| Similarity (SSIM) | Compares luminance, contrast, and structure with the first frame in local windows. | Lower values indicate less structural resemblance to the first frame. |
| Step similarity (SSIM) | Uses the same calculation against the previous frame. | Dips mark relatively large changes between rounds. |
| Drift (LPIPS) | Compares learned image features with those of the first frame. | Higher values indicate a larger perceptual difference from the first frame. |
| Visual quality (CLIP-IQA) | Uses the image’s similarity to the text prompts “Good photo.” and “Bad photo.” to produce a score. | A higher score means CLIP favours “Good photo.” A visibly noisier frame can still score higher. |

## To do

- Write custom frame notes and bring back the Notes view.
- Add series for more cities.

## Credits

- Images generated with **Nano Banana Pro**, **GPT Image**, and **Krea**.

- Site libraries: [React](https://react.dev/), [Three.js](https://threejs.org/), [Tailwind CSS](https://tailwindcss.com/), [Vite](https://vite.dev/), [Vaul](https://vaul.emilkowal.ski/), [Tweakpane](https://tweakpane.github.io/docs/), [Stats.js](https://github.com/mrdoob/stats.js), [Valibot](https://valibot.dev/), [clsx](https://github.com/lukeed/clsx), and [Sharp](https://sharp.pixelplumbing.com/).
- Type and icons: [IBM Plex Mono](https://github.com/IBM/plex) (via spec-01’s Spec Mono), [Google Sans Flex](https://github.com/googlefonts/googlesans-flex), and [Material Symbols](https://fonts.google.com/icons).
- Interface and motion: Shu Ding’s [spec-01](https://github.com/shuding/spec-01), [Vercel UI SDK](https://github.com/vercel-labs/ui), Ibelick’s [Prompt Kit](https://github.com/ibelick/prompt-kit) and [Motion Primitives](https://github.com/ibelick/motion-primitives), [Magic UI](https://magicui.design/), [GSAP and SplitText](https://gsap.com/), and [Theatre.js](https://www.theatrejs.com/).
- VCR effect: adapted from Mobius1’s [Old TV and VCR Effects in JS and CSS](https://codepen.io/Mobius1/pen/ZNgwbr).
- Image analysis: [RAM++](https://github.com/xinyu1205/recognize-anything), [Grounding DINO](https://github.com/IDEA-Research/GroundingDINO), [PyTorch and Torchvision](https://pytorch.org/), [Transformers and Hugging Face Hub](https://huggingface.co/docs), [timm](https://github.com/huggingface/pytorch-image-models), [FairScale](https://github.com/facebookresearch/fairscale), [LPIPS](https://github.com/richzhang/PerceptualSimilarity), [PIQ](https://github.com/photosynthesis-team/piq), [scikit-image](https://scikit-image.org/), [PyWavelets](https://pywavelets.readthedocs.io/), [NumPy](https://numpy.org/), [SciPy](https://scipy.org/), and [Pillow](https://python-pillow.org/).
- Development and testing: [TypeScript](https://www.typescriptlang.org/), [tsx](https://tsx.is/), [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/), [Testing Library](https://testing-library.com/), [axe-core](https://github.com/dequelabs/axe-core), [jsdom](https://github.com/jsdom/jsdom), and [pytest](https://docs.pytest.org/).

## Appendix (Theory and reading)

- [Tang et al., *Banana100: Breaking NR-IQA Metrics by 100 Iterative Image Replications with Nano Banana Pro*](https://arxiv.org/abs/2604.03400)
- [Ackbar Abbas, *Hong Kong: Culture and the Politics of Disappearance*](https://www.upress.umn.edu/9780816629251/hong-kong/)
- [Hito Steyerl, “Mean Images”](https://newleftreview.org/issues/ii140/articles/hito-steyerl-mean-images)
- [Hito Steyerl, “In Defense of the Poor Image”](https://www.e-flux.com/journal/10/61362/in-defense-of-the-poor-image/)
- [Perez et al., “When LLMs Play the Telephone Game”](https://proceedings.iclr.cc/paper_files/paper/2025/hash/dbdea7859f1d2fc10f2c9e79b8f5ae54-Abstract-Conference.html)
- [Jean Baudrillard, *Simulacra and Simulation](https://press.umich.edu/Books/S/Simulacra-and-Simulation)*
- [Jacques Derrida, *Specters of Marx: The State of the Debt, the Work of Mourning and the New International](https://www.routledge.com/Specters-of-Marx-The-State-of-the-Debt-the-Work-of-Mourning-and-the-New-International/Derrida/p/book/9781041083689)*
- [Mark Fisher, *Ghosts of My Life: Writings on Depression, Hauntology and Lost Futures](https://www.collectiveinkbooks.com/zer0-books/our-books/ghosts-my-life)*
- [Simon Willison, “Slop is the new name for unwanted AI-generated content”](https://simonwillison.net/2024/May/8/slop/)
- [Wang et al., “Exploring CLIP for Assessing the Look and Feel of Images”](https://arxiv.org/abs/2207.12396)
- [Zhang et al., “The Unreasonable Effectiveness of Deep Features as a Perceptual Metric”](https://arxiv.org/abs/1801.03924)
- [Wang et al., “Image Quality Assessment: From Error Visibility to Structural Similarity”](https://ece.uwaterloo.ca/~z70wang/publications/ssim.pdf)
- [Hasler and Süsstrunk, “Measuring Colorfulness in Natural Images”](https://doi.org/10.1117/12.477378)
- [Cohen-Or et al., “Color Harmonization”](https://igl.ethz.ch/projects/color-harmonization/harmonization.pdf)
