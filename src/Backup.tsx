import {boardOrder,cardStyle} from "./state.mjs";
import {useLayoutEffect,useRef,useState} from "react";
import {Download,Upload,Undo2} from "lucide-react";
import {apps} from "./data";
import type {Kit} from "./main";
import type {Scenery} from "./Scenery";
import type {originalPanel} from "./Panel";
import {snapshot,entries,parseBackup,replaceSettings,limit,sizeError} from "./backup.mjs";
import "./backup.css";

type Settings={kit:Kit;view:"grid"|"list";panel:typeof originalPanel;scene:Scenery};
type BackupData={version:1;kit:Kit}|(Settings & {version:2;studio:{lamp:number;curtain:number;presets?:unknown[]};note?:string});
type History={settings:Settings;previous:[string,string|null][];full:boolean};
const ids=apps.map(a=>a.id);

function Summary({data}:{data:BackupData}){
  const {kit}=data;
  const names=kit.pinned.map(id=>apps.find(a=>a.id===id)?.name);
  return <dl>
    <dt>즐겨찾기</dt><dd>{names.join(" · ")||"없음"}</dd>
    <dt>최근 실행</dt><dd>{kit.recent.length}개</dd>
    <dt>테마</dt><dd>{kit.theme==="system"?"기기 설정":kit.theme==="light"?"밝게":"어둡게"}</dd>
    {kit.home&&<><dt>홈</dt><dd>{kit.home.start} 시작 · 시계 {kit.home.size} / {kit.home.align} · 내 앱 {kit.home.placement}</dd></>}
    {kit.board&&<><dt>대시보드</dt><dd>{kit.board.compact?"작은 카드":"기본 카드"}<br/>{boardOrder(kit.board).map(name=>{
      const card=cardStyle(kit.board,name);
      return <div key={name}>{name} · {card.hidden?"숨김":card.size+" / "+card.info}</div>;
    })}</dd></>}
    {data.version===2&&<>
      <dt>전체 앱</dt><dd>{data.view==="grid"?"격자":"목록"}</dd>
      <dt>패널</dt><dd>{data.panel.auto?"자동":data.panel.dark?"어둡게":"밝게"} · 불투명도 {data.panel.opacity}% · 흐림 {data.panel.blur}px · 배경 어둡기 {data.panel.dim}%</dd>
      <dt>서울 배경</dt><dd>시간 {data.scene.time} · 계절 {data.scene.season} · 날씨 {data.scene.weather}<br/>밝기 {data.scene.brightness}%</dd>
      <dt>움직임</dt><dd>{data.scene.motion==="auto"?"기본":data.scene.motion==="calm"?"잔잔하게":"정지"} · 저전력 {data.scene.power?"켬":"끔"}<br/>
        {[data.scene.train&&"기차",data.scene.cars&&"자동차",data.scene.ferry&&"유람선",data.scene.aircraft&&"비행기"].filter(Boolean).join(" · ")||"교통수단 숨김"}</dd>
      <dt>작업실</dt><dd>조명 {data.studio.lamp}% · 커튼 닫힘 {data.studio.curtain}% · 프리셋 {data.studio.presets?.length??0}개</dd>
    </>}
  </dl>
}

