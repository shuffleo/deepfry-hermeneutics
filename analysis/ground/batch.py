"""Plan, run, back up and assemble the existing Grounding DINO / RAM++ checkpoints."""

import argparse
import hashlib
import itertools
import json
import math
import os
import re
import signal
import subprocess
import sys
import tempfile
import time
import uuid
from contextlib import contextmanager
from pathlib import Path

try:
    import fcntl
except ImportError:
    fcntl = None

from proposals import anchor, write_proposals
from taxonomy import ROOT, load_taxonomy, masters_for, normalized_name, ram_targets

HERE = Path(__file__).resolve().parent
VIEWS = ("hk.nano-banana-pro", "hk.gpt-image", "hk.krea")
WORKERS = ("mac-a", "mac-b", "gpu")
KINDS = ("ram", "boxes")
CHECKPOINT = re.compile(r"(ram|boxes)-(\d{3,})\.json")


def read(path):
    return json.loads(path.read_bytes())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def hash_file(path):
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def canonical(data):
    return json.dumps(data, sort_keys=True, allow_nan=False).encode()


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    file = tempfile.NamedTemporaryFile(dir=path.parent, delete=False)
    tmp = Path(file.name)
    try:
        with file:
            file.write(canonical(data) + b"\n")
            file.flush()
            os.fsync(file.fileno())
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def provenance():
    files = [HERE / name for name in (
        "batch.py", "run.py", "grounder.py", "localization.py", "tagger.py", "taxonomy.py", "proposals.py", "rows.py",
        "models.lock.json", "config.json",
    )]
    files.append(ROOT / "content/keyword-taxonomy.json")
    return {
        "commit": subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip(),
        "files": {str(path.relative_to(ROOT)): hash_file(path) for path in files},
    }


def originals(view):
    content = ROOT / "content" / view
    metadata = read(content / "view.json")
    directory = masters_for(ROOT, view)
    paths = {str(r): directory / f"{r:02d}.{metadata.get('V_MasterExt', 'jpeg')}"
             for r in range(1, metadata["V_Rounds"] + 1)}
    register = {str(row["round"]): row["sha256"] for row in read(content / "import.json")["frames"]}
    if view == VIEWS[0]:
        for row in read(content / "tags.json")["frameTags"][:50]:
            register.setdefault(str(int(row["E_At"][1:])), row["E_Hash"])
    if register.keys() != paths.keys():
        raise ValueError(f"{view}: original register does not cover every round")
    return paths, register


def ordered(hashes):
    return sorted(hashes, key=int)


def check_masters(view, expected):
    paths, register = originals(view)
    bad = []
    for r, h in expected.items():
        path = paths[r]
        if h != register[r] or not path.is_file() or hash_file(path) != h:
            bad.append(anchor(int(r)))
    if bad:
        raise ValueError(f"{view}: {len(bad)} missing or altered originals in {next(iter(paths.values())).parent}: {', '.join(bad)}")


def runner(python, profile):
    return [str(python), "-u", str(HERE / "run.py"), "--device", profile["device"], "--threads", str(profile["threads"])]


def spec_for(manifest, view, first, last):
    item = manifest["views"][view]
    return {
        "view": view, "profile": item["profile"], "signature": item["signature"], "first": first, "last": last,
        "hashes": {str(r): item["hashes"][str(r)] for r in range(first, last + 1)},
    }


def view_spec(source, view, hashes, profile):
    item = {"hashes": hashes, "profile": profile}
    return {**item, "signature": digest(canonical([source, view, item]))}


def run_id():
    return time.strftime("%Y%m%dT%H%M%SZ", time.gmtime()) + "-" + uuid.uuid4().hex[:8]


def checkpoint_path(state, manifest, view):
    return state / "checkpoints" / view / manifest["views"][view]["signature"]


