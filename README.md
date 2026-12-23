# Deepfry Hermeneutics

What does an image model reach for when asked to make a place look more like itself? When each image becomes the source for the next, which details survive, and which get amplified? Can a place become more recognizable as an image while losing some of what makes it distinct? And what does it mean when an image-quality score goes up as the image visibly breaks down?

Deepfry Hermeneutics is an interactive artwork and a series of image experiments by Leo Lau. Each series begins with a generated image of a place. The model is then asked, repeatedly, to make the image feel more like that place. The previous image becomes the starting point for the next round. Play the sequence in order and you can see the model return to certain motifs, drop others, and transform details that initially looked incidental.

Hong Kong is the first series, expanded from the initial 50 rounds into three model sequences. Future series can explore other places and use different numbers of rounds.

## First series · Hong Kong

The Hong Kong series began with the following prompt to Google’s Nano Banana Pro.

> A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing.

For each subsequent image, the instruction was the same.

> Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong

The neon signs, crowds, and compressed street already make the first image legible as Hong Kong. As the sequence goes on, more signs fill in the dark sky. The colours lean redder, fine detail gives way to grain, and a handful of familiar motifs still carry the identity of the place. Hong Kong’s own visual history gives those motifs particular weight. Signs that are disappearing from the streets can become more abundant in an image made to stand for the city.

## Experience the work

