import {useId} from "react";

export function MonitorWallpaper({night}:{night:boolean}){
  const id=useId();
  return <svg aria-hidden="true" viewBox="0 0 400 200" preserveAspectRatio="none">
    <defs>
      <linearGradient id={id+"sky"} x2="0" y2="1">
        <stop stopColor="var(--zenith)"/>
        <stop offset=".72" stopColor="var(--haze)"/>
        <stop offset="1" stopColor="var(--rim)"/>
      </linearGradient>
      <linearGradient id={id+"river"} x2="0" y2="1">
        <stop stopColor="var(--water)"/>
        <stop offset="1" stopColor="#122940"/>
      </linearGradient>
    </defs>
    <path fill={"url(#"+id+"sky)"} d="M0 0H400V120H0Z"/>
    {night ? <g fill="#fff9cd">
      <circle cx="42" cy="45" r="1.3"/><circle cx="168" cy="28" r="1"/>
      <circle cx="256" cy="52" r="1.4"/><circle cx="349" cy="22" r="1.1"/>
      <circle cx="218" cy="64" r=".9"/>
    </g> : <path fill="#fff2cc" opacity=".4" d="M0 61l62-4 33 3Zm126 13 61-6 39 3Zm96-40 42-2 17 1Z"/>}
    <circle cx="112" cy="68" r={night?15:22} fill="#fff2c8"/>
    <path fill="var(--ridge)" d="M0 71Q37 80 71 99L128 92Q151 77 174 85L215 99L260 82L370 75L400 62V120H0Z"/>
    <g fill="var(--hill)">
      <path d="M0 82Q50 87 75 101T202 98C246 91 261 68 292 68S346 101 400 81V119H0Z"/>
      <path d="M287 70l3-23h-3l-1-7h5l1-22 1 22h5l-1 7h-3l3 23Z"/>
      <path d="M312 76l2-29 2 29Z"/>
    </g>
    <path fill="#18324b" d="M0 98h16V82h9v18h6V74h10v23h6V87h6v17h24v5h45v-6h7v-4h9v8h34V94h11v8h3v-5h5v10h23v-9h8v-6h7v9h19v-5h10v7h25v-4h7v6h28V91h8v8h6V87h7v15h17V91h11V74h6v20h10V84h17v40H0Z"/>
    <path stroke="#ffdc9a" strokeWidth="2" strokeDasharray="3 6 1 9 4 12" d="M0 110H400M16 104H65M285 106H393"/>
    <path fill={"url(#"+id+"river)"} d="M0 115H400V200H0Z"/>
    <path stroke="#ffe3ac" opacity=".77" strokeWidth="2" strokeLinecap="round" d="M94 118h33m-28 4h19m-8 4h24m-45 5h26m-13 6h20m-36 6h13m193-23h10m-7 5h11m35 6h7m-302-9h18m-42 21h14"/>
  </svg>;
}
