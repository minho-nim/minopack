// Coordinates use the painted desk's own proportions. The origin is below the window.
const layouts = [
  {
    view:"0 -403 1000 563",
    top:"M0 126L64 66H89V87Q126 104 162 88V66H192V79H238V66H344L341 78H449L446 66H551V78H594V66H793V101Q816 116 841 101V94Q864 91 856 66H908L1000 126V154H608Q604 115 530 128Q420 137 349 126Q309 123 302 154H0ZM266 115L279 80H472L483 114ZM497 94Q522 70 545 105Q529 125 497 94ZM615 93Q646 66 686 80Q707 70 745 82L785 123L633 126Z",
    cup:"M793 53C793 46 842 46 842 53V62C864 56 864 96 841 94V101C841 110 794 110 794 101ZM842 68V89C857 90 857 63 842 68Z",
    page:"translate(646 103)"
  },
  {
    view:"0 -545 500 888",
    top:"M7 174L42 109H48V132Q75 141 101 132V109H104V120H138V109H208L204 124H284L280 109H349V120H380V109H411V134Q427 145 444 134V128Q457 128 457 111L493 174V192H366Q358 168 320 176Q244 185 155 174Q129 172 122 192H7ZM108 162L117 134L256 133L262 160ZM269 140Q289 123 305 153Q288 165 269 140ZM314 141Q340 121 367 131Q379 124 411 133L440 167L328 170Z",
    cup:"M411 99C411 94 445 94 445 99V104C462 100 460 129 445 128V134C445 141 411 141 411 134ZM445 108V124C456 125 456 106 445 108Z",
    page:"translate(338 151) scale(.78)"
  }
];
export function DeskFinish({wood,mug,prop}:{wood?:string;mug?:string;prop?:string}){
  return layouts.map(({view,top,cup,page},i)=><div key={view} className={i?"portrait-finish":"wide-finish"} aria-hidden="true">
    {wood && wood!=="오크" && <svg data-wood={wood} viewBox={view} preserveAspectRatio="none">
      <path fillRule="evenodd" d={top}/>
    </svg>}
    {mug && mug!=="블루" && <svg className="glaze" viewBox={view} preserveAspectRatio="none">
      <path fillRule="evenodd" fill={mug==="세이지"?"#75a384":"#ce6848"} d={cup}/>
    </svg>}
    {prop && prop!=="없음" && <svg viewBox={view} preserveAspectRatio="none">
      <g transform={page}>
        {prop==="책갈피" ? <path fill="#aa4934" d="M0 0l10 -1 15 29 -7 -2 -3 4Z"/> :
          <path fill="none" stroke="#38657c" strokeWidth="1.7" strokeLinecap="round" d="M1 12l15 -3q7 -1 6 4q0 3 -5 4l-16 3q-5 1 -5 -3q0 -2 4 -3l14 -3"/>}
      </g>
    </svg>}
  </div>);
}
