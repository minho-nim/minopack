import {useRef} from "react";
import {ChevronUp,ChevronDown,GripVertical} from "lucide-react";

export function BoardOrder({title,items,save}:{
  title:string;items:string[];save:(items:string[])=>void
}){
  const drag=useRef<string|null>(null);
  if(items.length<2)return null;
  function move(name:string,index:number){
    if(index<0||index>=items.length||!items.includes(name))return;
    const next=items.filter(x=>x!==name);
    next.splice(index,0,name);
    save(next);
  }
  return <details>
    <summary>{title}</summary>
    <ol aria-label={title}>
      {items.map((name,i)=><li key={name} draggable
        onDragStart={e=>{drag.current=name;e.dataTransfer.setData("text/plain",name)}}
        onDragEnd={()=>{drag.current=null}}
        onDragOver={e=>{if(drag.current)e.preventDefault()}}
        onDrop={e=>{
          e.preventDefault();
          if(drag.current)move(drag.current,i);
          drag.current=null;
        }}>
        <GripVertical/>{name}
        <button disabled={!i} aria-label={name+" 위로"} onClick={()=>move(name,i-1)}><ChevronUp/></button>
        <button disabled={i===items.length-1} aria-label={name+" 아래로"} onClick={()=>move(name,i+1)}><ChevronDown/></button>
      </li>)}
    </ol>
  </details>
}
