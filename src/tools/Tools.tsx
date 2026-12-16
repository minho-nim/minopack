import {useEffect,useState,type CSSProperties} from "react";
import {ArrowUp,ArrowDown,X,UploadCloud,Download,LockKeyhole,ChevronLeft} from "lucide-react";
import {type AppInfo,apps} from "../data";
import {RiverMark} from "../HomeIdentity";
import {ToolIcon} from "./ToolIcon";
import {image,pdf,encode} from "./convert";
import {cleanText} from "./pages.mjs";
import "./tools.css";

function size(bytes:number){return bytes>=1048576?(bytes/1048576).toFixed(2)+" MB":Math.ceil(bytes/1024)+" KB"}
function useUrl(value?:Blob){
  const [url,set]=useState("");
  useEffect(()=>{
    const u=value?URL.createObjectURL(value):"";
    set(u);
    return ()=>URL.revokeObjectURL(u);
  },[value]);
  return url;
}
function TextTool(){
  const [input,edit]=useState(""),[spaces,trim]=useState(true),[unique,dedupe]=useState(false),[notice,say]=useState("");
  const output=cleanText(input,spaces,unique);
  return <div onChange={()=>say("")}>
    <textarea aria-label="원문" placeholder="정리할 텍스트를 붙여넣으세요" value={input} onChange={e=>edit(e.target.value)}/>
    <div className="mp-options">
      <label><input type="checkbox" checked={spaces} onChange={e=>trim(e.target.checked)}/> 공백 정리</label>
      <label><input type="checkbox" checked={unique} onChange={e=>dedupe(e.target.checked)}/> 중복 줄 제거</label>
    </div>
    <textarea aria-label="정리 결과" readOnly value={output} placeholder="정리한 글이 여기에 보여요"/>
    <p role="status">{[...output].length}자 · 공백 제외 {[...output.replace(/\s/g,"")].length}자　{notice}</p>
    <button className="mp-cta" disabled={!output} onClick={async()=>{
      try{await navigator.clipboard.writeText(output);say("복사했어요.")}
      catch{say("결과를 직접 선택해 복사해 주세요.")}
    }}>결과 복사</button>
  </div>
}

