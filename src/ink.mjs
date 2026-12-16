// One array per page. Strokes contain normalized x/y pairs, no SVG commands.
export function validInk(ink,count){
 return Array.isArray(ink)&&ink.length<=count&&ink.every(page=>
  Array.isArray(page)&&page.every(stroke=>Array.isArray(stroke)&&stroke.length>=2&&stroke.length%2===0&&
  stroke.every(n=>Number.isInteger(n)&&n>=0&&n<=1000)));
}
