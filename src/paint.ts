import {foliage,blossom} from "./season.mjs";
import {scanlines} from "./landscape.mjs";

function surface(width:number, height:number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  return ctx;
}

const clamp = (n:number) => Math.max(0,Math.min(1,n));

// Estimate blue sky from the least cloudy part of each scanline. Separate
// the original brushstrokes with alpha matting, retaining their painted tint.
function skyLayers(ctx:CanvasRenderingContext2D, edge:Uint16Array, phone:boolean) {
  const {width:w,height:h} = ctx.canvas;
  const sky = ctx.getImageData(0,0,w,h);
  const pixels = sky.data;
  // The two cloud masks overlap only in the narrow transition band.
  // Keep their native resolution, allocating only rows with nonzero weight.
  const split=Math.floor(h*.72), end=Math.ceil(h*(.72+1/14));
  const clouds=[ctx.createImageData(w,h-split),ctx.createImageData(w,end)];
  const clearances=edge.map((v,x)=>v-((phone ? x/w>.728 && x/w<.78 : x/w>.635 && x/w<.68)?14:5));
  const floor = Math.round(h * .90);
  const colors:number[][] = [];
  for (let y=0;y<floor;y++) {
    const samples:number[] = [];
    for (let x=0;x<w;x+=7) {
      if (y<edge[x]-4) samples.push((y*w+x)*4);
    }
    samples.sort((a,b)=>pixels[a]-pixels[b]);
    const mid = samples.slice(Math.floor(samples.length*.12),Math.ceil(samples.length*.32));
    colors.push([0,1,2].map(c=>mid.reduce((s,i)=>s+pixels[i+c],0)/mid.length));
  }
  for (let y=0;y<h;y++) {
    const rows = colors.slice(Math.min(y,floor-1)-Math.min(y,9),y+10);
    const base = [0,1,2].map(c=>rows.reduce((s,r)=>s+r[c],0)/rows.length);
    const distant=clamp((y/h-.72)*14);
    const brushBase=.078+.024*Math.sin(120*y/h);
    const denom=Math.max(55,228-base[0]);
    const far=clouds[0].data,near=clouds[1].data;
    for (let x=0;x<w;x++) {
      const i=(y*w+x)*4;
      const excess=pixels[i]-base[0]-3;
      if(excess<=0 || y>=clearances[x]) continue;
      const visible=clamp((clearances[x]-y)/10);
      const alpha=clamp(excess/denom);
      const margin=Math.min(x,w-x)/w;
      const feather=margin>=.115 ? 1 : clamp(margin/(brushBase+.012*Math.sin(213*y/h+x*.12)));
      const a=255*alpha*visible*feather;
      const j=i-split*w*4;
      const grain=Math.sin(x*17.3+y*87.1)*.8;
      const weight=visible*clamp(excess/10);
      for(let c=0;c<3;c++){
        const clear=base[c]+grain, delta=pixels[i+c]-clear;
        pixels[i+c]=clear+delta*(1-weight);
        const color=clear+delta/Math.max(.15,alpha);
        if(distant>0) far[j+c]=color;
        if(distant<1) near[i+c]=color;
      }
      if(distant>0) far[j+3]=a*distant;
      if(distant<1) near[i+3]=a*(1-distant);
    }
  }
  ctx.putImageData(sky,0,0);
  return clouds.map(data=>{
    const tile=surface(w,data.height);
    tile.putImageData(data,0,0);
    return tile.canvas;
  });
}

// Fill the area behind the open railway with river and bank scenery
// from the same seasonal layer. Keep the original piers and their shadows.
function openRiver(ctx:CanvasRenderingContext2D,phone:boolean,start:number) {
  const [width,top,base,slope,source,span]=phone
    ? [378,815,939,.31,402,154] : [557,512,658,.241,566,546];
  const height=base-top;
  ctx.save();
  ctx.translate(0,-start);
  ctx.beginPath();
  ctx.moveTo(0,top+26);
  ctx.lineTo(width*.46,top+26);
  ctx.lineTo(width*.72,top+6);
  ctx.lineTo(width,top+6);
  ctx.lineTo(width,base-width*slope);
  ctx.lineTo(0,base);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(ctx.canvas,source,top-start,span,height,0,top,width,height);
  ctx.restore();
}