function Converter({mode}:{mode:string}){
  const qr=mode==="qr",pic=mode==="image",excel=mode==="xlsx-to-pdf",multi=mode==="merge"||mode==="photos";
  const accept=excel?".xlsx":pic||mode==="photos"?".jpg,.jpeg,.png,.webp":".pdf";
  const [files,set]=useState<File[]>([]),[busy,wait]=useState(false),[error,warn]=useState("");
  const [value,edit]=useState(""),[sheets,options]=useState<string[]>([]);
  const [format,choose]=useState("jpeg"),[quality,tune]=useState(82),[width,resize]=useState("");
  const [output,save]=useState<Blob>(),[over,drag]=useState(false);
  const url=useUrl(output),preview=useUrl(pic?files[0]:undefined);
  const ext=qr?"png":pic?format==="jpeg"?"jpg":format:"pdf";
  const name=(qr?"QR":files[0]?.name.replace(/\.[^.]*$/,"")||mode)+"-mino."+ext;
  function change(next:File[]){set(next);warn("");save(undefined)}
  async function load(items:File[]){
    if(!items.length||busy)return;
    const next=multi?[...files,...items]:items;
    if(!multi&&items.length>1)return warn("파일 한 개만 선택해 주세요.");
    if(next.some(f=>!accept.split(",").some(s=>f.name.toLowerCase().endsWith(s))))return warn(accept+" 파일을 선택해 주세요.");
    if(next.length>30||next.reduce((n,f)=>n+f.size,0)>50*1024*1024)return warn("최대 30개, 합계 50MB까지 가능해요.");
    change(next);
    if(excel){
      wait(true);edit("");options([]);
      try{
        const names=await (await import("./table")).sheets(next[0]);
        if(!names.length)throw Error();
        options(names);edit(names[0]);
      }catch{warn("표시할 시트가 없거나 열 수 없는 엑셀 파일이에요.")}
      finally{wait(false)}
    }
  }
  async function run(){
    wait(true);warn("");save(undefined);
    try{
      if(qr){
        const canvas=document.createElement("canvas");
        await (await import("qrcode")).toCanvas(canvas,value,{width:1024,margin:4});
        save(await encode(canvas,"image/png"));
      }else if(pic)save(await image(files[0],"image/"+format,Number(width),quality/100));
      else save(await pdf(mode,files,value,value));
    }catch(e){
      warn(e instanceof Error && /[가-힣]/.test(e.message)?e.message:qr?"내용을 줄여 주세요.":"파일을 읽지 못했어요. 손상되거나 암호가 걸린 파일인지 확인해 주세요.");
    }finally{wait(false)}
  }
  function move(i:number,delta:number){
    const next=files.slice();
    next.splice(i+delta,0,...next.splice(i,1));change(next);
  }
  return <form onSubmit={e=>{e.preventDefault();run()}}>
    <fieldset disabled={busy} onChange={()=>{save(undefined);warn("")}}>
      {qr?<textarea aria-label="QR 코드 내용" placeholder="링크나 문장을 입력하세요" value={value} onChange={e=>edit(e.target.value)}/>:
      <label className="mp-drop" data-over={over} onDragOver={e=>{e.preventDefault();drag(true)}} onDragLeave={()=>drag(false)}
        onDrop={e=>{e.preventDefault();drag(false);load(Array.from(e.dataTransfer.files))}}>
        <input type="file" multiple={multi} accept={accept} onChange={e=>{load(Array.from(e.target.files??[]));e.target.value=""}}/>
        {preview?<img src={preview} alt="원본"/>:<UploadCloud/>}
        <strong>{files.length?multi?"파일 추가":"파일 바꾸기":"파일 선택"}</strong>
        <small>{pic||mode==="photos"?"JPG · PNG · WebP":excel?"XLSX":"PDF"}　{multi?"합계 ":""}최대 50MB</small>
        {mode==="merge"&&files.length<2&&<small>PDF를 두 개 이상 선택하세요.</small>}
      </label>}
      {files.map((f,i)=><div className="mp-file" key={i}>
        <span>{f.name}<small>　{size(f.size)}</small></span>
        {multi&&<>
          <button type="button" aria-label={f.name+" 위로"} disabled={!i} onClick={()=>move(i,-1)}><ArrowUp/></button>
          <button type="button" aria-label={f.name+" 아래로"} disabled={i===files.length-1} onClick={()=>move(i,1)}><ArrowDown/></button>
        </>}
        <button type="button" aria-label={f.name+" 삭제"} onClick={()=>change(files.filter((_,j)=>j!==i))}><X/></button>
      </div>)}
      {pic&&<>
        <div className="mp-options">
          <label>저장 형식<select value={format} onChange={e=>choose(e.target.value)}><option value="jpeg">JPG</option><option value="png">PNG</option><option value="webp">WebP</option></select></label>
          <label>가로 크기 (px)<input type="number" min="1" max="16000" placeholder="원본 유지" value={width} onChange={e=>resize(e.target.value)}/></label>
        </div>
        {format!=="png"&&<label>품질　{quality}%<input type="range" min="10" max="100" value={quality} onChange={e=>tune(+e.target.value)}/></label>}
        {format==="jpeg"&&<small>투명한 부분은 흰색으로 저장돼요.</small>}
      </>}
      {mode==="split"&&<label>저장할 페이지<input type="text" placeholder="예) 1, 3-5" value={value} onChange={e=>edit(e.target.value)}/></label>}
      {excel&&<>
        {!!files.length&&!!sheets.length&&<label>시트<select value={value} onChange={e=>edit(e.target.value)}>{sheets.map(s=><option key={s}>{s}</option>)}</select></label>}
        <small>최대 24열 · 1,500행. 차트와 인쇄 설정은 제외해요. 수식은 저장된 계산값만 표시해요.</small>
      </>}
      <button className="mp-cta" disabled={(!qr&&files.length<(mode==="merge"?2:1))||((qr||excel||mode==="split")&&!value.trim())}>
        {busy?"처리 중…":qr?"QR 코드 만들기":pic?"이미지 변환":mode==="merge"?"PDF 합치기":mode==="split"?"페이지 추출":"PDF 만들기"}
      </button>
    </fieldset>
    {error&&<p role="alert">{error}</p>}
    {output&&url&&<div className="mp-result" role="status">
      {(qr||pic)&&<img src={url} alt="저장할 이미지"/>}
      <a download={name} href={url}><Download/> {ext.toUpperCase()} 다운로드 · {size(output.size)}</a>
    </div>}
  </form>
}
export default function Tools({app}:{app:AppInfo}){
  useEffect(()=>{const old=document.title;document.title=app.name+" · 미노팩";return ()=>{document.title=old}},[app]);
  return <div className="mp-tools" style={{"--app-color":app.color} as CSSProperties}>
    <header><a href="#/kit"><RiverMark/>미노팩</a><a href="#/apps"><ChevronLeft/>전체 앱</a></header>
    <section aria-label="간편 도구">
      <div className="mp-title"><span className="app-icon"><ToolIcon name={app.symbol!}/></span>
        <div><small>간편 도구</small><h1>{app.name}</h1></div></div>
      <p>{app.description}</p>
      {app.symbol==="text"?<TextTool/>:<Converter mode={app.symbol!}/>}
      <footer><LockKeyhole/> 입력한 내용과 파일은 이 기기에서만 처리해요.</footer>
    </section>
    <nav aria-label="다른 간편 도구">{apps.filter(a=>a.id.startsWith("tool-")&&a!==app).map(a=><a key={a.id} href={a.url}>{a.name}</a>)}</nav>
  </div>
}
