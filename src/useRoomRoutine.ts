import {useEffect,useState} from "react";
import {readLevels,readStudio,roomChoice,roomPeriod} from "./studioLevels.mjs";

type Room=ReturnType<typeof readStudio>;
type Finish=ReturnType<typeof readLevels>;
type Override={name:string;slot:string;values:Finish};

// Automatic changes are views over the manual room. Never overwrite it when a timer fires.
export function useRoomRoutine(base:Room,save:(next:Room)=>void,time:string,running:boolean){
  const {slot,preset}=roomChoice(base,time,running);
  const [timed,setTimed]=useState<Override>();
  const [focus,setFocus]=useState<Override>();
  const period=roomPeriod(time);
  useEffect(()=>setTimed(undefined),[period,base.routine[period]]);
  useEffect(()=>setFocus(undefined),[running,base.routine.focus]);
  const edit=slot==="focus"?focus:timed;
  const values=edit&&edit.name===preset?.name&&edit.slot===slot?edit.values:preset?.room;
  const view:Room=values?{...values,routine:base.routine,presets:base.presets}:base;
  const active=preset?(slot==="focus"?"집중":"시간대")+" · "+preset.name:"";
  function change(next:Room){
    if(next.presets!==base.presets){
      save(readStudio({...base,presets:next.presets}));
    }else if(preset){
      const set=slot==="focus"?setFocus:setTimed;
      set({slot,name:preset.name,values:readLevels(next)});
    }else save(next);
  }
  function assign(key:string,name:string){
    save(readStudio({...base,routine:{...base.routine,[key]:name}}));
  }
  return {view,active,assign,change};
}
