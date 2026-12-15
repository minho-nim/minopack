export const choices={
  start:["홈","대시보드","작업실"],
  size:["보통","작게","크게"],
  align:["가운데","왼쪽","오른쪽"],
  placement:["아래","중간","위"]
};
export function homeOptions(value){
  function pick(k){return choices[k].includes(value?.[k])?value[k]:choices[k][0]}
  return {start:pick("start"),size:pick("size"),align:pick("align"),placement:pick("placement")};
}
export function monthGrid(date,offset){
  const local=new Date(date+9*3600000);
  const month=new Date(Date.UTC(local.getUTCFullYear(),local.getUTCMonth()+offset,1));
  const year=month.getUTCFullYear(),index=month.getUTCMonth();
  const count=new Date(Date.UTC(year,index+1,0)).getUTCDate();
  return {year,month:index+1,first:month.getUTCDay(),count,today:offset===0?local.getUTCDate():0};
}
export function nextHours(hourly,now){
  if(!Array.isArray(hourly?.time))return [];
  return hourly.time.flatMap((stamp,i)=>{
    if(typeof stamp!=="string")return [];
    const temp=hourly.temperature_2m?.[i],code=hourly.weather_code?.[i];
    const time=Date.parse(stamp+"+09:00");
    return time>now&&Number.isFinite(code)&&Number.isFinite(temp)?
      [{time,label:stamp.slice(11,13)+"시",code,temp:Math.round(temp)}]:[];
  }).slice(0,6);
}
