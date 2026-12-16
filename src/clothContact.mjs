// Bucket vertices in screen space. A triangle only checks buckets touched by
// its padded bounds, then rejects neighbours and distant layers in 3D.
export function contactGrid(seams,width,height){
  const cell=Math.max(20,height/12,width/22);
  const columns=1+Math.ceil(width/cell),rows=1+Math.ceil(height/cell);
  const faces=[];
  for(let j=1;j<seams.length;j++){
    for(let i=1;i<seams[j].length;i++){
      const a=seams[j-1][i-1],b=seams[j][i-1],c=seams[j][i],d=seams[j-1][i];
      faces.push({a,b,c,i,j},{a,b:c,c:d,i,j});
    }
  }
  return {cell,columns,rows,faces,buckets:Array.from({length:columns*rows},()=>[]),
    thickness:Math.max(2,Math.min(7,height*.009,width*.012))};
}

function shift(p,weight,x,y,z){
  p.x+=weight*x;p.y+=weight*y;p.z+=weight*z;
}

// Project a vertex onto a non-adjacent triangle. Barycentric weights spread
// the reaction across that triangle. Friction never exceeds the normal push.
export function separate(p,a,b,c,gap,held){
  const ux=b.x-a.x,uy=b.y-a.y,uz=b.z-a.z;
  const vx=c.x-a.x,vy=c.y-a.y,vz=c.z-a.z;
  const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;
  const area2=nx*nx+ny*ny+nz*nz;
  if(area2<1e-6)return false;
  const x=p.x-a.x,y=p.y-a.y,z=p.z-a.z;
  const signed=nx*x+ny*y+nz*z;
  if(signed*signed>=gap*gap*area2)return false;
  const wb=((y*vz-z*vy)*nx+(z*vx-x*vz)*ny+(x*vy-y*vx)*nz)/area2;
  if(wb<0||wb>1)return false;
  const wc=((uy*z-uz*y)*nx+(uz*x-ux*z)*ny+(ux*y-uy*x)*nz)/area2;
  const wa=1-wb-wc;
  if(wc<0||wa<0)return false;
  const mp=p===held?0:p.invMass,ma=a===held?0:a.invMass*wa;
  const mb=b===held?0:b.invMass*wb,mc=c===held?0:c.invMass*wc;
  const sum=mp+ma*wa+mb*wb+mc*wc;
  if(sum<1e-6)return false;
  const dx=p.ox-a.ox*wa-b.ox*wb-c.ox*wc;
  const dy=p.oy-a.oy*wa-b.oy*wb-c.oy*wc;
  const dz=p.oz-a.oz*wa-b.oz*wb-c.oz*wc;
  const prev=(dx*nx+dy*ny+dz*nz)/area2;
  const sign=Math.sign(prev)||Math.sign(signed)||1;
  const push=(sign*gap/Math.sqrt(area2)-signed/area2)*.8;
  const tx=dx-prev*nx,ty=dy-prev*ny,tz=dz-prev*nz;
  const friction=Math.min(1,.26*Math.abs(push)*Math.sqrt(area2/(tx*tx+ty*ty+tz*tz+1e-6)));
  const cx=(push*nx+friction*tx)/sum,cy=(push*ny+friction*ty)/sum,cz=(push*nz+friction*tz)/sum;
  shift(p,mp,cx,cy,cz);
  shift(a,-ma,cx,cy,cz);shift(b,-mb,cx,cy,cz);shift(c,-mc,cx,cy,cz);
  return true;
}

export function resolveFolds(grid,points,held){
  const {buckets,columns,rows,cell,faces,thickness:r}=grid;
  for(const bucket of buckets)bucket.length=0;
  for(const p of points){
    const col=Math.min(columns-1,Math.max(0,Math.floor(p.x/cell)));
    const row=Math.min(rows-1,Math.max(0,Math.floor(p.y/cell)));
    buckets[row*columns+col].push(p);
  }
  let contacts=0;
  for(const {a,b,c,i,j} of faces){
    const left=Math.max(0,Math.floor((Math.min(a.x,b.x,c.x)-r)/cell));
    const right=Math.min(columns-1,Math.floor((Math.max(a.x,b.x,c.x)+r)/cell));
    const top=Math.max(0,Math.floor((Math.min(a.y,b.y,c.y)-r)/cell));
    const bottom=Math.min(rows-1,Math.floor((Math.max(a.y,b.y,c.y)+r)/cell));
    const near=Math.max(a.z,b.z,c.z)+r,far=Math.min(a.z,b.z,c.z)-r;
    for(let row=top;row<=bottom;row++)for(let col=left;col<=right;col++){
      for(const p of buckets[row*columns+col]){
        if(p.z>near||p.z<far)continue;
        if(p.i>=i-1&&p.i<=i&&p.j>=j-1&&p.j<=j)continue;
        if(separate(p,a,b,c,r,held))contacts++;
      }
    }
  }
  return contacts;
}

// The resting curtain hangs behind the furniture. When a raised fold swings
// forwards over a top edge, support it there until it slides back or sideways.
export function resolveFurniture(p,obstacles,dt){
  for(const box of obstacles){
    if(p.x<box.left||p.x>box.right||p.y<box.top||p.z<=box.back)continue;
    const fromAbove=p.oy<=box.top+.1&&p.oz>=box.back;
    if(fromAbove){
      p.y=box.top;
      p.x=p.ox+(p.x-p.ox)*.72;
      p.z=Math.max(box.back,p.z-dt*box.slide);
    }else{
      p.z=box.back;
      p.y=p.oy+(p.y-p.oy)*.82;
    }
    return true;
  }
  return false;
}
