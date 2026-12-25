# Deepfry Hermeneutics: missing-tag run handoff

Generate proposals for 907 original images: Nano Banana (365), GPT Image (177) and Krea (365). Run RAM++ and every target in the pinned taxonomy on every frame. Metrics are already complete. The existing Nano Banana R01–50 review stays published until replaced by a complete reviewed run. **Workers do not write into `content/`.**

First validate the detector profile in [the accuracy-first workflow](QUALITY.md). This handoff is for detector
workers only. Local Muse classification, blind full-frame and crop review, and adjudication happen after staging.
Do not enable tile targets in a dispatched run unless their validation is complete; the runner and config are pinned.

## What the controller sends each worker

- The exact implementation commit (`git rev-parse HEAD`) and how to obtain it (branch or Git bundle). Check out that commit on all machines. Do not edit the detector, dependencies, inputs or manifest after benchmarking.
- The original `stills/` tree or access to the original archives. Preserve filenames, numbering and bytes. Use `analysis/import_drive_archives.py --help` for ZIPs or `analysis/colab_restore.py` for expanded folders. `content/<view>/import.json` identifies the originals; Nano Banana R01–50 are verified against the legacy review's image hashes. WebP tiers cannot be substituted.
- The handoff directory for benchmark JSON, logs and snapshots; the original-frame backups should remain independent of it. Keep working state local, then copy **finished** snapshot directories to a second disk or transfer folder. Do not let multiple workers write into one live state directory.

For an unpushed implementation branch based on `origin/main`, the controller can run
`git bundle create /path/to/worker.bundle origin/main..analysis/distributed-tags`. On a worker with that base in its
Git history, run `git fetch /path/to/worker.bundle refs/heads/analysis/distributed-tags` and `git switch --detach FETCH_HEAD`.
The bundle carries scripts and docs, not `stills/` or runtime state.

