# Restoring Deepfry Hermeneutics source assets

The repository registry and derived analysis now cover **all 907 frames**. The portable source ZIP includes
the complete Nano Banana master sequence (365 JPEGs). The much larger original GPT Image and Krea PNG
sequences are retained in the supplied Google Drive folders rather than duplicated inside this source ZIP.
This avoids an additional ~3.8 GB archive while preserving the exact originals, not recompressed substitutes.

1. Extract this source archive.
2. Bulk-download these folders from Google Drive as ZIP(s):
   - [Nano Banana continuation, frames 51–365](https://drive.google.com/drive/folders/1Nip5v4c0V2_YzNEZ9hLIa5CiuWvxBvZJ?usp=sharing), already included in the archive.
   - [GPT Image, A-000–A-176](https://drive.google.com/drive/folders/1Fejc-gHdk4V2btTYbU2ZXn-NSMzQsRF9?usp=sharing) (177 originals).
   - [Krea, 1–365](https://drive.google.com/drive/folders/1TSf3XKWAZFHnjXsOHren3NpDEHofiuoe?usp=sharing) (365 originals).
3. Install Pillow in Python. Run the importer described in `analysis/README.md`. It validates the previously
   committed SHA-256 hashes and restores missing master files; it does not reset the pixel analysis, tag audit or notes.
   Omit `--nano` because all its masters are already included.
4. Install Node/pnpm dependencies and run `HKM_PRODUCTION=1 pnpm media:stills` followed by
   `pnpm build:production` for original-quality derivatives. This can take several minutes per model
   due to the four quality tiers. Use `pnpm preview:production` to see the production build.
5. See `analysis/README.md` for the pinned analysis pipeline and explicit remaining work.

The hosted review site is constrained to a 256 MiB deployment archive. Its new model frames use
a 640 px short side, WebP q75, and separate thumbnails; the original 50 frames retain their native-resolution zoom copies
(mid and full reuse zoom). This is only a viewing optimization and never changes
original-master analysis or source hashes. A higher-resolution review build can use a 896 px short
side, WebP q83. The production four-tier build still uses the original resolutions and quality.
Reproduce the lightweight review media via `HKM_PREVIEW_LITE=1 node --import tsx scripts/build-sequence-preview.ts <output-media-dir> <original-50-built-media-dir>`.

Playback now interleaves thumbnails and stage quality stills, keeps the nearby stage decode window
active during long-press/shuttle, and chooses the sharpest decoded frame even in rapid playback.
Onboarding warms the selected model's compressed image cache without pre-decoding hundreds of
images. The intro's final grid samples 24 frames on desktop and 12 on phones. A model switch loads
the new manifest and first stage-quality image before updating the existing editor in place.
The compact host resolution cap is unchanged; offline production assets can be generated at their
original quality. A separate asset store is needed to host all 907 frames at full original resolution.
