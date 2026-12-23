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
3. Turn on **Bbox** to see the locations of labelled details. The boxes follow the playhead while you play the sequence or hold either arrow key. On desktop, Bbox swaps the measurement and findings displays for tag analysis; turn it off to restore Data and Notes. On mobile, use **Tags** in the Data / Tags / Notes switch independently of Bbox. An open Tags view temporarily reveals boxes even if the Bbox key is off; changing sections or closing the sheet hides the temporary overlay. A manually enabled Bbox stays on throughout.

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

## Credits

Concept, prompts, and findings by **Leo Lau**. The original Hong Kong images were generated with Google’s Nano Banana Pro. The interface uses Shu Ding’s [spec-01](https://github.com/shuding/spec-01) and [Vercel UI SDK](https://github.com/vercel-labs/ui). The project’s measurement methods draw on published work on [SSIM](https://ece.uwaterloo.ca/~z70wang/publications/ssim.pdf), [LPIPS](https://arxiv.org/abs/1801.03924), [CLIP-IQA](https://arxiv.org/abs/2207.12396), [colorfulness](https://doi.org/10.1117/12.477378), and [colour harmony](https://igl.ethz.ch/projects/color-harmonization/harmonization.pdf).

## Appendix · Theory and reading

### Mean images

Hito Steyerl describes machine-generated images as statistical renderings. This gives the first frame a particular status. Before any repetition begins, the image already selects a set of details likely to read as Hong Kong. Watch which details in that first selection become the most durable ones. [Steyerl, “Mean Images”](https://newleftreview.org/issues/ii140/articles/hito-steyerl-mean-images)

### Serial reproduction

Telephone games make change visible by passing an output forward as the next input. Research on multi-turn language-model chains uses this structure to examine which patterns recur. The image series borrows the chain and adds a directional instruction, asking the model to intensify its depiction of a place each time. The two together invite a question about whether a recurring detail survives copying or keeps being reintroduced. [Perez et al., “When LLMs Play the Telephone Game”](https://proceedings.iclr.cc/paper_files/paper/2025/hash/dbdea7859f1d2fc10f2c9e79b8f5ae54-Abstract-Conference.html)

### The poor image

Steyerl's poor image gains circulation while losing resolution and detail through transmission. Here the corresponding loss happens through successive AI edits. Zooming into the last rounds makes it possible to see what those edits have done to small textures, edges, and lettering. [Steyerl, “In Defense of the Poor Image”](https://www.e-flux.com/journal/10/61362/in-defense-of-the-poor-image/)

### Simulacra

Baudrillard’s account of simulation raises a question about the reference point. The first frame is itself a generated image. Once its arrangement has dissolved, a later frame can still be recognizable through the signs it keeps reproducing. [Baudrillard, *Simulacra and Simulation*](https://press.umich.edu/Books/S/Simulacra-and-Simulation)

### Disappearance by substitution

Ackbar Abbas’s reading of Hong Kong gives this first series a more local question. As a changing city becomes harder to see through its familiar images, the images can circulate more readily. The neon and other signs accumulating in this series let us watch that process in miniature. [Abbas, *Hong Kong: Culture and the Politics of Disappearance*](https://www.upress.umn.edu/9780816629251/hong-kong/)

### Slop and excess

The instruction to try harder leaves the model free to decide what more Hong Kong-ness looks like. The repeated answer becomes denser and more ornate. Read as slop, the sequence gives that excess time to become visible and invites viewers to inspect how it was produced. [Willison, “Slop is the new name for unwanted AI-generated content”](https://simonwillison.net/2024/May/8/slop/)

### Three-model source extension (23 Dec 2026)

The registry contains Nano Banana (365 frames), GPT Image (177 frames), and Krea (365 frames).
All source masters are indexed by round and SHA-256 in the per-view `import.json` files. See
[the import and analysis coverage notes](analysis/README.md#2026-12-23-three-model-import) for restoring
large original assets from the Drive archives, running the pinned analysis, and applying reviewed
bounding boxes. Nine common-resolution pixel metrics are complete; the learned metrics and new taxonomy
review remain pending. The original 50-frame review is retained and is not presented as a complete
new-taxonomy analysis.

### VCR display calibration

In production or a local development build (open `/?intro=skip&devmode=true`, then press the developer key), expand **VCR display** in Tweakpane. The master Enabled switch restores the original display when disabled. Separate Regular, Switching source and Held arrow folders expose each profile; Rise duration, Recovery duration and Easing apply across profiles. The default rise is 260 ms; recovery is 720 ms. Source switches keep a transient raster of the outgoing screen while the next model loads, roll without a blank edge, and crossfade the real outgoing and incoming pixels over 600 ms while the static and 12 px defocus clear. Source crossfade and noise refresh are adjustable. The VCR noise, snow, vertical roll and wobble adapt Mobius1’s public MIT-licensed CodePen; see THIRD_PARTY_LICENSES.md. A sustained transport arrow selects the Held arrow profile until release; single taps remain regular. Reduced-motion preference suppresses roll/wobble and reduces snow. No image masters or analysis measurements are altered by this visual-only treatment.

### Display & transport

The viewer uses a fixed 3:4 screen for all channels; source images use centered proportional cover, with matching native-coordinate bbox and loupe transforms. Source dimensions and the analysis files are unchanged. The orange Play/Stop key behaves like Space and pauses at the current frame; on mobile it sits to the left of Bbox and About, with Loupe hidden.

Developer settings are URL-gated in production, saved to the current browser, and can be copied or exported to import locally. Repository writes and standalone authoring/demo pages remain local/preview-only.
