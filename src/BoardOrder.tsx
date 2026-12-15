import {useState,type PointerEvent} from "react";
import {ChevronUp,ChevronDown,GripVertical} from "lucide-react";

export function BoardOrder({title,items,save}:{
  title:string;items:string[];save:(items:string[])=>void
}){
  const [drag,setDrag]=useState<{name:string,target:number}|null>(null);
  if(items.length<2)return null;
  function move(name:string,index:number){
    if(index<0||index>=items.length||!items.includes(name)||name===items[index])return;
    const next=items.filter(x=>x!==name);
    next.splice(index,0,name);
    save(next);
  }
  function hover(e:PointerEvent<HTMLSpanElement>){
    const row=document.elementFromPoint(e.clientX,e.clientY)?.closest("li");
    const list=e.currentTarget.closest("ol");
    return row&&list&&row.parentElement===list?Array.from(list.children).indexOf(row):-1;
  }
  return <details>
    <summary>{title}</summary>
    <ol aria-label={title}>
      {items.map((name,i)=><li key={name} data-moving={drag?.name===name} data-target={drag?.target===i}>
        <span className="sort-handle"
          onPointerDown={e=>{
            if(!e.isPrimary||e.button!==0)return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setDrag({name,target:i});
          }}
          onPointerMove={e=>{
            if(drag?.name===name&&e.isPrimary)setDrag({name,target:hover(e)});
          }}
          onPointerUp={e=>{
            if(drag?.name===name&&e.isPrimary)move(name,hover(e));
            setDrag(null);
          }}
          onLostPointerCapture={()=>setDrag(null)}>
          <GripVertical/>{name}
        </span>
        <button disabled={!i} aria-label={name+" 위로"} onClick={()=>move(name,i-1)}><ChevronUp/></button>
        <button disabled={i===items.length-1} aria-label={name+" 아래로"} onClick={()=>move(name,i+1)}><ChevronDown/></button>
      </li>)}
    </ol>
  </details>
}