All commands below are run from the repo root unless noted. Install `uv` using its [official instructions](https://docs.astral.sh/uv/getting-started/installation/). Allow at least 4 GB for model weights alone; check space for originals, archives, the venv/CUDA wheels, cache and multiple snapshots separately. Start with **30 GB free in addition to the originals and archives**; check actual usage with `df -h` as the work progresses. Downloads are needed on first setup; once model files are cached and verified, inference also works with `HF_HUB_OFFLINE=1`.

If only Nano Banana R01–50 are absent and the checkout has full Git history, run `python3 analysis/colab_restore.py --root "$PWD" --restore-pilot-only`. It restores byte-identical originals from the historical tree after checking the legacy review hashes and refuses to overwrite different bytes. For a shallow checkout, obtain the full history or copy the original files from the controller. Stop before dispatch if `verify-inputs` reports a mismatch.

## Windows agent: RTX 5080 preflight

In **Windows PowerShell**:

```powershell
nvidia-smi
wsl --status
wsl --list --verbose
```

Confirm an NVIDIA Windows host driver with WSL CUDA support and an Ubuntu distro showing version `2`. If Ubuntu is not installed, the machine owner can run `wsl --install -d Ubuntu`, finish setup/restart as prompted, and verify again. Use `wsl -d Ubuntu` to enter Ubuntu. Do not install a Linux NVIDIA display driver in WSL. Keep the repo, venv, cache, live run state and preferably original masters under the Linux home directory, not `/mnt/c`. A Windows-mounted drive is fine for copying finished snapshots.

In **Ubuntu WSL2**, after checking out the agreed commit and restoring originals:

```bash
set -o pipefail
export TAG_HOME="$HOME/deepfry-tags"
export HF_HOME="$TAG_HOME/hf-cache"
mkdir -p "$TAG_HOME/handoff"
df -h "$TAG_HOME"
bash analysis/ground/setup-worker.sh cuda "$TAG_HOME/venv-cuda" 2>&1 | tee "$TAG_HOME/handoff/gpu-setup.log"
```

The script pins Python 3.12.13 and the PyTorch 2.7.1/torchvision 0.22.1 `cu128` pair, keeps the other ground requirements and locked weights, verifies native `sm_120`, and runs a CUDA tensor operation and torchvision NMS. The older Colab CUDA 12.1 environment is not for this GPU. Do not upgrade individual libraries, change thresholds, or change numeric precision to get past a failure. If setup fails, save the setup log, stop the GPU dispatch and report the exact failure to the controller. A partial setup directory is not a validated venv; use a new path for an authorized retry.

Run the real-model benchmark in **Ubuntu WSL2**:

```bash
PY="$TAG_HOME/venv-cuda/bin/python"
"$PY" analysis/ground/batch.py verify-inputs
"$PY" analysis/ground/batch.py benchmark --python "$PY" --device cuda --threads 4 --frames 3 \
  --out "$TAG_HOME/handoff/gpu.json" 2>&1 | tee "$TAG_HOME/handoff/gpu-benchmark.log"
```

This downloads/verifies the locked weights and runs both models on uncached originals for all three views. The log shows per-frame detector time and peak CUDA allocated memory. Return `gpu.json`, `gpu-setup.log`, `gpu-benchmark.log`, and the PowerShell driver/WSL outputs. Do not launch the long job until the controller sends the manifest.

For diagnosis, add `--view hk.nano-banana-pro --frames 1` and use a separate output filename. A one-view smoke report cannot be used to allocate the three-view production run.

## Mac A and Mac B

In **Bash** on each Mac, use `mac-a` on the first Mac and `mac-b` on the other:

```bash
set -o pipefail
WORKER=mac-a
export TAG_HOME="$HOME/deepfry-tags"
export HF_HOME="$TAG_HOME/hf-cache"
mkdir -p "$TAG_HOME/handoff"
bash analysis/ground/setup-worker.sh cpu "$TAG_HOME/venv-cpu"
PY="$TAG_HOME/venv-cpu/bin/python"
"$PY" analysis/ground/batch.py verify-inputs
"$PY" analysis/ground/batch.py benchmark --python "$PY" --device cpu --threads 4 --frames 3 \
  --out "$TAG_HOME/handoff/$WORKER.json" 2>&1 | tee "$TAG_HOME/handoff/$WORKER-benchmark.log"
```

Send the JSON and log to the controller. The two Macs can split a view only if their recorded runtime profiles match, including architecture, libraries and thread count. If they differ, align the environments or use only one Mac profile for this run. Neither Mac needs the metrics venv or GPU packages.

## Controller: assign work

Put all available benchmark JSON files in `$TAG_HOME/handoff`. On the controller, `PY` can be a plain Python 3.12 executable; it needs no ML packages to plan, inspect, restore or assemble. Omit a worker flag if that machine is unavailable.

```bash
export TAG_HOME="$HOME/deepfry-tags"
PY=python3.12
M="$TAG_HOME/handoff/run.json"
"$PY" analysis/ground/batch.py verify-inputs
"$PY" analysis/ground/batch.py plan --out "$M" --batch-size 20 \
  --mac-a "$TAG_HOME/handoff/mac-a.json" --mac-b "$TAG_HOME/handoff/mac-b.json" \
  --gpu "$TAG_HOME/handoff/gpu.json"
```

The planner compares all whole-view device assignments, including CPU-only and GPU-only, keeps each view on one profile, and splits CPU rounds as evenly as possible. A worker can get no assignments. Timing includes cold-to-warm work on each sampled view and is conservative about per-batch model loads; compare it with steady per-frame times in the log. Completing 907 proposals in a day needs about 38 frames/hour before setup and review. If the measured estimate exceeds a day, use the same resumable procedure; do not lower coverage. Send the unchanged manifest to each assigned worker.

## Run and monitor (Ubuntu WSL2 or either Mac)

Set `WORKER` and `PY` to `gpu` and the CUDA Python, or to `mac-a`/`mac-b` and the CPU Python. Use a persistent terminal session (e.g. `tmux` in WSL). Keep machines powered and awake; log out or close sessions only after verifying a restart if needed.

```bash
set -o pipefail
M="$TAG_HOME/handoff/run.json"
RUN=$("$PY" -c 'import json,sys; print(json.load(open(sys.argv[1]))["id"])' "$M")
STATE="$TAG_HOME/workers/$RUN/$WORKER"
BACKUP="$TAG_HOME/backups/$RUN/$WORKER" # or a mounted second disk on this machine
mkdir -p "$STATE"
"$PY" analysis/ground/batch.py run --manifest "$M" --worker "$WORKER" --python "$PY" \
  --state "$STATE" --backup "$BACKUP" --backup-seconds 1800 2>&1 | tee -a "$STATE/run.log"
```

- Add `--job 'hk.krea:1-20'` (using actual IDs from the manifest, repeatable) to run just selected jobs. Add `--batch-size 10` to subdivide them without changing checkpoint keys. Run the same command after an interruption; already completed batches are skipped. A frame's DINO checkpoint becomes reusable only after all prompts finish.
- The log shows weight/model load, cached versus saved checkpoints, view/round and DINO prompts processed. `status.json` provides near-live completed/total frames, RAM++ and DINO counts, new/cached counts, elapsed time and ETA when enough new frames finish. For a live or restored state, `batch.py status --manifest "$M" --state "$STATE" [--worker "$WORKER"]` recomputes verified counts. A completed frame has both stages.
- Snapshots are written every 30 minutes by default and at batch end. Take one on demand from another terminal with `batch.py snapshot --manifest "$M" --state "$STATE" --out "$BACKUP"` (prefix each `batch.py` command with `"$PY" analysis/ground/`). Copy directories **after** the `Snapshot:` line appears; ignore hidden staging dirs. Keep at least one previous independent copy. Back up `run.log` and `status.json` separately as needed. Do not sync raw live state, especially `.tmp` files.
- The Windows agent returns the latest status, log and paths to verified snapshots, plus any failed job ID. Use the same handoff for both Macs. Do not send venvs or model caches.

### Windows launcher and hourly progress

From the pinned checkout, run `run-windows.ps1` in a PowerShell terminal to keep the live log visible. The paths in its arguments are **inside WSL**. If the launcher lives in a newer checkout, invoke it by absolute Windows path but pass the pinned checkout as `-Workspace`: the manifest checks both the exact Git commit and the detector file hashes, including at assembly.

```powershell
.\analysis\ground\run-windows.ps1 -Workspace /home/me/deepfry-hermeneutics `
  -RunDirectory /home/me/deepfry-tags/my-run -Python /home/me/deepfry-tags/venv-cuda/bin/python `
  -HfHome /home/me/deepfry-tags/hf-cache
```

The run directory must already contain the pinned `run.json`. The launcher uses cached weights, temporarily prevents idle sleep, and stages proposals only after inference succeeds. Leave Windows signed in and on AC; locking the screen is fine. If interrupted, relaunch with the same arguments after the first worker exits. The runner reuses verified per-frame checkpoints, with backups every 30 minutes and at batch boundaries. If `proposals` already exists after successful assembly, inspect it instead of relaunching.

For a detached launcher, run `watch-windows.ps1 -WorkerId <launcher PID> -RunDirectory '\\wsl.localhost\Ubuntu\home\me\deepfry-tags\my-run'` in a separate PowerShell process. It reads the live `state/status.json` immediately, logs completed frames per view hourly, and reports when the launcher exits. Redirect its output to `hourly.log` outside Git if you want a durable record. To watch a redirected inference log from a terminal, use `Get-Content -LiteralPath <run log path> -Tail 15 -Wait`; Ctrl+C stops the viewer only. The watcher doesn't alter checkpoints or restart the worker.

If the code checkout advanced after inference started, the original launcher may report a manifest mismatch **at assembly**, even with all frames checkpointed. From a separate checkout with both the pinned commit and the exact manifest file bytes, run `assemble-windows.ps1` with the same `-Workspace`, `-RunDirectory`, and `-Python` arguments as the launcher (point `-Workspace` at the pinned checkout). Add `-WorkerId` to wait for the detector supervisor first. Validate that checkout with `batch.py status` before relying on it; Windows and WSL checkouts of the same commit can differ in line endings. There is no need to rerun inference.

After assembly, use the Windows helper to prepare balanced queues across all three views (600 Nano Banana, 300 GPT Image, 600 Krea). `-FramePacks` also writes the source-only review packs. It does not load Muse or change proposals.

```powershell
$Run = '\\wsl.localhost\Ubuntu\home\me\deepfry-tags\my-run'
.\analysis\ground\prepare-windows-review.ps1 -Proposals "$Run\proposals" -Output "$Run\review-work" -FramePacks
```

In [the quality workflow](QUALITY.md), use `review-work\<view>` as `WORK` and `proposals\<view>` as `BASE`. Use an existing local LM Studio loopback server and time a bounded smoke run before resuming the queues.

After a successful Muse smoke run, chain classification directly behind the detector:

```powershell
.\analysis\ground\run-muse-windows.ps1 -Proposals "$Run\proposals" -Output "$Run\review-work" -WaitForDetectorId <detector PID>
```

Omit `-WaitForDetectorId` if the detector has finished. The launcher keeps Windows awake, verifies all three complete stages, runs the bilingual 3×3 queues and up to 60 individual retries per source, then writes blind `audit-pack` sheets and a controller-only `audit.json` per source. The total audit budget is 50 crops (up to 35 higher-risk crops and 15 sampled agreements). Restart with the same arguments and output after an interruption: completed verdicts remain on disk. Keep LM Studio's server running at `127.0.0.1:1234`. The audit is a spot check, not a substitute for complete review and adjudication in the production promotion workflow.

### Extend an assembled run with new targets

For additive taxonomy changes with the same model, runtime, original hashes, and existing detector settings, reuse the old DINO boxes and run only the added DINO prompts. RAM++ is refreshed so newly eligible frame tags are not assumed absent. Work in a new staging directory; old proposals, queues, and Muse verdicts stay intact. The original 131-target stage needs 13 added prompts for the current 144 targets, including the three tested in the human-figure pilot. The runner reports the actual difference for the selected base stage.

```bash
"$PY" analysis/ground/run.py --view "$VIEW" --device cuda --threads 4 \
  --extend-stage "$OLD_PROPOSALS/$VIEW" --out "$NEW_PROPOSALS/$VIEW/proposals" \
  --checkpoint-dir "$TAG_HOME/extension-checkpoints"
```

Omit `--round` for a complete extension, or repeat it with a separate output for a spot check. Repeat for each source and build new queues from the new stages; do not copy old verdicts into the new evidence directory. `extension.json` records the base artifacts and newly evaluated targets. The old stage remains usable for advisory classification against its original vocabulary. It does not cover the new tags.

On Windows, `extend-windows.ps1` runs the three sources sequentially with the offline model cache and a temporary idle-sleep request. Pass WSL paths for `-Workspace`, `-BaseProposals`, `-RunDirectory`, `-Python`, and `-HfHome`. After an interruption, reuse the same arguments and checkpoint directory once the first worker exits.

### Reduced 33-label pass on Windows

`run-legacy-windows.ps1` takes WSL paths for `-Workspace`, `-Python`, `-HfHome`, and `-WslOutput`, and a Windows-accessible `-Proposals` pointing at the complete canonical three-source stage. It keeps Windows awake, runs only `neon-sign` and `chinese-chars` under the old detector thresholds, then reuses candidates for the other 31 selected labels. This does not rerun RAM++ or write into `content/`. LM Studio must be running on port 1234.

The Muse queue covers up to three distinct proposals per frame using bilingual 3×3 sheets, with individual retries capped at 10% of the queue. `coverage.json` records every source frame, including those with no eligible crop. `proposals.json` retains all selected-label proposals; `complete.json` confirms advisory completion per source. Reuse the same arguments after interruption to resume checkpoints. Keep the 144-tag Muse run in its own directory.

For RAM++-first inspection, keep Muse off. If the two legacy prompts have not been staged, run `legacy-dino.py --out "$OUTPUT"` with the cached CUDA worker. Then run `ram-first.py --out "$OUTPUT" --proposals "$ASSEMBLED"` in the same worker, using the full canonical proposal root. This saves original RAM++ vocabulary and scores per frame, alongside the 33 selected-label box proposals. `ram-first.json` is advisory; the frame-level tags do not corroborate or localize the boxes. Resume Muse only if wanted, with `run-legacy-windows.ps1 -MuseOnly` and the same prior output directory.

## Controller: restore, reassign, assemble

Use the controller's copy of the exact implementation checkout and originals. Transfer snapshots to a local staging path, then run:

```bash
COLLECT="$TAG_HOME/collected/$RUN"
"$PY" analysis/ground/batch.py restore --manifest "$M" --state "$COLLECT" --snapshot /path/to/finished-snapshot
"$PY" analysis/ground/batch.py status --manifest "$M" --state "$COLLECT"
"$PY" analysis/ground/batch.py assemble --manifest "$M" --state "$COLLECT" --out "$TAG_HOME/proposals/$RUN"
```

Repeat `restore` for each latest worker snapshot. A repeat transfer is harmless; a differing duplicate, checksum mismatch or incomplete frame prevents accepting that data. Assembly requires the originals and full verified coverage of each requested view. Optionally add `--view hk.gpt-image` for one complete view and use a distinct output directory.

If a Mac stops, have it exit, get its latest snapshot, then reassign jobs to the matching Mac by ID:

```bash
"$PY" analysis/ground/batch.py reassign --manifest "$M" --job 'hk.krea:1-20' --worker mac-b \
  --out "$TAG_HOME/handoff/run-reassigned.json"
```

Distribute the replacement manifest. Restore the stopped worker's snapshot into the replacement worker's state **before** restarting. Avoid concurrent ownership of the same job. CPU cannot take over a CUDA view's existing checkpoints (or vice versa); create a fresh plan/namespace for that view if the CUDA profile cannot be restored. Keep the old artifacts. The older checkpoint namespace includes the old runner hash and is not imported.

Keep the assembled proposal directories outside `content/` through [classification, blind review, and adjudication](QUALITY.md).
`review.py sheets` and `record` take `--stage "$TAG_HOME/proposals/$RUN/<key>"`. Copy the complete staged
`proposals/` and matching `review.json` into `content/<view>/` only in a dedicated review worktree. Run
`review.py apply` and `check` there, then rebuild and verify media. Missing observations are pending, not zeros.
