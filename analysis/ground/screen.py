"""Conservative grouped Grounding DINO screening of the complete taxonomy.

A screening pass, not the isolated-prompt + human-reviewed production run.
Batches target prompts with their comparison terms for CPU tractability; no
RAM++ inference. Checkpoints every frame; never edits reviewed content.
"""
from __future__ import annotations
import argparse, hashlib, json, os, time
from pathlib import Path
import torch
from PIL import Image
import grounder
from taxonomy import load_taxonomy, masters_for

ROOT = Path(__file__).resolve().parents[2]

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--view', default='hk.nano-banana-pro')
    p.add_argument('--out', type=Path, required=True)
    p.add_argument('--threshold', type=float, default=.35)
    p.add_argument('--threads', type=int, default=6)
    args=p.parse_args()
    torch.set_num_threads(args.threads)
    lock=json.loads((ROOT/'analysis/ground/models.lock.json').read_text())['detector']
    config=json.loads((ROOT/'analysis/ground/config.json').read_text())
    from huggingface_hub import hf_hub_download
    for file in lock['files']:
        path=Path(hf_hub_download(lock['repo'],file['name'],revision=lock['revision']))
        if path.stat().st_size!=file['size']: raise ValueError('locked file size mismatch')
        if 'sha256' in file:
            with path.open('rb') as f:
                if hashlib.file_digest(f,'sha256').hexdigest()!=file['sha256']: raise ValueError('locked checksum mismatch')
    processor,model=grounder.load(lock['repo'],lock['revision'])
    tags,digest=load_taxonomy()
    # Each target and its comparison terms occur in the same token-budget group.
    # Comparison-only terms are never counted as targets.
    groups=[]; prompts=[]; target_map={}
    def tokens(ps): return len(processor.tokenizer(grounder.prompt(ps)[0]).input_ids)
    for t in tags:
        terms=[t['prompt'], *t.get('compareWith',[])]
        union=list(dict.fromkeys(prompts+terms))
        if prompts and tokens(union)>config['maxTextTokens']:
            groups.append((prompts,target_map)); prompts=[]; target_map={}; union=list(dict.fromkeys(terms))
        prompts=union; target_map[t['prompt']]=t['id']
    if prompts: groups.append((prompts,target_map))
    view=json.loads((ROOT/'content'/args.view/'view.json').read_text())
    source=masters_for(ROOT,args.view)
    args.out.mkdir(parents=True,exist_ok=True)
    meta={'view':args.view,'taxonomy_sha256':digest,'targets':len(tags),'groups':len(groups),'detector':lock['repo']+'@'+lock['revision'],'threshold':args.threshold,'text_threshold':config['textThreshold'],'mode':'grouped-screening-proposals-only','frames':view['V_Rounds']}
    run=args.out/'run.json'
    if run.exists() and json.loads(run.read_text())!=meta:
        raise ValueError('screening checkpoint metadata differs; choose a new output directory')
    run.write_text(json.dumps(meta,indent=2)+'\n')
    print(meta,flush=True)
    for r in range(1,view['V_Rounds']+1):
        fp=args.out/f'frame-{r:03}.json'
        if fp.exists(): continue
        started=time.monotonic(); image_path=source/f'{r:02d}.jpeg'; img=Image.open(image_path).convert('RGB'); w,h=img.size
        boxes=[]
        for phrases,ids in groups:
            for detection in grounder.detect(processor,model,img,phrases,args.threshold,config['textThreshold'],config['nmsIou'],config['maxTextTokens']):
                label=ids.get(phrases[detection.phrase]); b=grounder.frame_box(detection.box,w,h)
                if label and b and b['w']*b['h']<=config['maxBoxArea']:
                    boxes.append({'S_Label':label,'S_At':f'R{r:02d}','S_Box':b,'S_Conf':round(detection.score,3),'S_Src':'gdino'})
        tmp=fp.with_suffix('.tmp'); tmp.write_text(json.dumps({'hash':hashlib.sha256(image_path.read_bytes()).hexdigest(),'boxes':boxes},ensure_ascii=False,indent=2)+'\n'); tmp.replace(fp)
        print(f'R{r:02d}: {len(boxes)} proposals, {time.monotonic()-started:.1f}s',flush=True)

if __name__=='__main__':main()
