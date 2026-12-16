import {pages} from "./pages.mjs";
import type {PDFDocument} from "pdf-lib";
export function encode(canvas:HTMLCanvasElement,type="image/jpeg",quality=.92){
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob?.type===type)resolve(blob);
    else reject(Error("이 브라우저에서 저장할 수 없는 형식이에요."));
  },type,quality));
}
export async function image(file:File,type:string,width:number,quality:number){
  const bitmap=await createImageBitmap(file);
  const canvas=document.createElement("canvas");
  try{
    canvas.width=Math.min(width||bitmap.width,bitmap.width);
    canvas.height=Math.max(1,Math.round(bitmap.height*canvas.width/bitmap.width));
    if(canvas.width*canvas.height>32e6)throw Error("가로 크기를 줄여 주세요.");
    const ctx=canvas.getContext("2d")!;
    if(type==="image/jpeg"){
      ctx.fillStyle="#fff";
      ctx.fillRect(0,0,canvas.width,canvas.height);
    }
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return await encode(canvas,type,quality);
  }finally{bitmap.close()}
}
export async function addPage(doc:PDFDocument,photo:Blob,landscape=false){
  const jpg=await doc.embedJpg(await photo.arrayBuffer());
  const page=doc.addPage(landscape?[842,595]:[595,842]);
  const {width:w,height:h}=page.getSize();
  const {width,height}=jpg.scaleToFit(w-40,h-40);
  page.drawImage(jpg,{width,height,x:(w-width)/2,y:(h-height)/2});
}
export async function pdf(mode:string,files:File[],range:string,sheet:string){
  const {PDFDocument}=await import("pdf-lib");
  const doc=await PDFDocument.create();
  if(mode==="xlsx-to-pdf"){
    const {table}=await import("./table");
    await table(doc,files[0],sheet);
  }else for(const file of files){
    if(mode==="photos"){
      await addPage(doc,await image(file,"image/jpeg",2400,.93));
    }else{
      const src=await PDFDocument.load(await file.arrayBuffer());
      const indices=mode==="split"?pages(range,src.getPageCount()):src.getPageIndices();
      for(const page of await doc.copyPages(src,indices))doc.addPage(page);
    }
  }
  if(!doc.getPageCount())throw Error("저장할 페이지가 없어요.");
  return new Blob([new Uint8Array(await doc.save())],{type:"application/pdf"});
}
