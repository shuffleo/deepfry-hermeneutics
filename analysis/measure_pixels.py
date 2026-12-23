"""Compute the nine weight-free metrics from measure.py using NumPy, Pillow and SciPy.
No substitute values are produced for LPIPS, CLIP-IQA or wavelet noise.
The full pinned pipeline remains authoritative when installed.
"""
from __future__ import annotations
import argparse
from concurrent.futures import ProcessPoolExecutor
import json
import os
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from ground.taxonomy import masters_for

ROOT=Path(__file__).resolve().parents[1]
SIZE=(896,1200)
KEYS=("colorfulness","harmony","colorEntropy","similarity","chroma","redCast","nearBlack","rmsContrast","stepSsim")
BASELINE=ROOT/"analysis/baselines/nano-banana-50/measures.json"
TEMPLATES={"i":[(0,18)],"V":[(0,93.6)],"L":[(0,18),(90,79.2)],"I":[(0,18),(180,18)],"T":[(0,180)],"Y":[(0,93.6),(180,18)],"X":[(0,93.6),(180,93.6)]}
BINS=np.arange(360)+.5
ROLLS=(np.arange(360)[None,:]-np.arange(360)[:,None])%360
DISTANCES={name:np.min([np.maximum(np.minimum(np.abs(BINS-c)%360,360-np.abs(BINS-c)%360)-w/2,0) for c,w in intervals],axis=0)[ROLLS] for name,intervals in TEMPLATES.items()}
def read(path):
    with Image.open(path) as im:
        im=im.convert("RGB")
        if im.size!=SIZE: im=im.resize(SIZE,Image.Resampling.BOX)
        return np.asarray(im)
def gray(rgb):
    return np.einsum("ijk,k->ij",rgb/255.,np.array([.2125,.7154,.0721]))
def ssim(a,b):
    # Wang et al., same Gaussian window, reflect mode and valid-area crop as skimage.
    gf=lambda x: gaussian_filter(x,1.5,truncate=3.5,mode="reflect")
    ua,ub=gf(a),gf(b)
    aa,bb,ab=ua*ua,ub*ub,ua*ub
    va,vb,vab=gf(a*a)-aa,gf(b*b)-bb,gf(a*b)-ab
    score=((2*ab+.01**2)*(2*vab+.03**2))/((aa+bb+.01**2)*(va+vb+.03**2))
    return float(score[5:-5,5:-5].mean())
def harmony(rgb):
    a=rgb/255.
    mx=a.max(axis=-1); mn=a.min(axis=-1); d=mx-mn
    rr,gg,bb=(a[...,i] for i in range(3))
    with np.errstate(divide="ignore",invalid="ignore"):
        sat=np.divide(d,mx,out=np.zeros_like(d),where=mx!=0)
        hu=np.zeros_like(d)
        r=(mx==rr)&(d!=0); g=(mx==gg)&(d!=0)&~r; b=(d!=0)&~(r|g)
        hu[r]=(gg[r]-bb[r])/d[r]
        hu[g]=2+(bb[g]-rr[g])/d[g]
        hu[b]=4+(rr[b]-gg[b])/d[b]
    bins=np.minimum(((hu/6%1)*360).astype(np.int64),359)
    hist=np.bincount(bins.ravel(),weights=sat.ravel(),minlength=360)
    total=hist.sum()
    if total==0: return 1.,"i"
    best,fit=np.inf,"i"
    for name,dist in DISTANCES.items():
        f=np.einsum("ij,j->i",dist,hist).min()
        if f<best-1e-9: best,fit=f,name
    return float(1-best/(90*total)),fit
def lab(rgb):
    a=rgb/255.
    a=np.where(a>.04045,((a+.055)/1.055)**2.4,a/12.92)
    xyz=np.einsum("ijk,lk->ijl",a,[[.412453,.357580,.180423],[.212671,.715160,.072169],[.019334,.119193,.950227]])
    xyz/=np.array([.95047,1.,1.08883])
    f=np.where(xyz>.008856,np.cbrt(xyz),7.787*xyz+16/116)
    return 500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])
REF=None
def init(ref):
    global REF
    REF=gray(read(ref))
def one(item):
    r,path,prev=item
    img=read(path)
    red,green,blue=(img[...,i].astype(np.float64) for i in range(3))
    rg,yb=red-green,.5*(red+green)-blue
    cf=float(np.hypot(rg.std(),yb.std())+.3*np.hypot(rg.mean(),yb.mean()))
    del red,green,blue,rg,yb
    q=img.astype(np.int64)>>5
    counts=np.bincount((q[...,0]*64+q[...,1]*8+q[...,2]).ravel(),minlength=512)
    p=counts[counts>0]/counts.sum()
    ent=float(-(p*np.log2(p)).sum())
    del q
    h,fit=harmony(img)
    a,b=lab(img)
    chroma=float(np.hypot(a,b).mean()); cast=float(a.mean())
    del a,b
    y=gray(img)
    score=1. if r==1 else ssim(REF,y)
    step=1. if r==1 else ssim(gray(read(prev)),y)
    vals=[cf,h,ent,score,chroma,cast,float((y<.08).mean()),float(y.std()),step]
    return r,dict(zip(KEYS,vals)),fit
def paths_for(view):
    data=json.loads((ROOT/"content"/view/"view.json").read_text())
    folder=masters_for(ROOT,view); ext=data.get("V_MasterExt","jpeg")
    return [folder/f"{r:02d}.{ext}" for r in range(1,data["V_Rounds"]+1)]
def run(view,workers,limit=None):
    paths=paths_for(view)
    if limit: paths=paths[:limit]
    vals={k:[] for k in KEYS}; fits=[]
    tasks=[(r,path,paths[max(0,r-2)]) for r,path in enumerate(paths,1)]
    with ProcessPoolExecutor(max_workers=workers,initializer=init,initargs=(paths[0],)) as pool:
        for r,row,fit in pool.map(one,tasks,chunksize=1):
            for k in KEYS: vals[k].append(round(row[k],3 if k in ("chroma","redCast") else 4))
            fits.append(fit)
            if r%10==0 or r==len(paths): print(f"{view} R{r}/{len(paths)}",flush=True)
    specs={g["G_Id"]:g for g in json.loads(BASELINE.read_text())["measures"]}
    rows=[]
    for k in KEYS:
        row={**specs[k],"G_Method":specs[k]["G_Method"]+" (NumPy/SciPy equivalent implementation; weight-free pass)","G_Values":vals[k]}
        if k=="harmony": row["G_Fit"]=fits
        rows.append(row)
    if limit: 
        for row in rows:
            old=specs[row["G_Id"]]["G_Values"][:limit]
            print(row["G_Id"],"max abs delta",max(abs(a-b) for a,b in zip(old,row["G_Values"])),flush=True)
        return
    output=ROOT/"content"/view/"measures.json"
    temp=output.with_suffix(".tmp")
    temp.write_text(json.dumps({"measures":rows},ensure_ascii=False,indent=2)+"\n")
    temp.replace(output)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--view",action="append"); p.add_argument("--workers",type=int,default=min(6,os.cpu_count() or 1)); p.add_argument("--baseline",action="store_true")
    args=p.parse_args()
    if args.baseline: run("hk.nano-banana-pro",args.workers,50)
    else:
        for view in args.view or ["hk.nano-banana-pro","hk.gpt-image","hk.krea"]: run(view,args.workers)