export function Backup({settings,apply}:{settings:Settings;apply:(s:Settings,full:boolean)=>void}){
  const input=useRef<HTMLInputElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const [include,setInclude]=useState(false);
  const [overwrite,setOverwrite]=useState(false);
  const [preview,show]=useState<BackupData|null>(null);
  const [undo,remember]=useState<History|null>(null);
  const [message,tell]=useState("");
  const [error,fail]=useState("");
  useLayoutEffect(()=>{
    if(preview)dialog.current?.showModal();
    else dialog.current?.close();
  },[preview]);

  function download(){
    fail("");tell("");
    try{
      const data=snapshot(settings,localStorage,include);
      const file=new Blob([JSON.stringify(data,null,2)],{type:"application/json"});
      if(file.size>limit){fail("백업이 1MB를 넘어요. 메모를 제외하거나 내용을 줄여 주세요.");return}
      const a=document.createElement("a");
      const url=URL.createObjectURL(file);
      a.href=url;
      a.download="minopack-settings.json";
      a.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      tell(data.note!==undefined?"작업실 메모를 포함해 백업을 내보냈어요.":"메모 없이 설정을 내보냈어요.");
      setInclude(false);
    }catch{fail("백업을 만들 수 없어요. 브라우저의 저장 권한과 작업실 설정을 확인해 주세요.")}
  }
  async function inspect(file?:File){
    if(!file)return;
    fail("");tell("");setOverwrite(false);
    if(file.size>limit){fail(sizeError);return}
    try{
      const data=parseBackup(JSON.parse(await file.text()),ids) as BackupData;
      show(data);
    }catch(e){fail(e instanceof Error && e.name==="Error"?e.message:"파일을 읽을 수 없어요. 미노팩 JSON 백업을 선택해 주세요.")}
  }
  function restore(){
    if(!preview)return;
    const full=preview.version===2;
    const kit={...preview.kit,
      home:preview.kit.home??settings.kit.home,
      board:preview.kit.board??settings.kit.board};
    const next=preview.version===2?{kit,view:preview.view,panel:preview.panel,scene:preview.scene}:{...settings,kit};
    try{
      const previous=replaceSettings(localStorage,entries({...preview,kit},overwrite));
      remember({previous,settings,full});
      apply(next,full);
      tell(overwrite?"설정과 작업실 메모를 복원했어요.":"설정을 복원했어요. 기존 메모는 그대로예요.");
      show(null);
    }catch(e){fail(e instanceof Error && e.name==="Error"?e.message:"기기 저장 권한을 확인해 주세요.")}
  }
  function revert(){
    if(!undo)return;
    try{
      replaceSettings(localStorage,undo.previous);
      apply(undo.settings,undo.full);
      remember(null);fail("");tell("복원 직전으로 되돌렸어요.");
    }catch{fail("되돌리지 못했어요. 저장 공간과 권한을 확인한 뒤 다시 시도해 주세요.")}
  }
  return <section className="settings-section backup">
    <h2>설정 백업과 복원</h2>
    <p>앱 배치와 최근 실행, 테마, 패널, 서울 배경, 작업실 설정을 파일로 옮겨요. 각 앱 안의 기록은 제외돼요.</p>
    <label><input type="checkbox" checked={include} onChange={e=>setInclude(e.target.checked)}/>작업실 메모와 손글씨도 포함</label>
    {include&&<p>파일을 열면 메모를 읽을 수 있어요. 개인 정보에 주의해 주세요.</p>}
    <div className="setting-buttons">
      <button className="button" onClick={download}><Download/>백업 저장</button>
      <button className="button" onClick={()=>input.current?.click()}><Upload/>백업 복원</button>
      <input hidden ref={input} type="file" accept="application/json,.json"
        onChange={e=>{void inspect(e.target.files?.[0]);e.target.value=""}}/>
    </div>
    <p role="status">{message}</p>
    {!preview&&error&&<p role="alert">{error}</p>}
    {undo&&<div className="backup-undo">
      <p>설정 화면을 나가기 전까지 마지막 복원을 되돌릴 수 있어요. 복원 후 수정한 항목도 이전 값으로 돌아가요.</p>
      <button className="button" onClick={revert}><Undo2/>복원 되돌리기</button>
    </div>}
    <dialog className="restore-sheet" ref={dialog} aria-labelledby="restore-title"
      onCancel={()=>{show(null);fail("")}}>
      <h2 id="restore-title">복원 미리보기</h2>
      {preview&&<>
        <p>{preview.version===1?"이전 형식의 백업이에요. 파일에 있는 앱 구성과 테마만 바꿔요.":"이 기기의 설정을 아래 내용으로 바꿔요."}</p>
        <Summary data={preview}/>
        {preview.version===2&&preview.note!==undefined?
          <label><input type="checkbox" checked={overwrite} onChange={e=>setOverwrite(e.target.checked)}/>기존 메모를 백업 메모로 교체 ({preview.note.length.toLocaleString("ko")}자)</label>:
          <p>작업실 메모는 그대로 유지해요.</p>}
        {error&&<p role="alert">{error}</p>}
        <footer>
          <button className="button" autoFocus onClick={()=>{show(null);fail("")}}>취소</button>
          <button className="button primary" onClick={restore}>복원하기</button>
        </footer>
      </>}
    </dialog>
  </section>
}
