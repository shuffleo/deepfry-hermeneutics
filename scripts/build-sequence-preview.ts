// Bounded-size hosted review build: keep the original R01–50 derivatives and
// share one display-sized image across the three larger tiers for new frames.
// The production four-tier builder and the original masters are unchanged.
import { mkdir, readFile, writeFile, copyFile } from "node:fs/promises"
import path from "node:path"
import sharp from "sharp"
import { loadViews } from "./media/build"
import { loadContentRegistry, masterPaths } from "./media/content"
import { hash8, sha256File } from "./media/hash"
import { buildManifest, buildRegistry } from "./media/manifest"
import { pool } from "./media/pool"
import { pad } from "./media/paths"
import { round, type Frame, type RegistryView } from "../src/model/types"

const lite=process.env.HKM_PREVIEW_LITE==="1"
const out=path.resolve(process.argv[2] ?? "dist-sequence-preview/media")
const baseline=path.resolve(process.argv[3] ?? "public/media")
const priorRegistry=JSON.parse(await readFile(path.join(baseline,"registry.json"),"utf8"))
const prior=priorRegistry.views.find((v:RegistryView)=>v.V_Key==="hk.nano-banana-pro")
const old=JSON.parse(await readFile(path.join(baseline,prior.V_Manifest),"utf8")).frames.slice(0,50) as Frame[]
const listed: RegistryView[]=[]
for(const content of await loadViews(true)){
  const key=content.view.V_Key
  const dir=path.join(out,key,"frames")
  await mkdir(dir,{recursive:true})
  const frames=await pool(masterPaths(content),6,async(master,i):Promise<Frame>=>{
    const r=i+1
    const F_Hash=await sha256File(master)
    if(key==="hk.nano-banana-pro" && r<=50){
      const frame=old[i]!
      if(frame.F_Hash!==F_Hash) throw new Error(`Original baseline changed at R${r}`)
      const F_Src=lite?{...frame.F_Src,mid:frame.F_Src.zoom,full:frame.F_Src.zoom}:frame.F_Src
      await Promise.all([...new Set(Object.values(F_Src))].map(async src=>copyFile(path.join(baseline,src),path.join(out,src))))
      return {...frame,F_Src}
    }
    const meta=await sharp(master).metadata()
    const natW=meta.width!,natH=meta.height!
    const encode=async(short:number,quality:number,tier:string)=>{
      const options=natW<=natH?{width:short}:{height:short}
      const bytes=await sharp(master).resize({...options,withoutEnlargement:true}).webp({quality,effort:lite&&tier==="preview"?2:1}).toBuffer()
      const name=`${pad(r)}.${tier}.${hash8(bytes)}.webp`
      await writeFile(path.join(dir,name),bytes)
      return `${key}/frames/${name}`
    }
    const [thumb,shared]=await Promise.all([encode(168,80,"thumb"),encode(lite?640:896,lite?75:83,"preview")])
    if(r%25===0 || r===content.view.V_Rounds) console.log(key,`R${r}/${content.view.V_Rounds}`)
    return {F_Round:round(r),F_NatW:natW,F_NatH:natH,F_Hash,F_Prompt:content.frames[i]?.F_Prompt??"",F_Src:{thumb,mid:shared,full:shared,zoom:shared}}
  })
  const manifest=JSON.stringify(buildManifest(content,frames))
  const name=`manifest.${hash8(Buffer.from(manifest))}.json`
  await writeFile(path.join(out,key,name),manifest)
  listed.push({V_Key:content.view.V_Key,V_Label:content.view.V_Label,V_Manifest:`${key}/${name}`})
}
await writeFile(path.join(out,"registry.json"),JSON.stringify(buildRegistry(await loadContentRegistry(),listed,{production:true}),null,2))
console.log("Preview media ready",out)
