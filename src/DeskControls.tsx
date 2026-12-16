import {useEffect,useState,type CSSProperties,type RefObject} from "react";
import {X,LampDesk,Smartphone} from "lucide-react";

type Props={
  studio:RefObject<HTMLElement|null>;brightness:number;angle:number;kelvin:number;
  update:(key:"lamp"|"angle"|"kelvin",value:number)=>void;
  quiet:boolean;
};

export function DeskControls({studio,brightness,angle,kelvin,update,quiet}:Props){
  const [tilt,setTilt]=useState(false);
  const [notice,message]=useState("");
  const [reduced,reduce]=useState(()=>matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(()=>{
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    const sync=()=>reduce(media.matches);
    media.addEventListener("change",sync);
    return ()=>media.removeEventListener("change",sync);
  },[]);
  const enabled=!quiet&&!reduced;
  useEffect(()=>{
    const node=studio.current!;
    if(!enabled)return;
    let zero:number|undefined,frame=0;
    const move=(value:number)=>{
      if(!node.hasAttribute("data-active")||node.querySelector("[data-dragging=true]"))return;
      cancelAnimationFrame(frame);
      frame=requestAnimationFrame(()=>node.style.setProperty("--view-x",Math.min(1,Math.max(-1,value)).toFixed(3)));
    };
    const mouse=(e:PointerEvent)=>{if(e.pointerType==="mouse"&&!e.buttons)move(1-2*e.clientX/innerWidth)};
    const orient=(e:DeviceOrientationEvent)=>{
      if(e.gamma===null||!node.hasAttribute("data-active"))return;
      zero??=e.gamma;
      move((zero-e.gamma)/18);
    };
    const reset=()=>{zero=undefined;move(0)};
    node.addEventListener("pointermove",mouse);
    node.addEventListener("pointerleave",reset);
    const timeout=tilt?window.setTimeout(()=>{
      if(zero===undefined){
        setTilt(false);message("기울기 신호가 없어 시점 이동을 껐어요.");
      }
    },3500):undefined;
    if(tilt)window.addEventListener("deviceorientation",orient);
    return ()=>{
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      node.removeEventListener("pointermove",mouse);
      node.removeEventListener("pointerleave",reset);
      window.removeEventListener("deviceorientation",orient);
      node.style.removeProperty("--view-x");
    };
  },[studio,enabled,tilt]);
  async function toggle(){
    message("");
    if(tilt){setTilt(false);return}
    try{
      const orientation=window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {requestPermission?:()=>Promise<string>};
      if(!orientation||(orientation.requestPermission&&await orientation.requestPermission()!=="granted")){
        message("이 기기에서 기울기 센서를 사용할 수 없어요.");return;
      }
      setTilt(true);
    }catch{message("기울기 센서 접근이 허용되지 않았어요.")}
  }
  return <section id="desk-light" popover="auto" aria-label="작업실 조절">
    <header><LampDesk size={19}/>스탠드<button aria-label="조절 닫기" popoverTarget="desk-light" popoverTargetAction="hide"><X size={18}/></button></header>
    {([
      ["lamp","밝기",brightness,0,100,5,"%"],
      ["angle","빛 방향",angle,-30,30,1,"°"],
      ["kelvin","색온도",kelvin,2700,6000,100," K"]
    ] as const).map(([key,title,value,min,max,step,unit])=>
      <label key={key}>{title}<output>{value}{unit}</output>
        <input aria-label={title} type="range" min={min} max={max} step={step} value={value}
          style={{"--fill":100*(value-min)/(max-min)+"%"} as CSSProperties}
          aria-valuetext={value+unit} onChange={e=>{
            if(key!=="lamp"&&!brightness)update("lamp",50);
            update(key,e.currentTarget.valueAsNumber);
          }}/>
      </label>)}
    <footer><button onClick={()=>update("lamp",brightness?0:50)}>{brightness?"끄기":"켜기"}</button>
      <button onClick={()=>{update("angle",0);update("kelvin",3200)}}>방향·색 초기화</button>
    </footer>
    {enabled&&<button className="tilt" aria-pressed={tilt} onClick={toggle}><Smartphone size={16}/>기울기에 따라 시점 이동<span>{tilt?"켬":"끔"}</span></button>}
    {notice&&<small role="status">{notice}</small>}
  </section>;
}
