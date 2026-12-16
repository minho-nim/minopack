import {useId} from "react";

export function RiverArch(){
  const id=useId();
  return <svg aria-hidden="true" viewBox="0 0 120 144" fill="none">
    <defs>
    <clipPath id={id+"arch"}>
    <path d="M5 139V59a55 55 0 0 1 110 0v80Z"/>
    </clipPath>
    <linearGradient id={id+"sky"} x2="0" y2="1">
    <stop stopColor="#637d9b"/>
    <stop offset=".67" stopColor="#ffbf90"/>
    <stop offset="1" stopColor="#efac79"/>
    </linearGradient>
    </defs>
<g clipPath={"url(#"+id+"arch)"}>
    <path fill={"url(#"+id+"sky)"} d="M0 0h120v144H0z"/>
    <circle cx="44" cy="66" r="19" fill="#ffe8b2"/>
    <path fill="#62788a" d="M0 84q16-14 42 0t44-3l35-18v51H0"/>
    <path fill="#315165" d="M0 73Q38 88 53 87T120 80v28H0"/>
    <path fill="#759b9e" d="M0 99h120v45H0z"/>
    <path stroke="#ffdeb0" strokeWidth="2" d="M30 102h27m-24 5h15m-19 6h26m-17 6h18m-35 8h29m-15 7h12"/>
    <path stroke="#384f65" d="M65 40l4 2 4-4m4 11 3 2 4-4"/>
    </g>
    </svg>;
}
