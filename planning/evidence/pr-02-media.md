# pr-02 media: live and perf evidence

Measured on a 4-core, 15 GB Linux VM with sharp 0.35.6 (libvips 8.18.8) and ffmpeg-static 5.3.0 (ffmpeg 7.0.2). MB is 10^6 bytes.

## `pnpm media:stills && pnpm media:verify`

```
hk.nano-banana-pro: 50 frames
  thumb  50 files    0.92 MB  budget 1.5 MB
  mid    50 files   27.92 MB  budget 28 MB
  full   50 files   43.77 MB  budget 45 MB
  zoom   50 files   71.05 MB  largest frame 1.85 MB of 3 MB
test.synthetic: frames from hk.nano-banana-pro
ok
```

`full` at the plan's q92 totals 50.36 MB. Totals at lower qualities: q86 38.36, q88 41.49, q89 43.77, q90 45.51, q91 47.56. q89 is the highest that fits.

## `pnpm media:synthetic && pnpm media:verify-clips`, per keyframe interval

49 clips at 1080 × 1446, 24 fps, crf 23, grain 4, forward copies:

| Keyframe interval | Total | Bitrate | Mean per interval | Largest interval |
| --- | --- | --- | --- | --- |
| every frame (`--gop 1`) | 471.53 MB | 25.5 Mbps | 0.13 MB | 0.53 MB |
| 6 frames | 304.52 MB | 16.5 Mbps | 0.51 MB | 0.76 MB |
| 12 frames (default) | 240.94 MB | 13.0 Mbps | 0.81 MB | 1.25 MB |
| one per clip | 177.00 MB | 9.6 Mbps | 3.61 MB | 5.71 MB |

Reversed copies at 12 frames: 239.11 MB, 12.9 Mbps. Each row printed `ok` from `verify-media --clips`. `--layout chunks` packs them into chunk files of at most 26,062,711 bytes, under Pages' 25 MiB, and `--layout stitched` into one file per direction; both verify `ok`.

At crf 18 the same clips were 27 Mbps (504 MB a direction), about three times the plan's inferred 8 Mbps for a Kling morph, so the delivery encode uses x264's default crf 23. On three sample pairs, crf 23 gave 9.7, 13.3 and 13.7 Mbps; crf 25 dropped the first to 7.7.

## `pnpm media:seams`

```
test.synthetic: 146 scores at 50 frames, lowest 0.9919 (R03 endVsStill), mean 0.9949
```

Rounded to two places, 94 scores read 1.00 and 52 read 0.99; the script fails below 0.99. Scores are SSIM on luma at a quarter of the clip's size, without the frame-code rows. The still is area-averaged from its own pixels rather than upscaled, because sharp's and ffmpeg's Lanczos upscales of the 896 × 1200 masters disagree by about 0.02 SSIM by themselves.

## Build time

Uncached on this VM: tiers 50 s, synthetic masters 144 s, delivery clips 166 s, contact sheet 41 s, about 6.7 minutes in all. With `node_modules/.cache/hk-media` warm, `pnpm build` takes about 5 s, prebuild included. The Pages project is not connected yet, so there is no Pages build time; CI's `media` job records the uncached time on its first run and restores the cache after.

## Browsers

Playwright 1.66.0's Chromium, Firefox and WebKit on this VM each report `canPlayType('video/mp4; codecs="avc1.640028"')` as `probably` and reach `readyState` 4 on a delivery clip.
