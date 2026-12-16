export const clampLevel = value => Math.round(Math.max(0,Math.min(100,value)));
export const finishes = {
  mug:["블루","세이지","벽돌색"],
  shade:["클래식","포레스트","차콜"],
  wood:["오크","월넛","자작나무"],
  screen:["노을","새벽","밤","자동"],
  prop:["없음","책갈피","클립"]
};
export function readLevels(raw) {
  const safe = value => Number.isFinite(value) ? clampLevel(value) : 0;
  return {lamp:safe(raw?.lamp),curtain:safe(raw?.curtain),
    ...(finishes.mug.includes(raw?.mug)?{mug:String(raw.mug)}:{}),
    ...(finishes.shade.includes(raw?.shade)?{shade:String(raw.shade)}:{}),
    ...(finishes.wood.includes(raw?.wood)?{wood:String(raw.wood)}:{}),
    ...(finishes.screen.includes(raw?.screen)?{screen:String(raw.screen)}:{}),
    ...(finishes.prop.includes(raw?.prop)?{prop:String(raw.prop)}:{}),
    ...(Number.isFinite(raw?.angle)?{angle:Math.max(-30,Math.min(30,Math.round(raw.angle)))}:{}),
    ...(Number.isFinite(raw?.kelvin)?{kelvin:Math.max(2700,Math.min(6000,Math.round(raw.kelvin)))}:{})};
}
export function stepLevel(level,key) {
  switch(key){
    case "ArrowUp": case "ArrowRight": return clampLevel(level+5);
    case "ArrowDown": case "ArrowLeft": return clampLevel(level-5);
    case "Home": return 0;
    case "End": return 100;
    default: return level;
  }
}

// Sample the lower fabric where it intercepts light above the desktop.
export function deskLight(seams,width,height){
  let coverage=0,fold=0,weight=0;
  for(let i=5;i<=16;i++){
    const w=i*i;
    coverage+=w*(1-seams[0][i].x/width);
    let depth=0;
    for(const line of seams){
      const p=line[i];
      depth+=Math.abs(p.z-p.restZ)/height+p.gather*.1;
    }
    fold+=w*depth/seams.length;
    weight+=w;
  }
  const closed=Math.max(0,Math.min(1,(coverage/weight-.16)/.78));
  return {closed,fold:Math.min(1,fold/weight*10)};
}

export const presetLimit=6;
export function readStudio(raw) {
  /** @type {{name:string,room:ReturnType<typeof readLevels>}[]} */
  const presets=[];
  if(Array.isArray(raw?.presets)){
    for(const item of raw.presets.slice(0,presetLimit)){
      const name=typeof item?.name==="string"?item.name.trim():"";
      if(!name||name.length>18||presets.some(p=>p.name===name))continue;
      if(!Number.isFinite(item.room?.lamp)||!Number.isFinite(item.room?.curtain))continue;
      presets.push({name,room:readLevels(item.room)});
    }
  }
  /** @type {Record<string,string>} */
  const routine={};
  for(const slot of ["day","evening","late","focus"]){
    const name=raw?.routine?.[slot];
    if(presets.some(p=>p.name===name))routine[slot]=name;
  }
  return {...readLevels(raw),presets,routine};
}

export function wallpaper(screen,phase){
  if(screen!=="자동")return screen??"노을";
  return phase==="night"?"밤":phase==="sunset"||phase==="afternoon"?"노을":"새벽";
}

export const periods=[
  {id:"day",label:"아침·낮",hours:"06–18시"},
  {id:"evening",label:"저녁",hours:"18–23시"},
  {id:"late",label:"심야",hours:"23–06시"}
];

export function roomPeriod(time){
  const hour=Number(time.split(":")[0]);
  return hour>=6&&hour<18?"day":hour>=18&&hour<23?"evening":"late";
}

export function roomChoice(studio,time,running){
  const scheduled=roomPeriod(time);
  const slot=running&&studio.routine.focus?"focus":scheduled;
  const preset=studio.presets.find(p=>p.name===studio.routine[slot]);
  return {slot,preset};
}