def load_manifest(path):
    manifest = read(path)
    if (manifest["version"] != 1 or not re.fullmatch(r"\d{8}T\d{6}Z-[a-f0-9]{8}", manifest["id"])
            or manifest["source"] != provenance() or set(manifest["views"]) != set(VIEWS)):
        raise ValueError("manifest does not match this checkout or format")
    coverage = {view: set() for view in VIEWS}
    ids = set()
    for job in manifest["jobs"]:
        view, worker = job["view"], job["worker"]
        keys = set(str(r) for r in range(job["first"], job["last"] + 1))
        if (job["id"] in ids or not keys or keys & coverage[view] or worker not in WORKERS
                or manifest["workers"].get(worker) != manifest["views"][view]["profile"]):
            raise ValueError(f"invalid or overlapping assignment: {job}")
        ids.add(job["id"])
        coverage[view].update(keys)
    for view, item in manifest["views"].items():
        if (coverage[view] != set(originals(view)[1]) or item["hashes"] != originals(view)[1]
                or item != view_spec(manifest["source"], view, item["hashes"], item["profile"])):
            raise ValueError(f"{view}: manifest coverage, sources or signature differ")
    return manifest


def allocate(reports, hashes, batch_size):
    """Choose whole-view device profiles, then split CPU rounds nearly equally."""
    cpu = [w for w in WORKERS[:2] if w in reports]
    if len(cpu) == 2 and reports[cpu[0]]["profile"] != reports[cpu[1]]["profile"]:
        raise ValueError("Mac profiles differ; use matching environments/threads or supply one CPU benchmark")
    groups = [group for group in (cpu, ["gpu"] if "gpu" in reports else []) if group]
    if not groups:
        raise ValueError("at least one benchmark is required")
    candidates = []
    for choice in itertools.product(groups, repeat=len(VIEWS)):
        loads = dict.fromkeys(reports, 0.0)
        jobs = []
        next_cpu = 0
        for view, group in zip(VIEWS, choice):
            n = len(hashes[view])
            if len(group) == 2:
                # Alternate the extra round on odd-sized views.
                group = group[next_cpu:] + group[:next_cpu]
                sizes = [(n + 1) // 2, n // 2]
                next_cpu ^= n % 2
            else:
                sizes = [n]
            start = 1
            for worker, count in zip(group, sizes):
                loads[worker] += count * reports[worker]["secondsPerFrame"][view]
                for first in range(start, start + count, batch_size):
                    last = min(first + batch_size - 1, start + count - 1)
                    jobs.append({"id": f"{view}:{first}-{last}", "worker": worker, "view": view, "first": first, "last": last})
                start += count
        candidates.append((max(loads.values()), loads, jobs))
    return min(candidates, key=lambda row: row[0])


def benchmark(args):
    profile = json.loads(subprocess.check_output(runner(args.python, vars(args)) + ["--profile"]))
    source = provenance()
    print(json.dumps({"profile": profile, "source": source}), flush=True)
    times = {}
    with tempfile.TemporaryDirectory(prefix="tag-benchmark-") as directory:
        state = Path(directory)
        for view in args.view or VIEWS:
            hashes = originals(view)[1]
            item = view_spec(source, view, hashes, profile)
            n = min(args.frames, len(hashes))
            first = (len(hashes) - n) // 2 + 1
            spec = spec_for({"views": {view: item}}, view, first, first + n - 1)
            save(state / "job.json", spec)
            run = runner(args.python, profile) + [
                "--view", view, "--batch", str(state / "job.json"), "--checkpoint-dir", str(state / "checkpoints"),
            ]
            started = time.monotonic()
            subprocess.run(run, check=True)
            times[view] = (time.monotonic() - started) / n
    if source != provenance():
        raise ValueError("checkout changed during benchmark; rerun from the pinned implementation commit")
    save(args.out, {"source": source, "profile": profile, "secondsPerFrame": times})
    print(f"Benchmark saved to {args.out}")


def plan(args):
    if args.out.exists():
        raise ValueError(f"manifest already exists: {args.out}")
    source = provenance()
    reports = {w: read(path) for w in WORKERS if (path := getattr(args, w.replace("-", "_")))}
    for worker, report in reports.items():
        if (report["source"] != source or set(report["secondsPerFrame"]) != set(VIEWS)
                or report["profile"]["device"] != ("cuda" if worker == "gpu" else "cpu")
                or any(not math.isfinite(report["secondsPerFrame"][v]) or report["secondsPerFrame"][v] <= 0 for v in VIEWS)):
            raise ValueError(f"invalid benchmark for {worker}")
    hashes = {view: originals(view)[1] for view in VIEWS}
    seconds, loads, jobs = allocate(reports, hashes, args.batch_size)
    profiles = {w: report["profile"] for w, report in reports.items()}
    views = {v: view_spec(source, v, hashes[v], profiles[next(j["worker"] for j in jobs if j["view"] == v)])
             for v in VIEWS}
    save(args.out, {"version": 1, "id": run_id(), "source": source, "views": views, "workers": profiles, "jobs": jobs,
                    "estimatedSeconds": seconds, "workerSeconds": loads})
    print(f"Saved {len(jobs)} assignments; estimated {seconds / 3600:.1f} h (review excluded): {args.out}")


def frame_value(data, kind, r, expected, targets):
    item = json.loads(data)
    if item["hash"] != expected or not isinstance(item["value"], list):
        raise ValueError(f"{kind} {anchor(r)}: invalid checkpoint hash or payload")
    for row in item["value"]:
        if kind == "ram":
            name, score = normalized_name(row["name"]), row["score"]
            if name not in targets[0] or not isinstance(row["name_zh"], str) or type(row["index"]) is not int:
                raise ValueError(f"invalid RAM++ row at {anchor(r)}")
        else:
            score, box = row["S_Conf"], row["S_Box"]
            if (row["S_At"] != anchor(r) or row["S_Label"] not in targets[1] or row["S_Src"] != "gdino"
                    or any(type(box[k]) not in (int, float) or not 0 <= box[k] <= 1 for k in ("x", "y", "w", "h"))):
                raise ValueError(f"invalid DINO row at {anchor(r)}")
        if type(score) not in (int, float) or not 0 <= score <= 1:
            raise ValueError(f"invalid {kind} score at {anchor(r)}")
    return item["value"]


def target_sets(taxonomy):
    return set(ram_targets(taxonomy)), {t["id"] for t in taxonomy}


def parse_name(name):
    match = CHECKPOINT.fullmatch(name)
    if not match:
        raise ValueError(f"unexpected checkpoint name: {name}")
    kind, number = match.groups()
    r = int(number)
    if name != f"{kind}-{r:03d}.json":
        raise ValueError(f"noncanonical checkpoint name: {name}")
    return kind, r


def verified(data, manifest, view, name, targets):
    kind, r = parse_name(name)
    return frame_value(data, kind, r, manifest["views"][view]["hashes"][str(r)], targets)


@contextmanager
def locked(state, name):
    if fcntl is None:
        raise ValueError("Worker-state operations require Linux, macOS, or WSL2")
    state.mkdir(parents=True, exist_ok=True)
    with (state / f".{name}.lock").open("a") as file:
        try:
            fcntl.flock(file, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError as exc:
            raise ValueError(f"{state}: another {name} operation is running") from exc
        yield file.fileno()


def isolated(path):
    if path.resolve().is_relative_to(ROOT.resolve()):
        raise ValueError("run state, snapshots and assembled proposals must be outside the checkout")
    return path.resolve()


def snapshot(state, manifest, destination):
    destination.mkdir(parents=True, exist_ok=True)
    path = destination / f"{manifest['id']}-{run_id()}"
    if path.is_relative_to(state) and path.parent != state / "snapshots":
        raise ValueError("use a separate backup destination or the default state/snapshots")
    with tempfile.TemporaryDirectory(dir=destination, prefix=".snapshot-") as temp:
        stage = Path(temp) / "snapshot"
        stage.mkdir()
        entries = {}
        targets = target_sets(load_taxonomy()[0])
        for view in VIEWS:
            for file in sorted(checkpoint_path(state, manifest, view).glob("*.json")):
                data = file.read_bytes()
                verified(data, manifest, view, file.name, targets)
                rel = f"{view}/{file.name}"
                target = stage / rel
                target.parent.mkdir(exist_ok=True)
                target.write_bytes(data)
                entries[rel] = digest(data)
        # Assignments can change; checkpoint provenance cannot.
        save(stage / "index.json", {"run": manifest["id"], "source": manifest["source"],
                                    "views": manifest["views"], "files": entries})
        save(stage / "manifest.json", manifest)
        stage.rename(path)
    print(f"Snapshot: {path} ({len(entries)} checkpoint files)", flush=True)
    return path


def restore(state, manifest, source):
    index = read(source / "index.json")
    if (index["run"], index["source"], index["views"]) != (manifest["id"], manifest["source"], manifest["views"]):
        raise ValueError(f"{source}: snapshot provenance differs")
    targets = target_sets(load_taxonomy()[0])
    pending = []
    for rel, expected in index["files"].items():
        view, name = rel.split("/")
        if view not in VIEWS:
            raise ValueError(f"invalid snapshot path: {rel}")
        parse_name(name)
        data = (source / rel).read_bytes()
        if digest(data) != expected:
            raise ValueError(f"{rel}: snapshot checksum differs")
        value = verified(data, manifest, view, name, targets)
        target = checkpoint_path(state, manifest, view) / name
        row = {"hash": json.loads(data)["hash"], "value": value}
        if target.exists():
            if canonical(read(target)) != canonical(row):
                raise ValueError(f"{rel}: conflicting checkpoint already present")
        else:
            pending.append((target, row))
    for target, row in pending:
        save(target, row)
    print(f"Verified {len(index['files'])} checkpoint files; restored {len(pending)}", flush=True)


def counts(state, manifest, view, rounds, targets, origin=None):
    completed = set()
    totals = dict.fromkeys(KINDS, 0)
    fresh = []
    origin = origin or {}
    directory = checkpoint_path(state, manifest, view)
    for r in rounds:
        pair = True
        for kind in KINDS:
            name = f"{kind}-{r:03d}.json"
            path = directory / name
            if not path.is_file():
                pair = False
                continue
            verified(path.read_bytes(), manifest, view, name, targets)
            totals[kind] += 1
        if pair:
            completed.add(r)
            tick = (directory / f"boxes-{r:03d}.json").stat().st_mtime
            if r not in origin:
                fresh.append(tick)
    return totals, completed, fresh


def progress(state, manifest, jobs, targets, initial=None, started=None):
    views = {}
    for view in VIEWS:
        rounds = sorted({r for j in jobs if j["view"] == view for r in range(j["first"], j["last"] + 1)})
        if not rounds:
            continue
        totals, complete, fresh = counts(state, manifest, view, rounds, targets, (initial or {}).get(view))
        sample = sorted(fresh)
        rate = (len(sample) - 1) / (sample[-1] - sample[0]) if len(sample) > 1 and sample[-1] > sample[0] else None
        row = {**totals, "completed": len(complete), "total": len(rounds), "lastCompletedRound": max(complete, default=None)}
        if started is not None:
            row.update(new=len(fresh), cached=len(complete) - len(fresh),
                       etaSeconds=round((len(rounds) - len(complete)) / rate) if rate else None)
        views[view] = row
    return {"run": manifest["id"], "updatedAt": time.time(),
            "elapsedSeconds": round(time.monotonic() - started) if started is not None else None, "views": views}


def execute(args, manifest, state, lock_fd):
    jobs = [job for job in manifest["jobs"] if job["worker"] == args.worker and (not args.job or job["id"] in args.job)]
    if not jobs or (args.job and {j["id"] for j in jobs} != set(args.job)):
        raise ValueError("no matching assigned jobs; inspect the run manifest")
    profile = manifest["workers"][args.worker]
    cmd = runner(args.python, profile)
    if json.loads(subprocess.check_output(cmd + ["--profile"])) != profile:
        raise ValueError("worker runtime profile differs from its benchmark")
    targets = target_sets(load_taxonomy()[0])
    started = time.monotonic()
    initial = {view: counts(state, manifest, view, map(int, item["hashes"]), targets)[1]
               for view, item in manifest["views"].items()}
    destination = isolated(args.backup) if args.backup else state / "snapshots"
    latest = started
    ran_batch = False
    status_path = state / "status.json"
    for job in jobs:
        view = job["view"]
        size = args.batch_size or (job["last"] - job["first"] + 1)
        for first in range(job["first"], job["last"] + 1, size):
            last = min(first + size - 1, job["last"])
            _, done, _ = counts(state, manifest, view, range(first, last + 1), targets)
            if len(done) == last - first + 1:
                print(f"{view} {anchor(first)}–{anchor(last)} already completed", flush=True)
                continue
            print(f"{view} {anchor(first)}–{anchor(last)} on {args.worker}", flush=True)
            save(state / "job.json", spec_for(manifest, view, first, last))
            save(status_path, progress(state, manifest, jobs, targets, initial, started))
            try:
                with subprocess.Popen(cmd + ["--view", view, "--batch", str(state / "job.json"),
                                             "--checkpoint-dir", str(state / "checkpoints")],
                                      start_new_session=True, pass_fds=(lock_fd,)) as worker:
                    try:
                        while worker.poll() is None:
                            try:
                                worker.wait(timeout=min(10, args.backup_seconds))
                            except subprocess.TimeoutExpired:
                                save(status_path, progress(state, manifest, jobs, targets, initial, started))
                                if time.monotonic() - latest >= args.backup_seconds:
                                    snapshot(state, manifest, destination)
                                    latest = time.monotonic()
                        if worker.returncode:
                            raise ValueError(f"inference exited {worker.returncode}; resume the same jobs")
                    except BaseException:
                        if worker.poll() is None:
                            worker.terminate()
                            try:
                                worker.wait(timeout=10)
                            except subprocess.TimeoutExpired:
                                worker.kill()
                        raise
            finally:
                save(status_path, progress(state, manifest, jobs, targets, initial, started))
                snapshot(state, manifest, destination)
                latest = time.monotonic()
                ran_batch = True
    final = progress(state, manifest, jobs, targets, initial, started)
    save(status_path, final)
    if not ran_batch:
        snapshot(state, manifest, destination)
    print(json.dumps(final, indent=2))


def assemble(state, manifest, out, selected):
    taxonomy, taxonomy_hash = load_taxonomy()
    targets = target_sets(taxonomy)
    lock, config = read(HERE / "models.lock.json"), read(HERE / "config.json")
    if out.exists():
        raise ValueError(f"assembly destination already exists: {out}")
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent, prefix=".assembly-") as temp:
        stage = Path(temp) / "proposals"
        for view in selected:
            item = manifest["views"][view]
            check_masters(view, item["hashes"])
            frames = []
            directory = checkpoint_path(state, manifest, view)
            for path in directory.glob("*.json"):
                _, r = parse_name(path.name)
                if str(r) not in item["hashes"]:
                    raise ValueError(f"{view}: checkpoint outside the run: {path.name}")
            for key in ordered(item["hashes"]):
                r = int(key)
                values = []
                for kind in KINDS:
                    name = f"{kind}-{r:03d}.json"
                    path = directory / name
                    if not path.is_file():
                        raise ValueError(f"{view}: incomplete checkpoints, missing {name}")
                    values.append(verified(path.read_bytes(), manifest, view, name, targets))
                frames.append((r, item["hashes"][key], *values))
            write_proposals(stage / view / "proposals", taxonomy, taxonomy_hash, lock, config, item["profile"], frames)
        stage.rename(out)
    print(f"Assembled proposals: {out}; review before applying")


def positive(value):
    n = int(value)
    if n < 1:
        raise argparse.ArgumentTypeError("must be positive")
    return n


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    bench = commands.add_parser("benchmark", help="Time uncached samples on each view")
    bench.add_argument("--python", type=Path, required=True)
    bench.add_argument("--device", choices=("cpu", "cuda"), required=True)
    bench.add_argument("--threads", type=positive, default=4)
    bench.add_argument("--frames", type=positive, default=3)
    bench.add_argument("--view", choices=VIEWS, action="append", help="limit smoke tests; planning needs all three views")
    bench.add_argument("--out", type=Path, required=True)
    inputs = commands.add_parser("verify-inputs", help="Compare original masters against the source registers")
    inputs.add_argument("--view", choices=VIEWS, action="append")
    planner = commands.add_parser("plan", help="Compare whole-view CPU/GPU assignments")
    planner.add_argument("--out", type=Path, required=True)
    planner.add_argument("--batch-size", type=positive, default=20)
    for worker in WORKERS:
        planner.add_argument("--" + worker, type=Path, help="benchmark JSON")
    for command in ("run", "status", "snapshot", "restore", "assemble", "reassign"):
        sub = commands.add_parser(command)
        sub.add_argument("--manifest", type=Path, required=True)
        if command != "reassign":
            sub.add_argument("--state", type=Path, required=True, help="run-specific local directory")
        if command in ("run", "status", "reassign"):
            sub.add_argument("--worker", choices=WORKERS, required=command != "status")
        if command == "run":
            sub.add_argument("--python", type=Path, required=True)
            sub.add_argument("--job", action="append", help="run only this job ID; repeat as needed")
            sub.add_argument("--batch-size", type=positive, help="subdivide assigned jobs")
            sub.add_argument("--backup-seconds", type=positive, default=1800)
            sub.add_argument("--backup", type=Path)
        if command == "reassign":
            sub.add_argument("--job", required=True)
            sub.add_argument("--out", type=Path, required=True)
        if command in ("snapshot", "assemble"):
            sub.add_argument("--out", type=Path, required=True)
        if command == "restore":
            sub.add_argument("--snapshot", type=Path, required=True)
        if command == "assemble":
            sub.add_argument("--view", choices=VIEWS, action="append")
    args = parser.parse_args()
    try:
        if args.command == "verify-inputs":
            failed = False
            for view in args.view or VIEWS:
                hashes = originals(view)[1]
                try:
                    check_masters(view, hashes)
                except ValueError as exc:
                    print(exc, file=sys.stderr)
                    failed = True
                else:
                    print(f"{view}: verified {len(hashes)} originals", flush=True)
            return int(failed)
        if args.command == "benchmark":
            isolated(args.out)
            benchmark(args)
            return
        if args.command == "plan":
            isolated(args.out)
            plan(args)
            return
        manifest = load_manifest(args.manifest)
        if args.command == "reassign":
            job = next((j for j in manifest["jobs"] if j["id"] == args.job), None)
            if (job is None or manifest["workers"].get(args.worker) != manifest["views"][job["view"]]["profile"]
                    or isolated(args.out).exists()):
                raise ValueError("reassignment requires a known job, a compatible worker and a new manifest path")
            job["worker"] = args.worker
            manifest.pop("estimatedSeconds", None)
            manifest.pop("workerSeconds", None)
            save(args.out, manifest)
            return
        state = isolated(args.state)
        if args.command == "status":
            targets = target_sets(load_taxonomy()[0])
            jobs = [job for job in manifest["jobs"] if not args.worker or job["worker"] == args.worker]
            print(json.dumps(progress(state, manifest, jobs, targets), indent=2))
        elif args.command == "snapshot":
            if not state.is_dir():
                raise ValueError(f"run state directory does not exist: {state}")
            snapshot(state, manifest, isolated(args.out))
        else:
            with locked(state, "worker") as lock_fd:
                if args.command == "run":
                    execute(args, manifest, state, lock_fd)
                elif args.command == "restore":
                    restore(state, manifest, args.snapshot)
                elif args.command == "assemble":
                    assemble(state, manifest, isolated(args.out), args.view or VIEWS)
    except (ValueError, KeyError, TypeError, OSError, subprocess.SubprocessError) as exc:
        parser.exit(1, f"{exc}\n")
    except KeyboardInterrupt:
        parser.exit(130, "Interrupted; completed checkpoints are preserved.\n")


def interrupt(_signum, _frame):
    raise KeyboardInterrupt


if __name__ == "__main__":
    signal.signal(signal.SIGTERM, interrupt)
    sys.exit(main())
