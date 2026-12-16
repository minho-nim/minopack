import {useEffect,useState,type RefObject} from "react";
import {Pause,Play,X} from "lucide-react";

function passingTrain(){
  let level=0;
  for(const train of document.querySelectorAll(".commuter")){
    const motion=train.getAnimations().find(a=>a instanceof CSSAnimation&&a.animationName==="crossing");
    if(motion?.playState!=="running")continue;
    const p=Number(motion.effect?.getComputedTiming().progress);
    if(p<=0||p>=.32)continue;
    const box=train.getBoundingClientRect();
    if(box.right<=0||box.left>=innerWidth||!box.width)continue;
    level=Math.max(level,Math.min(p/.19,(.32-p)/.11,1)*Number(getComputedStyle(train).opacity));
  }
  return level;
}

// Independent, seamless noise loops. Wheel beats repeat in pairs across the rail joints.
function voice(ctx:AudioContext,index:number){
  const rate=ctx.sampleRate;
  const data=ctx.createBuffer(1,rate*[8,11,6,14][index],rate);
  const samples=data.getChannelData(0);
  let drop=0;
  for(let i=0;i<samples.length;i++){
    const t=i/rate;
    let envelope=1;
    if(index===0){
      if(Math.random()<75/rate)drop=Math.random()*.65;
      drop*=Math.exp(-190/rate);
      envelope=.23+drop;
    }else if(index===1){
      envelope=.66+.22*Math.sin(2*Math.PI*t/11)+.12*Math.sin(6*Math.PI*t/11);
    }else if(index===3){
      const pass=Math.sin(Math.PI*t/14)**8;
      envelope=.35+.55*pass+.1*Math.sin(2*Math.PI*t/7);
    }else{
      const beat=t%0.5;
      envelope=.4+.6*Math.exp(-34*beat)+.45*Math.exp(-34*((beat+.36)%.5));
    }
    samples[i]=(Math.random()*2-1)*envelope;
  }
  const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
  source.buffer=data;
  source.loop=true;
  filter.type=index===0?"bandpass":"lowpass";
  filter.frequency.value=[2200,420,235,660][index];
  filter.Q.value=index===2?4:.3;
  gain.gain.value=0;
  source.connect(filter).connect(gain).connect(ctx.destination);
  source.start();
  return gain.gain;
}

type Props={time:string;curtain:number;dialog:RefObject<HTMLDialogElement|null>;kind:string;strength:number;wind:number;
  playing:boolean;setPlaying:(v:boolean)=>void};
export function Ambience({time,curtain,dialog,kind,strength,wind,playing,setPlaying}:Props){
  const [levels,setLevels]=useState([45,40,45,26]);
  const [engine,setEngine]=useState<{ctx:AudioContext;voices:AudioParam[]}>();
  const [failed,fail]=useState(false);
  const wet=kind==="비"||kind==="뇌우";
  const hour=Number(time.split(":")[0]);
  const rush=(hour>=6&&hour<9)||(hour>=17&&hour<20);
  const cityLevel=(hour<6||hour>=23 ? .16 : rush ? .85 : .48)*(1-curtain*.005);
  function toggle(){
    if(playing){setPlaying(false);return}
    let ctx:AudioContext|undefined;
    try{
      ctx=new AudioContext();
      const voices=[0,1,2,3].map(i=>voice(ctx!,i));
      setEngine({ctx,voices});
      fail(false);
      setPlaying(true);
    }catch{
      void ctx?.close();
      fail(true);
    }
  }
  useEffect(()=>{
    if(!engine)return;
    if(!playing){setEngine(undefined);return}
    const {ctx}=engine;
    function sync(){
      const result=document.hidden?ctx.suspend():ctx.resume();
      result.catch(()=>{if(ctx.state!=="closed"){fail(true);setPlaying(false)}});
    }
    sync();
    document.addEventListener("visibilitychange",sync);
    return ()=>{
      document.removeEventListener("visibilitychange",sync);
      void ctx.close();
    };
  },[engine,playing,setPlaying]);
  useEffect(()=>{
    if(!engine||!playing)return;
    const {ctx,voices}=engine;
    const target=(i:number,level:number)=>voices[i].setTargetAtTime(level*levels[i]*.003,ctx.currentTime,.16);
    target(0,wet ? .35+strength*.65 : 0);
    target(1,.2+.8*wind);
    target(3,cityLevel);
    let timer=0,previous=-1;
    function sample(){
      clearTimeout(timer);
      if(document.hidden)return;
      const train=levels[2]?passingTrain():0;
      if(previous!==train)target(2,train);
      previous=train;
      if(levels[2])timer=window.setTimeout(sample,train>0?300:850);
    }
    document.addEventListener("visibilitychange",sample);
    sample();
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener("visibilitychange",sample);
    };
  },[engine,playing,levels,wet,strength,wind,cityLevel]);
  return <dialog ref={dialog} className="decor sound-room" aria-label="공간 소리"
    onClose={()=>document.querySelector<HTMLButtonElement>("#studio .room-heading button:last-child")?.focus()}
    onClick={e=>{if(e.target===e.currentTarget)dialog.current?.close()}}>

    <article>
      <div><strong>한강의 소리</strong><button aria-label="공간 소리 닫기" onClick={()=>dialog.current?.close()}><X/></button></div>
      <p>서울 · {kind}　{wet?"강수량에 맞춰 빗소리가 달라져요.":"비가 올 때만 빗소리가 들려요."}</p>
      {["빗소리","강바람","기차","도시"].map((name,i)=><label key={name}>
        {name}<input type="range" aria-label={name} min="0" max="100" value={levels[i]}
          onChange={e=>setLevels(levels.map((v,n)=>n===i?Number(e.target.value):v))}/>
        <span>{levels[i]}%</span>
      </label>)}
      <small>열차가 지날 때 기차 소리가 들려요. 도시 소리는 밤이나 커튼을 닫으면 잦아들어요.</small>
      {failed&&<p role="alert">소리를 켤 수 없어요. 브라우저의 소리 설정을 확인해 주세요.</p>}
      <button className="sound-toggle" onClick={toggle}>{playing?<><Pause/>소리 끄기</>:<><Play/>소리 켜기</>}</button>
    </article>
  </dialog>;
}
