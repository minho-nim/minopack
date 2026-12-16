import {Workbook,type Cell} from "exceljs";
import type {PDFDocument} from "pdf-lib";
import {addPage,encode} from "./convert";

async function read(file:File){
  const book=new Workbook();
  await book.xlsx.load(await file.arrayBuffer());
  return book.worksheets.filter(s=>s.state==="visible");
}
export async function sheets(file:File){return (await read(file)).map(s=>s.name)}
function value(c:Cell){
  const v=c.value;
  if(v instanceof Date)return v.toISOString().slice(0,10);
  if(typeof v==="object" && v && "formula" in v && v.result==null)return "";
  return c.text.replace(/\s+/g," ");
}
export async function table(doc:PDFDocument,file:File,name:string){
  const sheet=(await read(file)).find(s=>s.name===name);
  if(!sheet?.actualRowCount)throw Error("비어 있는 시트예요.");
  if(sheet.columnCount>24||sheet.rowCount>1500)throw Error("24열, 1,500행 이하의 표를 선택해 주세요.");
  const cols=Array.from({length:sheet.columnCount},(_,i)=>sheet.getColumn(i+1)).filter(c=>!c.hidden);
  const widths=cols.map(c=>Math.min(45,Math.max(10,c.width||14)));
  const sum=widths.reduce((a,b)=>a+b,0);
  const wide=sum>95;
  const canvas=document.createElement("canvas");
  canvas.width=Math.max(1200,Math.round(sum*11));
  canvas.height=Math.round(canvas.width*(wide?555/802:802/555));
  const g=canvas.getContext("2d")!;
  let y=0;
  function start(){
    g.fillStyle="#fff";g.fillRect(0,0,canvas.width,canvas.height);
    g.fillStyle="#25465a";g.font="bold 24px sans-serif";
    g.fillText(name,4,32);
    y=54;
  }
  start();
  for(let i=1;i<=sheet.rowCount;i++){
    const row=sheet.getRow(i);
    if(row.hidden)continue;
    let x=0;
    const cells=cols.map((col,j)=>{
      const c=row.getCell(col.number);
      const width=canvas.width*widths[j]/sum;
      const font=(c.font?.bold?"bold ":"")+"19px sans-serif";
      g.font=font;
      const lines=[""];
      for(const ch of c.isMerged && c.master!==c?"":value(c)){
        if(g.measureText(lines[lines.length-1]+ch).width>width-16)lines.push("");
        lines[lines.length-1]+=ch;
      }
      return {c,width,font,lines};
    });
    const h=Math.max(36,...cells.map(c=>c.lines.length*25+12));
    if(h>canvas.height-54)throw Error("한 페이지보다 긴 셀이 있어요. 내용을 나눠 주세요.");
    if(y+h>canvas.height){await addPage(doc,await encode(canvas),wide);start()}
    for(const {c,width,font,lines} of cells){
      const fill=c.fill;
      const rgb=fill?.type==="pattern" && fill.fgColor?.argb;
      g.fillStyle=rgb?"#"+rgb.slice(-6):"#fff";g.fillRect(x,y,width,h);
      g.strokeStyle="#c3cdd6";g.strokeRect(x,y,width,h);
      g.fillStyle=c.font?.color?.argb?"#"+c.font.color.argb.slice(-6):"#182631";
      g.font=font;
      lines.forEach((line,k)=>g.fillText(line,x+8,y+25+k*25));
      x+=width;
    }
    y+=h;
  }
  await addPage(doc,await encode(canvas),wide);
}