// Rasterise once on load or rotation. Only the visible band and a small
// backing strip are kept for each layer. No per-frame pixel reads.
export async function paint(image:HTMLImageElement, phone:boolean, dayIndex:number, seasonal:{image:HTMLImageElement,opacity:number}[], skyline:HTMLImageElement|null,active:()=>boolean,staticSky=false) {
  const w=image.naturalWidth,h=image.naturalHeight;
  const bloom=blossom(dayIndex);
  const [red,green,blue,grey]=foliage(dayIndex);
  const edges=scanlines(phone,w,h);
  const cuts=[new Uint16Array(w), ...edges, new Uint16Array(w).fill(h)];
  // Register the Yongsan shore at the waterline in each composition.
  // The portrait river is deeper, so Nodeul gets its own vertical scale.
  const bank=phone?840:545, topEdge=phone?770:436, bottomEdge=phone?918:626;
  const shore=surface(w,bottomEdge-topEdge);
  shore.translate(0,-topEdge);
  if (skyline) {
    shore.drawImage(skyline,0,436,phone?1450:1672,109,0,topEdge,w,bank-topEdge);
    const left=phone?569:1130;
    shore.drawImage(skyline,1130,545,542,81,left,bank,w-left,bottomEdge-bank);
    const fade=shore.createLinearGradient(0,topEdge,0,bottomEdge);
    fade.addColorStop(0,"transparent");
    fade.addColorStop(phone ? .12 : .055,"black");
    fade.addColorStop(.85,"black");
    fade.addColorStop(1,"transparent");
    shore.globalCompositeOperation="destination-in";
    const edge=shore.createLinearGradient(left,0,left+28,0);
    edge.addColorStop(0,"transparent");
    edge.addColorStop(1,"black");
    shore.save();
    shore.beginPath();
    shore.rect(left,bank,28,bottomEdge-bank);
    shore.clip();
    shore.fillStyle=edge;
    shore.fillRect(left,bank,28,bottomEdge-bank);
    shore.restore();
    shore.fillStyle=fade;
    shore.fillRect(0,topEdge,w,bottomEdge-topEdge);
  }
  function draw(top:Uint16Array,index:number){
    const bottom=cuts[index+1];
    const start=Math.min(...top);
    const bleed=Math.round(h*.025);
    const end=Math.min(h,Math.max(...bottom)+bleed);
    const ctx=surface(w,end-start);
    ctx.drawImage(image,0,-start);
    // Keep the tower, bridge, road and the foreground villas on the same master plate.
    if (index) {
      ctx.save();
      ctx.translate(0,-start);
      ctx.beginPath();
      if (phone) {
        ctx.rect(0,769,w,69);
        ctx.rect(0,838,w,295);
      } else {
        ctx.rect(0,447,w,340);
        ctx.rect(0,855,w,h-855);
      }
      ctx.clip();
      for (const {image:plate,opacity} of seasonal) {
        ctx.globalAlpha=opacity;
        ctx.drawImage(plate,0,0);
      }
      ctx.restore();
    }
    if(skyline && index>0 && start<bottomEdge) {
      ctx.drawImage(shore.canvas,0,topEdge-start);
    }
    if (index===2 || index===3) openRiver(ctx,phone,start);
    const canvas=ctx.canvas;
    canvas.style.top=start/h*100+"%";
    canvas.style.height=(end-start)/h*100+"%";
    if (!index) {
      // The source painting already includes the clouds when no drifting layers are needed.
      return {canvas,clouds:staticSky?undefined:skyLayers(ctx,bottom,phone)};
    }
    const data=ctx.getImageData(0,0,w,end-start);
    const pixels=new Uint32Array(data.data.buffer);
    for (let x=0;x<w;x++) {
      const first=top[x]-start, last=bottom[x]-start;
      // Restrict the seasonal tint to vegetation, preserving glass and blue water.
      // Skip untouched sky and water rows, including the foreground on wide screens.
      const tintStart=Math.max(first,topEdge-start);
      const tintEnd=phone?last:Math.min(last,bottomEdge-start);
      for (let y=tintStart;y<tintEnd;y++) {
        const island=skyline && x>(phone?590:1160) && y+start>=bank && y+start<(phone?894:597);
        // The Yongsan plate replaces parts of the seasonal paintings.
        // Bring its wooded hill and tree line into the same calendar.
        const far=skyline && y+start>=topEdge && y+start<bank;
        if (!island && !far && (!phone || y+start<1220)) continue;
        const i=(y*w+x)*4, p=data.data;
        const r=p[i],g=p[i+1],b=p[i+2];
        const hill=index===1 && x/w>.55 && x/w<.82;
        const mask=clamp((g-r-3)/16)*clamp((g-b+(hill?26:4))/15);
        if (!mask) continue;
        const mean=(r+g*2+b)/4;
        const scale=mask*(island ? .82 : hill ? .62 : far ? .72 : 1);
        p[i]+=scale*(red+(mean-r)*grey);
        p[i+1]+=scale*(green+(mean-g)*grey);
        p[i+2]+=scale*(blue+(mean-b)*grey);
        if (bloom && (island || (far && y+start>bank-(phone?11:19)))) {
          const flowers=bloom*mask*clamp(Math.sin(x*.105)+Math.cos(y*.31)-.48)*.68;
          p[i]+=(250-r)*flowers;
          p[i+1]+=(203-g)*flowers;
          p[i+2]+=(214-b)*flowers;
        }
      }
      for (let y=0;y<first;y++) pixels[y*w+x]=0;
      // Continue the texture into the occluded area, reflecting only local
      // neighbouring rows so roofs and trees never reappear behind themselves.
      for (let y=last;y<end-start;y++) {
        const offset=(y-last)%Math.max(1,Math.min(12,last-first-2));
        pixels[y*w+x]=y-last<bleed ? pixels[(last-2-offset)*w+x] : 0;
      }
    }
    ctx.putImageData(data,0,0);
    if (index!==4) return {canvas};
    // Sample the narrow grass strip once. Dark trunks and shrubs remain
    // visible through snow and the curved road stays clear.
    const topRow=phone?1060:700, rows=phone?70:96;
    const cover=surface(w,rows);
    const frost=cover.createImageData(w,rows);
    for(let x=0;x<w;x++){
      const u=x/w;
      const edge=phone?7*(2*u-1)**2:Math.pow((u-.55),2)*128;
      const far=(phone?1076:738)-edge*.55;
      const close=(phone?1125:788)-edge;
      for(let y=topRow;y<topRow+rows;y++){
        const offset=((y-start)*w+x)*4;
        const luma=(data.data[offset]+data.data[offset+1]*2+data.data[offset+2])/4;
        const alpha=clamp((luma-88)/98)*clamp((y-far)/5)*clamp((close-y)/7);
        const pos=((y-topRow)*w+x)*4;
        frost.data[pos]=240;
        frost.data[pos+1]=247;
        frost.data[pos+2]=255;
        frost.data[pos+3]=alpha*255;
      }
    }
    cover.putImageData(frost,0,0);
    cover.canvas.className="park-snow";
    cover.canvas.style.top=topRow/h*100+"%";
    cover.canvas.style.height=rows/h*100+"%";
    return {canvas,cover:cover.canvas};
  }
  // Allow input between expensive passes, discarding stale rotations.
  const layers=[];
  const scheduler=(window as Window & {scheduler?:{yield?:()=>Promise<void>}}).scheduler;
  let start=performance.now();
  for(let i=0;i<cuts.length-1;i++){
    if(performance.now()-start>12){
      if(scheduler?.yield) await scheduler.yield();
      else await new Promise(resolve=>setTimeout(resolve,0));
      if(!active()) return null;
      start=performance.now();
    }
    layers.push(draw(cuts[i],i));
  }
  return layers;
}