[Open the Hong Kong series](https://deepfry-hermeneutics.shuffleo.workers.dev/)

1. Watch the chat replay to see the initial prompt and the repeated instruction. The images were generated beforehand.
2. Open **Show Analysis** or choose **Skip intro** to go straight to the analyzer. Use the page wheel to move one frame at a time. On a keyboard, **Space** plays or pauses, and holding **←** or **→** moves quickly through the sequence.
3. Turn on **Bbox** to locate labelled details. On desktop, Data and current-frame tags are visible together by default; Bbox opens the dedicated tag view and overlays boxes on the image. On compact layouts, the analysis opens on **Tags**, with **Data** one stop away. Tags temporarily reveals boxes; switching to Data or closing the sheet releases that override without changing the Bbox key.

The instrument is **Deepfry Hermeneutics**. On a browser without WebGL, it uses the current still and a DOM magnifier instead of a static first-frame thumbnail.

The model selector uses **Nano Banana**, **GPT Image**, and **Krea**. The original Hong Kong series appears under Nano Banana. A model becomes selectable for a city when its image series is available.

### Tag analysis

On desktop, the upper display uses the same tabs as the original instrument, with a separate three-column bilingual count display beneath it. Mobile and narrow sheet layouts show only the full-height current-frame tag list; the chart, category controls, scope tabs and chart-line filters are desktop-only. The regular Data display shows no model badge (the image model selector identifies the model) and only Color, Decay, Contrast and Logs; the legacy Counts tab is available only through the developer panel settings.

- **Current frame** shows a shared-scale cumulative detection chart across the sequence. Each line uses its bounding-box label colour. At the playhead, the five highest accumulated counts are fully opaque and the rest fall progressively to 30% opacity. Hover or tap a line to identify its bilingual tag name. Tap a tag figure to exclude or restore its line without changing the counts. The y-axis automatically rescales to the highest remaining cumulative total across the full timeline, staying steady during playback; Reset restores all lines and the original scale. The figures below count the objects in the current frame, not the cumulative total.
- **All frames** counts reviewed boxes across the selected model's frames, with monochrome segmented category meters. Select a category to drill into its tags; select it again to clear the filter.
- **All models** combines counts for the selected city, with a meter for each available model on the same scale. Only reviewed runs using the same taxonomy are combined. Missing or incompatible models are omitted, never treated as zero counts. Raw totals are most directly comparable when models have the same number of frames.

Hovering a line, tag figure or BBOX links the same tag across the three surfaces. A stage hover retains the exact box emphasis; a chart or figure hover emphasizes all matching boxes. Pinned chart selections yield to temporary hover. These are independent of chart visibility filters. Dev mode → Boxes has shared linked-focus opacity, chip opacity, transition duration, extra stroke and excluded-tag opacity controls.

The 132-tag taxonomy in `content/keyword-taxonomy.json` governs new runs. The original Hong Kong analysis retains its earlier reviewed labels; untested categories are not reported as zero. Public BBOX, tag figures, category totals and chart lines use the same curated count labels and confidence rules. The historic RAM++ boxes (including 路人/person) are preserved for developer diagnostics via Boxes shown → tags/all, but do not enter the research counts. Generic person is not a target in the new taxonomy; untested targets are not fabricated, and reviewed zero-count tags remain readable without a chart line. Counts represent detections across the generated images, not unique real-world objects.

## What the measurements describe

The analyzer follows changes in colour, structure, and recurring details. Measurements that use the first image as a baseline show cumulative drift. Comparing with the previous image makes individual breaks easier to spot.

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
| Motif counts | Tallies annotated detections by label and frame. | Follow recurring details such as neon signs or lion dancers. Counts describe the annotations on the generated images. |

## Reading the Hong Kong run

- **The sky fills in.** The near-black share goes from **17.7%** in the first image to **4.8%** in the last. Across the sequence, signs and texture take up space that was initially dark.
- **The composition drifts while the city remains recognizable.** SSIM against the first image reaches **0.28** at round 13 and **0.08** in the final image. Neon and signage still give a viewer visual cues to read the scene as Hong Kong.
- **The quality score rises even as grain builds.** The analyzer’s CLIP-IQA score rises from **88%** in the first image to **93%** at round 37, where estimated luma noise is also higher. Other work on iterative editing has found that no-reference quality scores can miss visible degradation. [Tang et al., *Banana100*](https://arxiv.org/abs/2604.03400)

## Series

| Place | Work |
| --- | --- |
| Hong Kong | The first series follows a generated night street as the model is asked to intensify its Hong Kong-ness. [Explore the series](https://deepfry-hermeneutics.shuffleo.workers.dev/) |

## To do

- Write custom frame notes and bring back the Notes view.
- Add series for more cities.

## Credits

Concept, prompts, and findings by **Leo Lau**. Images generated with **Nano Banana Pro**, **GPT Image**, and **Krea**.

- Interface and motion: Shu Ding’s [spec-01](https://github.com/shuding/spec-01), [Vercel UI SDK](https://github.com/vercel-labs/ui), Ibelick’s [Prompt Kit](https://github.com/ibelick/prompt-kit) and [Motion Primitives](https://github.com/ibelick/motion-primitives), [Magic UI](https://magicui.design/), [GSAP and SplitText](https://gsap.com/), and [Theatre.js](https://www.theatrejs.com/).
- VCR effect: adapted from Mobius1’s [Old TV and VCR Effects in JS and CSS](https://codepen.io/Mobius1/pen/ZNgwbr). See the [third-party license notice](THIRD_PARTY_LICENSES.md).
- Site libraries: [React](https://react.dev/), [Three.js](https://threejs.org/), [Tailwind CSS](https://tailwindcss.com/), [Vite](https://vite.dev/), [Vaul](https://vaul.emilkowal.ski/), [Tweakpane](https://tweakpane.github.io/docs/), [Stats.js](https://github.com/mrdoob/stats.js), [Valibot](https://valibot.dev/), [clsx](https://github.com/lukeed/clsx), and [Sharp](https://sharp.pixelplumbing.com/).
- Type and icons: [IBM Plex Mono](https://github.com/IBM/plex) (via spec-01’s Spec Mono), [Google Sans Flex](https://github.com/googlefonts/googlesans-flex), and [Material Symbols](https://fonts.google.com/icons).
- Image analysis: [RAM++](https://github.com/xinyu1205/recognize-anything), [Grounding DINO](https://github.com/IDEA-Research/GroundingDINO), [PyTorch and Torchvision](https://pytorch.org/), [Transformers and Hugging Face Hub](https://huggingface.co/docs), [timm](https://github.com/huggingface/pytorch-image-models), [FairScale](https://github.com/facebookresearch/fairscale), [LPIPS](https://github.com/richzhang/PerceptualSimilarity), [PIQ](https://github.com/photosynthesis-team/piq), [scikit-image](https://scikit-image.org/), [PyWavelets](https://pywavelets.readthedocs.io/), [NumPy](https://numpy.org/), [SciPy](https://scipy.org/), and [Pillow](https://python-pillow.org/).
- Development and testing: [TypeScript](https://www.typescriptlang.org/), [tsx](https://tsx.is/), [Vitest](https://vitest.dev/), [Playwright](https://playwright.dev/), [Testing Library](https://testing-library.com/), [axe-core](https://github.com/dequelabs/axe-core), [jsdom](https://github.com/jsdom/jsdom), and [pytest](https://docs.pytest.org/).

## Appendix · Theory and reading

- [Tang et al., *Banana100: Breaking NR-IQA Metrics by 100 Iterative Image Replications with Nano Banana Pro*](https://arxiv.org/abs/2604.03400)
- [Ackbar Abbas, *Hong Kong: Culture and the Politics of Disappearance*](https://www.upress.umn.edu/9780816629251/hong-kong/)
- [Hito Steyerl, “Mean Images”](https://newleftreview.org/issues/ii140/articles/hito-steyerl-mean-images)
- [Hito Steyerl, “In Defense of the Poor Image”](https://www.e-flux.com/journal/10/61362/in-defense-of-the-poor-image/)
- [Perez et al., “When LLMs Play the Telephone Game”](https://proceedings.iclr.cc/paper_files/paper/2025/hash/dbdea7859f1d2fc10f2c9e79b8f5ae54-Abstract-Conference.html)
- [Jean Baudrillard, *Simulacra and Simulation*](https://press.umich.edu/Books/S/Simulacra-and-Simulation)
- [Simon Willison, “Slop is the new name for unwanted AI-generated content”](https://simonwillison.net/2024/May/8/slop/)
- [Wang et al., “Exploring CLIP for Assessing the Look and Feel of Images”](https://arxiv.org/abs/2207.12396)
- [Zhang et al., “The Unreasonable Effectiveness of Deep Features as a Perceptual Metric”](https://arxiv.org/abs/1801.03924)
- [Wang et al., “Image Quality Assessment: From Error Visibility to Structural Similarity”](https://ece.uwaterloo.ca/~z70wang/publications/ssim.pdf)
- [Hasler and Süsstrunk, “Measuring Colorfulness in Natural Images”](https://doi.org/10.1117/12.477378)
- [Cohen-Or et al., “Color Harmonization”](https://igl.ethz.ch/projects/color-harmonization/harmonization.pdf)
