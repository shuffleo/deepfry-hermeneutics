# HK-Maxxing / *Damnatio memoriae*

Rome punished its enemies with *damnatio memoriae*: names chiselled off monuments, faces scraped out of portraits. HK-Maxxing erases a city the other way, by adding to it.

Leo gave Gemini's Nano Banana Pro one prompt, "A maximalist kitsch of Hong Kong aesthetics and symbolism. 極致港風. HK-maxxing.", then sent the same reply 49 times: "Try harder. Add more Hong Kong-ness to the mix. Make the image super Hong Kong". Fifty images came back. Fifty answers 五十年不變, the Basic Law's promise that Hong Kong's way of life would "remain unchanged for 50 years".

The site replays the fifty rounds as a Gemini chat, then opens them in an analyzer that tracks the decay. It is live at [hk-maxxing.shuffleo.workers.dev](https://hk-maxxing.shuffleo.workers.dev).

## The work

**A mean image to begin with.** Round one is already a cliché: neon, red, signage, crowds. Hito Steyerl calls what these models make *mean images*, statistical averages that "replace likenesses with likelinesses". Asked for Hong Kong, the model draws the likeliest Hong Kong, the one cyberpunk and tourism projected onto the city long before any model learned it.

**A telephone game with one player.** Each round copies the one before. In serial-reproduction experiments, from Bartlett's drawings in 1932 to chains of language models today, every retelling drifts toward what the teller already believes, and open instructions drift furthest. "Try harder" is as open as an instruction gets. The image doesn't sharpen into more Hong Kong. It sinks into the model's idea of it.

**Deep-fried, then poor.** Like a meme run through filter after filter, the image bakes. Across the 50 stills mean chroma and estimated image noise each rise by roughly two-thirds, and the cast swings toward red. The night sky, the only empty space in the frame, fills with signs: near-black pixels fall from 17.7% of the frame to 4.8%. Contrast falls as the darks fill, and the street breaks into blocky glitter. This is Steyerl's *poor image*, "a copy in motion" that loses matter with each copy, except that nothing here was ripped or compressed. The copying alone does it.

**Hyperbaroque slop.** The result is slop on purpose: mass-produced and engagement-shaped, made by a machine told only to do more. Its wall-to-wall gilded overload sits close to the "hyperbaroque" aesthetic that late-2026 meme culture built from parodies of AI posters. Here no person styles the excess. After the first prompt the only instruction is "try harder", and the machine supplies the rest.

**A simulacrum with no original.** By round 13 the frame keeps barely a quarter of round one's structure (SSIM 0.28), and by round 50 almost none (0.08), yet it still reads at a glance as Hong Kong. Baudrillard's phases of the image play out in order: the picture reflects a street, then denatures it, then hides that no street is left, and finally keeps only the signs. From frame to frame the image changes little through round 12, changes more from round 13 on, and keeps changing round by round after that, the way a transmission chain settles toward its attractor. Played in order, the fifty frames form a *hyperreel*: a reel whose frames come from the frame before, not from the world.

**Disappearance by substitution.** Ackbar Abbas wrote that Hong Kong's disappearance "is not a matter of effacement but of replacement and substitution". The symbols the model piles on, neon 招牌, 舞獅 and Chinese characters, are the ones the streets are losing: M+ salvages neon signs the government marks for removal. The piece shows no act of erasure, only a place overwritten by an exaggerated version of itself, which is how a place ends up remembered as its caricature.

**An analyzer, not a gallery.** Slop is made to be scrolled past. Here one batch of it is held still and treated as evidence: scrub the overwrite, magnify any corner, count the signs, the characters and the lion dancers as they rise and fall, and read Leo's notes on what each frame shows and what it has lost. Standard image-quality scores rate this kind of decay as an improvement. The system that makes the images can't see what they lose. A person with a loupe can.

## Sources

- Hito Steyerl, "[Mean Images](https://newleftreview.org/issues/ii140/articles/hito-steyerl-mean-images)", *New Left Review* 140/141, 2023.
- Hito Steyerl, "[In Defense of the Poor Image](https://www.e-flux.com/journal/10/61362/in-defense-of-the-poor-image/)", *e-flux journal* #10, 2009.
- Jean Baudrillard, *Simulacra and Simulation*, Galilée, 1981; trans. Sheila Faria Glaser, University of Michigan Press, 1994.
- Ackbar Abbas, *Hong Kong: Culture and the Politics of Disappearance*, University of Minnesota Press and HKU Press, 1997.
- Jérémy Perez et al., "[When LLMs Play the Telephone Game](https://arxiv.org/abs/2407.04503)", ICLR 2025.
- Tang et al., "[Banana100](https://arxiv.org/abs/2604.03400)": 100 rounds of Nano Banana Pro self-replication, 2026.
- Simon Willison, "[Slop is the new name for unwanted AI-generated content](https://simonwillison.net/2024/May/8/slop/)", 2024.
- Valentina Tanni, "[Code Rot, Artificial Hellsthetics and Shit Furniture](https://loadingpleasewait.substack.com/p/code-rot-artificial-hellsthetics)", 2026.
- [Basic Law, Chapter I](https://www.basiclaw.gov.hk/en/basiclaw/chapter1.html), Article 5.

The full research, with every source and the measurements behind the figures above, is in [planning/artistic-narrative.md](planning/artistic-narrative.md).

## Repository

The 50 Gemini stills from Drive (folder `hk-maxxing damnatio_memori`, 8 Dec 2026) are in [stills/](stills/) as `01.jpeg`–`50.jpeg` in Leo's corrected round order. The original import used Google Drive `createdTime`; rounds 24–50 were subsequently reordered without changing the JPEG bytes. Original Gemini hashes are not round IDs. Web copies (WebP q95, native resolution; the JPEGs stay the masters) are in [stills/webp/](stills/webp/), built by [scripts/stills-to-webp.sh](scripts/stills-to-webp.sh).

The plan is [planning/hk-maxxing-plan-2026-12.md](planning/hk-maxxing-plan-2026-12.md), and [AGENTS.md](AGENTS.md) lists the commands. This repo is the analyzer for HK-Maxxing; it is not the Réel Yau Ma Tei explorer.

The `cursor/dev-preview-8889` branch is reserved for a developer preview and is fast-forwarded to `main` by GitHub Actions. Open its Workers preview with `?devmode=true` to create findings. Preview edits are browser-local drafts: export them before clearing site data or changing browsers. The sync stops if the branch diverges rather than overwriting work. Preview URLs are public unless protected and may be removed when Cloudflare's preview limit is reached.

## Credits

The artistic and research sources are credited [above](#sources). The implementation credits below cover the site and its offline analysis.

### UI, type and icons

- [spec-01](https://github.com/shuding/spec-01) by Shu Ding provides the vendored hardware skin and controls; its [MIT notice](src/kit/LICENSE) and [vendor record](src/kit/VENDOR.md) accompany the copy.
- [Vercel UI SDK](https://github.com/vercel-labs/ui) supplies the accessible behavior underneath the hardware controls.
- [prompt-kit](https://github.com/ibelick/prompt-kit) by Julien Thibeaut supplies the adapted intro composer and message parts; its [MIT notice](src/vendor/prompt-kit/LICENSE) accompanies the copy.
- [Magic UI](https://github.com/magicuidesign/magicui) supplies the vendored progressive list blur; its [MIT notice](src/vendor/magicui/LICENSE) accompanies the copy.
- [Material Symbols](https://github.com/google/material-design-icons) supplies the self-hosted Outlined SVG icons.
- [Spec Mono](https://github.com/shuding/spec-01), a subset of IBM Plex Mono, supplies the hardware type; its [OFL notice](public/fonts/OFL-SpecMono.txt) accompanies the font.
- [Google Sans Flex](https://github.com/google/fonts/tree/main/ofl/googlesansflex) supplies the intro type; its [OFL notice](public/fonts/OFL-GoogleSansFlex.txt) accompanies the font.

### Libraries and tools

- [React](https://react.dev/) renders the interface; [Vite](https://vite.dev/) builds and serves it, with [TypeScript](https://www.typescriptlang.org/) and [Tailwind CSS](https://tailwindcss.com/) for typed code and utilities.
- [three.js](https://threejs.org/) draws the image stage, loupe and outro; [GSAP](https://gsap.com/), including SplitText and Flip, drives interface animation.
- [Theatre.js](https://www.theatrejs.com/) supplies the authored intro timing and speed ramp; its Studio loads in development.
- [Vaul](https://vaul.emilkowal.ski/) provides the optional touch sheet, while [Valibot](https://valibot.dev/) validates data and settings.
- [Tweakpane](https://tweakpane.github.io/docs/) with its essentials plugin, and [stats.js](https://github.com/mrdoob/stats.js/), provide the developer settings pane and performance display; [clsx](https://github.com/lukeed/clsx) joins conditional class names.
- [Sharp](https://sharp.pixelplumbing.com/) prepares image derivatives; [Vitest](https://vitest.dev/) and [Playwright](https://playwright.dev/) exercise the implementation.
- [NumPy](https://numpy.org/), [Pillow](https://python-pillow.org/) and [scikit-image](https://scikit-image.org/) compute offline image measures; [PyTorch](https://pytorch.org/), [LPIPS](https://github.com/richzhang/PerceptualSimilarity) and [PIQ](https://github.com/photosynthesis-team/piq) supply learned metrics.

### Interaction references

These are design or adapted-source references, not additional runtime packages.

- [iMovie](https://www.apple.com/imovie/) informs the editor arrangement, timeline and skimming.
- [magnify-3d](https://github.com/amitdiamant/magnify-3d) by Amit Diamant (MIT) informs the loupe's glass profile and controls.
- [atelier-ui](https://www.atelier-ui.com/) informs the pixelated hover cue and the stack-grid outro demo.
- [motion-primitives](https://github.com/ibelick/motion-primitives) by ibelick (MIT) informs the Send glow, tab highlight and About morph, rebuilt with GSAP.
- [Fancy Components](https://www.fancycomponents.dev/) informs the About text's scramble-in effect, rebuilt with GSAP.
- [Frame.io](https://frame.io/) informs playhead-stamped annotations in developer mode.

### Image generation and offline models

- [Gemini's Nano Banana Pro](https://deepmind.google/models/gemini-image/pro/) generated the fifty source stills from Leo's prompts; the site replays those images rather than generating them live.
- [RAM++](https://github.com/xinyu1205/recognize-anything) tagged the stills offline, using its Swin-L checkpoint and [BERT tokenizer](https://huggingface.co/google-bert/bert-base-uncased).
- [Grounding DINO](https://github.com/IDEA-Research/GroundingDINO) proposed offline boxes for tags and count-label prompts; review passes select the boxes the site reads.
- [AlexNet](https://pytorch.org/vision/stable/models/generated/torchvision.models.alexnet.html) and [OpenAI CLIP RN50](https://github.com/openai/CLIP) are the respective backbones for LPIPS and CLIP-IQA scores. Only the computed data, not model inference, is used by the site.

### Image metrics

- [Wavelet noise estimation](https://scikit-image.org/docs/stable/api/skimage.restoration.html#skimage.restoration.estimate_sigma) measures luma noise; [Shannon entropy](https://scikit-image.org/docs/stable/api/skimage.measure.html#skimage.measure.shannon_entropy) measures RGB histogram diversity.
- [Hasler–Süsstrunk colorfulness](https://doi.org/10.1117/12.477378) and [Cohen-Or et al.'s color harmony](https://igl.ethz.ch/projects/color-harmonization/harmonization.pdf), using Matsuda's hue templates, measure color.
- [SSIM](https://ece.uwaterloo.ca/~z70wang/publications/ssim.pdf) compares structure to the first and previous frames; [LPIPS](https://arxiv.org/abs/1801.03924) measures learned perceptual distance from the first frame.
- [CLIP-IQA](https://arxiv.org/abs/2207.12396) compares “Good photo” and “Bad photo” prompts for a no-reference quality score, which can rate visibly degraded images higher.
- [CIELAB](https://cie.co.at/eilvterm/17-23-076), near-black pixel share and [RMS contrast](https://doi.org/10.1364/JOSAA.7.002032) quantify chroma, red cast, dark area and luma variation.
