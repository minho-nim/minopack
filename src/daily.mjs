import {seoulDay} from "./season.mjs";

export const preference="minopack:daily:v1";
export const storageKeys={valumin:"worthit:v1:items",nutrifit:"nutrifit_food_logs_v1"};
export const today=()=>new Date(seoulDay(Date.now())*86400000).toISOString().slice(0,10);

export function summarize(id, rows, day){
  if(!Array.isArray(rows)) throw Error("invalid records");
  let count=0,total=0;
  for(const r of rows){
    if(!r || typeof r.id!=="string") throw Error("invalid record");
    if(id==="musclemap"){
      if(!r.isCompleted)continue;
      const start=Date.parse(r.startTime);
      if(!Number.isFinite(start))throw Error("invalid date");
      if(seoulDay(start)!==Date.parse(day)/86400000)continue;
      const duration=Date.parse(r.endTime)-start;
      if(duration>=0)total+=duration/60000;
    }else{
      const food=id==="nutrifit";
      if(food?/^log-(today|past)-\d+$/.test(r.id):r.id.startsWith("sample-item-"))continue;
      if((food?r.consumedDate:r.purchaseDate)!==day)continue;
      const n=food?r.calories:r.purchasePrice;
      if(!Number.isFinite(n)||n<0)throw Error("invalid amount");
      total+=n;
    }
    count++;
  }
  return count?{count,total:Math.round(total)}:null;
}

// Do not initialize an absent database or upgrade the source application's schema.
async function sessions(day){
  if(indexedDB.databases && !(await indexedDB.databases()).some(d=>d.name==="MuscleMapDB"))return [];
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open("MuscleMapDB");
    request.onupgradeneeded=()=>{request.transaction?.abort();resolve([])};
    request.onerror=request.onblocked=()=>reject(Error("database unavailable"));
    request.onsuccess=()=>{
      const db=request.result;
      try{
        const store=db.transaction("sessions","readonly").objectStore("sessions");
        const start=Date.parse(day+"T00:00:00+09:00");
        const range=IDBKeyRange.bound(new Date(start).toISOString(),new Date(start+86400000).toISOString(),false,true);
        const query=store.index("startTime").getAll(range);
        query.onsuccess=()=>resolve(query.result);
        query.onerror=()=>reject(query.error);
      }catch(error){reject(error)}finally{db.close()}
    };
  });
}

export async function readSummary(id,day){
  const rows=id==="musclemap"?await sessions(day):JSON.parse(localStorage.getItem(storageKeys[id])??"[]");
  return summarize(id,rows,day);
}
