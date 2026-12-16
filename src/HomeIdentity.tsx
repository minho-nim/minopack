// Alternate designs are available only on the dev server and in design builds.
const requested = (import.meta.env.DEV || import.meta.env.MODE === "design")
  ? new URLSearchParams(location.search).get("concept") : null;
export const concept = requested && ["glass", "studio", "mino"].includes(requested)
  ? requested : "river";
document.documentElement.dataset.concept = concept;

export function RiverMark(){
  return <svg className="river-mark" viewBox="0 0 44 32" fill="none" aria-hidden="true">
    <path className="river-moon" d="M28 3a9 9 0 1 0 4 11A10 10 0 0 1 28 3Z" fill="#ffe2ac"/>
    <path className="river-sun" d="M13 14a10 10 0 1 1 19 1c-6 1-12-4-19-1Z" fill="var(--sun,#ffb17d)"/>
    <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round">
      <path d="M2 19Q11 14 21 18T42 17"/>
      <path d="M6 25Q13 22 21 25T38 24"/>
    </g>
  </svg>
}

// Single-stroke numerals, with the same round terminals as the river symbol.
const glyphs=[
 "M21 3Q39 3 39 24V46Q39 67 21 67T3 46V24Q3 3 21 3Z",
 "M7 15 24 3V67",
 "M4 18C7 -5 41 -1 38 20C37 29 30 36 23 44L3 66H40",
 "M5 4H37L17 31C46 26 48 67 21 67Q9 67 3 56",
 "M32 67V3L2 48H41",
 "M37 4H8L5 32C23 20 39 30 39 47C39 69 13 74 3 57",
 "M33 5C13 -4 3 19 3 43V48C3 73 39 74 39 48C39 23 5 23 3 45",
 "M3 4H39L12 67",
 "M21 33C-1 33 -1 3 21 3S43 33 21 33C-4 33 -4 67 21 67S46 33 21 33Z",
 "M9 65C29 74 39 51 39 27V22C39 -3 3 -4 3 22C3 47 37 47 39 25"
];
export function IdentityTime({time}:{time:string}){
  const [hour,minute]=time.split(":").map(Number);
  if(concept==="studio")return <>
    <svg className="desk-dial" viewBox="-50 -50 100 100" aria-hidden="true">
      <circle r="47" fill="#fff6df" stroke="#ab6d3d" strokeWidth="2"/>
      <circle r="44" fill="none" stroke="#cb995c" strokeWidth=".65"/>
      {Array.from({length:60},(_,i)=><path key={i} d={i%5?"M0 -40v2":"M0 -40v6"}
        transform={`rotate(${i*6})`} stroke="#61442c" strokeWidth={i%5?.7:1.9}/>)}
      <path d="M0 5V-22" stroke="#37352f" strokeLinecap="round" strokeWidth="4" transform={`rotate(${hour*30+minute*.5})`}/>
      <path d="M0 6V-32" stroke="#99542c" strokeLinecap="round" strokeWidth="2.4" transform={`rotate(${minute*6})`}/>
      <circle r="3.4" fill="#d58c48"/>
    </svg>{time}
  </>;
  if(concept==="river")return <>{time}</>;
  return <svg className="river-time" viewBox="0 0 218 70" fill="none" aria-hidden="true">
    {[0,1,3,4].map((index,i)=><path key={index} d={glyphs[Number(time[index])]}
      transform={`translate(${[0,48,128,176][i]})`} stroke="currentColor" strokeLinecap="round" strokeLinejoin="round"/>)}
    <circle cx="109" cy="23" r="3.3" fill="currentColor"/>
    <circle cx="109" cy="47" r="3.3" fill="var(--sun)"/>
  </svg>;
}
