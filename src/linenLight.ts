type Vertex={x:number;y:number;z:number;restY:number};
type Lit=Omit<Vertex,"restY"> & {light:number;density:number};

// Shade the transparent fabric separately from the crisp SVG hem. A small
// software buffer keeps the effect available without a WebGL context.
export function linenLight(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext("2d");
  let pixels:ImageData,depth:Float32Array;
  function triangle(a:Lit,b:Lit,c:Lit){
    const dx=b.x-a.x,dy=b.y-a.y,ex=c.x-a.x,ey=c.y-a.y;
    const det=dx*ey-ex*dy;
    if(Math.abs(det)<.001)return;
    const {width,height,data}=pixels;
    const left=Math.max(0,Math.ceil(Math.min(a.x,b.x,c.x)));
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
        if(z<depth[k])continue;
        depth[k]=z;
        const light=a.light+u*(b.light-a.light)+v*(c.light-a.light);
        const i=4*k;
        // Transmitted skylight through folded chiffon. Composite a warm
        // diffuse layer, keeping the thin open areas almost transparent.
        const density=a.density+u*(b.density-a.density)+v*(c.density-a.density);
        const shade=Math.max(0,-light);
        const alpha=density+Math.max(0,light)*.32+shade*.16;
        const shadow=shade*.16/Math.max(.001,alpha);
        data[i]=255-144*shadow;
        data[i+1]=250-148*shadow;
        data[i+2]=241-108*shadow;
        data[i+3]=255*alpha;
      }
    }
  }
  return (seams:Vertex[][],width:number,height:number)=>{
    if(!ctx||!width||!height)return;
    const scale=Math.min(.75,600/width,420/height);
    const w=Math.ceil(width*scale),h=Math.ceil(height*scale);
    if(!pixels||pixels.width!==w||pixels.height!==h){
      canvas.width=w;canvas.height=h;
      pixels=ctx.createImageData(w,h);depth=new Float32Array(w*h);
    }
    depth.fill(-Infinity);pixels.data.fill(0);
    const grid:Lit[][]=[];
    // Interpolate through the peaks and valleys before calculating normals.
    // This keeps the highlights rounded even on a widely spread panel.
    for(let j=0;j<seams.length-1;j++){
      for(let k=0;k<(j===seams.length-2?7:6);k++){
        const t=k/6;
        grid.push(seams[j].map((a,i)=>{
          const b=seams[j+1][i];
          const z=a.z+(b.z-a.z)*t*t*(3-2*t);
          return {x:(a.x+(b.x-a.x)*t)*scale,y:(a.y+(b.y-a.y)*t)*scale,z:z*scale,light:0,density:0};
        }));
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
        p.density=.035+.35*(1-cosine)**1.45;
        p.light=Math.tanh(.78*(facing-.24)+.32*ridge-.24*(1-cosine));
        if(i&&j){
          triangle(grid[j-1][i-1],a,p);
          triangle(grid[j-1][i-1],p,l);
        }
      }
    }
    ctx.putImageData(pixels,0,0);
  };
}
