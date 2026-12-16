// Day in the Seoul calendar, constant across minute ticks.
export function seoulDay(epoch) {
  return Math.floor((epoch + 9 * 3600000) / 86400000);
}

export function foliage(day) {
  const d = new Date(day * 86400000);
  const month = d.getUTCMonth();
  const days = new Date(Date.UTC(d.getUTCFullYear(),month+1,0)).getUTCDate();
  const f = month + (d.getUTCDate()-1)/days;
  // Red, green, blue offsets and loss of saturation at the seasonal peaks.
  const stops = [
    [0,22,-8,-8,.77], [2,22,-8,-8,.77], [3.5,15,13,-6,.06],
    [5.5,-9,-2,-8,0], [8,-9,-2,-8,0], [9,7,1,-9,.04],
    [9.95,64,-12,-30,.18], [10.55,47,-13,-22,.42], [11.45,22,-8,-8,.77],
    [12,22,-8,-8,.77]
  ];
  const i=stops.findIndex(s=>s[0]>f);
  const a=stops[i-1], b=stops[i];
  const t=(f-a[0])/(b[0]-a[0]);
  return a.slice(1).map((v,j)=>v+(b[j+1]-v)*t*t*(3-2*t));
}

// Calendar anchors in Seoul. Mix only neighbouring plates during transitions.
export function seasonLayers(day) {
  const date = new Date(day * 86400000);
  const m = date.getUTCMonth();
  const days = new Date(Date.UTC(date.getUTCFullYear(),m+1,0)).getUTCDate();
  const month = m+(date.getUTCDate()-1)/days;
  const stops = [
    [2.35,3.1,"winter","spring"], [3.52,4.3,"spring","seoul"],
    [8.65,9.75,"seoul","autumn"], [10.38,11.15,"autumn","winter"]
  ];
  for (const [start,end,from,to] of stops) {
    if (month <= start) return [{name:from,opacity:1}];
    if (month < end) {
      const t=(month-start)/(end-start);
      return [{name:from,opacity:1},{name:to,opacity:t*t*(3-2*t)}];
    }
  }
  return [{name:"winter",opacity:1}];
}

// A short bloom around early April. The manual spring preset uses April 14.
export function blossom(day) {
  const year = new Date(day*86400000).getUTCFullYear();
  const distance = Math.abs(day - Date.UTC(year,3,8)/86400000);
  const t = Math.max(0,1-distance/15);
  return t*t*(3-2*t);
}

// Smooth weights for the park details. Keep falling leaves inside the colour season.
export function parkSeason(day,snow){
  const year=new Date(day*86400000).getUTCFullYear();
  function peak(month,date,radius){
    const t=Math.max(0,1-Math.abs(day-Date.UTC(year,month-1,date)/86400000)/radius);
    return t*t*(3-2*t);
  }
  return {petals:snow?0:blossom(day),canopy:snow?0:peak(7,16,86),
    maple:snow?0:peak(11,3,26)};
}
