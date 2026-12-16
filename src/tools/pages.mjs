export function pages(input,total){
  const set=new Set();
  for(const part of input.split(",")){
    const m=part.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
    const start=Number(m?.[1]),end=Number(m?.[2]??start);
    if(!start||end<start||end>total)throw Error("1~"+total+"쪽 안에서 골라 주세요. 예) 1, 3-5");
    for(let i=start;i<=end;i++)set.add(i-1);
  }
  return [...set];
}
export function cleanText(input,spaces,unique){
  const lines=input.split("\n").map(line=>spaces?line.trim().replace(/[ \t]+/g," "):line);
  return (unique?[...new Set(lines)]:lines).join("\n");
}
