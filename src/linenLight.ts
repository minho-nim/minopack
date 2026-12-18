type Vertex={x:number;y:number;z:number;gather:number};
type Crease={point:{i:number;j:number};strength:number;fold:number;released:number};
type Lit=Vertex & {warp:number;weft:number;roll:number;light:number;density:number};

// Shade the transparent fabric separately from the crisp SVG hem. A small
// software buffer keeps the effect available without a WebGL context.
export function linenLight(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext("2d");
  let pixels:ImageData,depth:Float32Array;
  // Only clear and upload the union of the previous and current fabric.
  // The open curtain usually occupies a narrow strip at the right edge.
  let previousLeft=0,leftEdge=0;
  // Fine variation follows the threads in material space, even when folded.
  const fibre=Float32Array.from({length:1024},(_,i)=>.011*Math.sin(i*1.79)+.007*Math.sin(i*.63));
  function triangle(a:Lit,b:Lit,c:Lit){
    const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y;
    const det=dx*ey-ex*dy;
    if(Math.abs(det)<.001)return;
    const {width,height,data}=pixels;
    const left=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)));
    leftEdge=Math.min(leftEdge,left);
    const right=Math.min(width-1,Math.floor(Math.max(a.x,b.x,c.x)));
    const top=Math.max(0,Math.ceil(Math.min(a.y,b.y,c.y)));
    const bottom=Math.min(height-1,Math.floor(Math.max(a.y,b.y,c.y)));
    for(let y=top;y<=bottom;y++){
      let u=((left-a.x)*ey-(y-a.y)*ex)/det;
      let v=((y-a.y)*dx-(left-a.x)*dy)/det;
      for(let x=left;x<=right;x++,u+=ey/det,v-=dy/det){
        if(u<-.0001||v<-.0001||u+v>1.0001)continue;
        const k=y*width+x;
        const z=a.z+u*(b.z-a.z)+v*(c.z-a.z);
        // Shared triangle edges are a single layer. Separate depths
        // accumulate opacity even when the rear fold is drawn last.
        const oldZ=depth[k];
        if(Math.abs(z-oldZ)<.45)continue;
        depth[k]=Math.max(oldZ,z);
        const light=a.light+u*(b.light-a.light)+v*(c.light-a.light);
        const i=4*k;
        // Transmitted skylight through folded chiffon. Composite a warm
        // diffuse layer, keeping the thin open areas almost transparent.
        const density=a.density+u*(b.density-a.density)+v*(c.density-a.density);
        const shade=Math.max(0,-light);
        const warp=a.warp+u*(b.warp-a.warp)+v*(c.warp-a.warp);
        const weft=a.weft+u*(b.weft-a.weft)+v*(c.weft-a.weft);
        const weave=fibre[warp&1023]+.55*fibre[weft&1023];
        const alpha=density+weave+Math.max(0,light)*.32+shade*.16;
        const shadow=shade*.16/Math.max(.001,alpha);
        const r=255-144*shadow,g=250-148*shadow,blue=241-108*shadow;
        if(oldZ===-Infinity){
          data[i]=r;data[i+1]=g;data[i+2]=blue;data[i+3]=255*alpha;
        }else{
          // The SVG underlay supplies the first sheet of chiffon only.
          const old=data[i+3]/255;
          const weight=z>oldZ ? .65 : .35;
          const gap=Math.min(1,Math.abs(z-oldZ)/8);
          const occlusion=1-gap*(.08+.09*Math.exp(-Math.abs(z-oldZ)/12));
          data[i]=(r*weight+data[i]*(1-weight))*occlusion;
          data[i+1]=(g*weight+data[i+1]*(1-weight))*occlusion;
          data[i+2]=(blue*weight+data[i+2]*(1-weight))*occlusion;
          data[i+3]=255*(1-(1-old)*(1-alpha*.52)*(1-.18*gap));
        }
      }
    }
  }
  return (seams:Vertex[][],width:number,height:number,creases:Crease[])=>{
    if(!ctx||!width||!height)return;
    const scale=Math.min(.75,600/width,420/height);
    const w=Math.ceil(width*scale),h=Math.ceil(height*scale);
    if(!pixels||pixels.width!==w||pixels.height!==h){
      canvas.width=w;canvas.height=h;previousLeft=w;
      pixels=ctx.createImageData(w,h);depth=new Float32Array(w*h);
    }
    leftEdge=w;
    if(previousLeft<w){
      for(let row=0;row<h;row++)pixels.data.fill(0,4*(row*w+previousLeft),4*(row+1)*w);
    }
    depth.fill(-Infinity);
    const grid:Lit[][]=[];
    // Interpolate through the peaks and valleys before calculating normals.
    // This keeps the highlights rounded even on a widely spread panel.
    for(let j=0;j<seams.length-1;j++){
      for(let k=0;k<(j===seams.length-2?7:6);k++){
        const t=k/6;
        grid.push(seams[j].map((a,i)=>{
          const b=seams[j+1][i];
          const gather=a.gather+(b.gather-a.gather)*t;
          const z=a.z+(b.z-a.z)*t*t*(3-2*t);
          // Smooth the projected fold with a cubic B-spline. Keep both hems
          // on their simulated edges by omitting the end corrections.
          const prev=seams[j-1]?.[i],next=seams[j+2]?.[i];
          let x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
          if(prev){
            x+=(prev.x-2*a.x+b.x)*(1-t)**3/6;
            y+=(prev.y-2*a.y+b.y)*(1-t)**3/6;
          }
          if(next){
            x+=(a.x-2*b.x+next.x)*t**3/6;
            y+=(a.y-2*b.y+next.y)*t**3/6;
          }
          return {x:x*scale,y:y*scale,z:z*scale,gather,warp:(j+t)*w/23,weft:i*h/48,roll:0,light:0,density:0};
        }));
      }
    }
    // Only sample extra cross threads while a pinch is visible.
    if(creases.length){
      // Crests roll back over the valleys below a pinch. Sample long
      // stretches more densely so the material can double back in projection.
      const rows=grid[0].map((_,i)=>{
        let count=1;
        for(const c of creases){
          const di=i-c.point.i;
          if(di>=-5&&di<=4)count=Math.max(count,3);
          if(c.fold>.025&&di>=0&&di<5){
            let span=0;
            for(const line of grid)if(line[i+1])span=Math.max(span,line[i+1].y-line[i].y);
            count=Math.max(count,Math.min(25,Math.ceil(span*84/h)));
          }
        }
        return count;
      });
      for(let j=0;j<grid.length;j++){
        const line=grid[j],fine:Lit[]=[];
        for(let i=0;i<line.length;i++){
          const a=line[i],b=line[i+1]??a;
          if(b===a||rows[i]===1){fine.push(a);continue}
          for(let k=0;k<rows[i];k++){
            const t=k/rows[i];
            const baseY=a.y+(b.y-a.y)*t;
            let py=baseY,roll=0;
            let z=a.z+(b.z-a.z)*t;
            for(const {point,strength,fold,released} of creases){
              const x=j/6-point.j,y=i+t-point.i,r=x*x+y*y;
              if(fold>.005&&y>=0&&y<5&&Math.abs(x)<4){
                const down=(baseY-line[point.i].y)/h;
                const tail=(line[line.length-1].y-baseY)/h;
                const u=down*(1+.045*x*x);
                if(u>0&&u<.29&&tail>0){
                  const envelope=Math.min(1,u*28,tail*25,(.29-u)*15,5-y);
                  const phase=2*Math.PI*(u*11-4*u*u+.025*x);
                  // The lower loop slips free first when the hand opens.
                  const opening=Math.exp(-released*u*28);
                  const weight=fold*envelope*Math.exp(-.21*x*x-1.1*u)*h*opening;
                  roll+=weight/h*(.72*Math.sin(phase)-.48*Math.cos(phase));
                  py+=weight*.035*Math.sin(phase);
                  z+=weight*.029*(1-Math.cos(phase));
                }
              }
              if(r>20)continue;
              const fan=Math.sin(9*Math.atan2(y,x)+.32*r);
              z+=strength*h*.011*fan*Math.exp(-.19*r)*Math.min(1,r*2);
            }
            fine.push({x:a.x+(b.x-a.x)*t,y:py,z,
              gather:a.gather+(b.gather-a.gather)*t,warp:a.warp,weft:a.weft+(b.weft-a.weft)*t,roll,
              density:0,light:0});
          }
        }
        grid[j]=fine;
      }
    }
    for(let j=0;j<grid.length;j++){
      const col=grid[j];
      for(let i=0;i<col.length;i++){
        const p=col[i],l=(grid[j-1]??col)[i],r=(grid[j+1]??col)[i];
        const a=col[i-1]??p,b=col[i+1]??p;
        const nx=(r.y-l.y)*(b.z-a.z)-(r.z-l.z)*(b.y-a.y);
        const ny=(r.z-l.z)*(b.x-a.x)-(r.x-l.x)*(b.z-a.z);
        const nz=(r.x-l.x)*(b.y-a.y)-(r.y-l.y)*(b.x-a.x);
        const len=Math.max(.001,Math.hypot(nx,ny,nz));
        const facing=(-.72*nx-.61*ny+.5*nz)/len;
        const valley=(grid[Math.max(0,j-5)][i].z+grid[Math.min(j+5,grid.length-1)][i].z)*.5;
        const ridge=Math.tanh((p.z-valley)/(h*.045));
        // More fibres lie in the line of sight at grazing angles.
        const cosine=Math.abs(nz)/len;
        // Longer optical path at a grazing angle. Cap edge-on folds so they
        // remain translucent even when several layers overlap.
        const thickness=.058+.1*p.gather+.12*Math.abs(p.roll);
        p.density=1-Math.exp(-thickness/Math.max(.18,cosine))+.055*Math.max(0,-ridge);
        p.light=Math.tanh(.85*p.roll+.78*(facing-.24)+(.37+.38*p.gather)*ridge-.24*(1-cosine));
        if(i&&j){
          triangle(grid[j-1][i-1],a,p);
          triangle(grid[j-1][i-1],p,l);
        }
      }
    }
    const dirtyLeft=Math.min(previousLeft,leftEdge);
    if(dirtyLeft<w)ctx.putImageData(pixels,0,0,dirtyLeft,0,w-dirtyLeft,h);
    previousLeft=leftEdge;
  };
}
