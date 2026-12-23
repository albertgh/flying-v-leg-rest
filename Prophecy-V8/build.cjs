// Prophecy V8 | Flying V lap rest | CC BY-NC 4.0
// https://creativecommons.org/licenses/by-nc/4.0/
// node build.cjs [clear_gap_mm] [lip_depth_mm]   (no external packages)
// X runs from tail to neck. Y=0 is the bare seat. Z crosses the guitar.
'use strict';
const fs=require('node:fs');
const gap=Number(process.argv[2] ?? 44);
const depth=Number(process.argv[3] ?? 20);
if(!(gap>=30 && gap<=70 && depth>=12 && depth<=30))
  throw Error('Use 30-70 mm clear gap and 12-30 mm lip depth.');

function model(gap, depth){
 const L=240,D=gap+8;
 const ease=t=>t*t*(3-2*t);
 const clip=t=>Math.min(1,Math.max(0,t));
 const roll=(u,r)=>r-Math.sqrt(Math.max(0,r*r-(Math.min(r,u)-r)**2));
 const top=x=>-depth+roll(Math.min(x,L-x),8);
 // Preserve the tail through x=40 and shift the V7 thigh section by 30.
 // A cubic transition joins the two equal heights and matching slopes.
 const left=q=>41+.488*(q-105)+.00325*(q-105)**2;
 const bottom=x=>{
  if(x<=40)return left(x)-roll(x,11);
  if(x<70){
   const t=(x-40)/30, slope=.488+2*.00325*(40-105);
   return left(40)+30*slope*t*(1-t)*(1-2*t);
  }
  const q=x-30;
  if(q<=105)return left(q);
  return 41+.488*(q-105)+.0045*(q-105)**2-20*clip((q-178)/32)**2-roll(L-x,14);
 };
 // Densify the original radii without changing the bearing curve.
 const xs=new Set([0,L,10,38,133,218]);
 for(let i=0;i<=L;i++)xs.add(i);
 for(let j=1;j<12;j++){
  let t=1-Math.cos(j*Math.PI/24);
  for(let [x,r,dir] of [[0,8,1],[L,8,-1],[0,11,1],[L,14,-1],[10,2,1],[38,2,-1],[133,7,1],[218,10,-1]])xs.add(+(x+dir*r*t).toFixed(4))
 }
 const X=[...xs].sort((a,b)=>a-b),Z=[0,1.6,4,D-4,D-1.6,D],n=X.length-1;
 // Two horizontal cutouts: webbing slot and weight relief.
 function lim(x){
  let p=ease(clip((x-75)/55)),e=roll(Math.max(0,Math.min(x-10,38-x)),2);
  let k=x<133||x>218?0:roll(x-133,7)+roll(218-x,10);
  return [(1-p)*(8+e)+p*(12+k),(1-p)*(13-e)+p*(bottom(x)-14-k)]
 }
 function pt(i,j,z){
  let x=X[i],edge=(z===0||z===5)?1.6:0;
  return [x,[top(x)+edge,0,...lim(x),bottom(x)-edge][j],Z[z]]
 }
 function inside(i,j,z){
  if(i<0||i>=n||j<0||j>=4||z<0||z>=5)return false;
  if(j===0&&z===2)return false;
  let x=(X[i]+X[i+1])/2;
  return !(j===2&&((x>10&&x<38)||(x>133&&x<218)))
 }
 for(let i=0;i<=n;i++)for(let j=0;j<4;j++)if(pt(i,j+1,0)[1]<=pt(i,j,0)[1])throw Error('inversion');
 // Emit only exposed faces in a conformal grid.
 const tris=[];
 const quad=(a,b,c,d)=>tris.push([a,b,c],[a,c,d]);
 for(let i=0;i<n;i++)for(let j=0;j<4;j++)for(let z=0;z<5;z++){
  if(!inside(i,j,z))continue;
  const A=pt(i,j,z),B=pt(i+1,j,z),C=pt(i+1,j+1,z),E=pt(i,j+1,z),
    F=pt(i,j,z+1),G=pt(i+1,j,z+1),H=pt(i+1,j+1,z+1),I=pt(i,j+1,z+1);
  if(!inside(i,j,z-1))quad(A,E,C,B);
  if(!inside(i,j,z+1))quad(F,G,H,I);
  if(!inside(i-1,j,z))quad(A,F,I,E);
  if(!inside(i+1,j,z))quad(B,C,H,G);
  if(!inside(i,j-1,z))quad(A,B,G,F);
  if(!inside(i,j+1,z))quad(E,I,H,C);
 }

 const max=Math.max(...X.map(bottom));
 const pts=(a,b,u,v)=>[...X.filter(x=>x>=a&&x<=b).map(x=>[x,u(x)]),...X.filter(x=>x>=a&&x<=b).reverse().map(x=>[x,v(x)])];
 return {tris,L,D,gap,max,shape:pts(0,L,top,bottom),band:pts(10,38,x=>lim(x)[0],x=>lim(x)[1]),window:pts(133,218,x=>lim(x)[0],x=>lim(x)[1])}
}
function normal([a,b,c]){
 let [x,y,z]=b.map((v,i)=>v-a[i]),[r,s,t]=c.map((v,i)=>v-a[i]);
 let n=[y*t-z*s,z*r-x*t,x*s-y*r],l=Math.hypot(...n);
 return n.map(v=>v/l)
}
function binary(m){
 const buf=new ArrayBuffer(84+50*m.tris.length),v=new DataView(buf);
 new Uint8Array(buf).set(new TextEncoder().encode('Prophecy V8 | '+(m.fit?'test':'rest')+' | gap '+m.gap+' mm | lip '+depth+' mm | CC BY-NC 4.0'));
 v.setUint32(80,m.tris.length,true);
 let i=84;
 for(const t of m.tris){
  for(const x of [...normal(t),...t.flat()]){v.setFloat32(i,x,true);i+=4}
  i+=2;
 }
 return buf
}


// Short cross-section with the same mouth, walls and outer chamfers.
// Rotate so the U lies flat without a bridge. Seat base is 5 mm.
function coupon(gap, depth){
 const D=gap+8;
 const xy=[[0,5],[0,-depth+1.6],[1.6,-depth],[4,-depth],[4,0],
           [D-4,0],[D-4,-depth],[D-1.6,-depth],[D,-depth+1.6],[D,5],
           [D-4,5],[4,5]];
 const tris=[];
 const pt=(i,z)=>[...xy[i],z];
 for(let i=0;i<xy.length;i++){
   const j=(i+1)%xy.length;
   tris.push([pt(i,0),pt(j,0),pt(j,12)],[pt(i,0),pt(j,12),pt(i,12)]);
 }
 for(const poly of [[0,1,2,3,4,11],[11,4,5,10],[9,10,5,6,7,8]]){
   for(let i=1;i<poly.length-1;i++){
     const t=[poly[0],poly[i],poly[i+1]];
     tris.push(t.map(k=>pt(k,12)),t.reverse().map(k=>pt(k,0)));
   }
 }
 return {gap,fit:true,tris};
}

// Validate each binary mesh at exported float32 precision before writing.
for(const m of [model(gap,depth),coupon(gap,depth)]){
 let buf=Buffer.from(binary(m));let edges=new Map(),vol=0;
 for(let i=84;i<buf.length;i+=50){let pts=Array.from({length:3},(_,j)=>Array.from({length:3},(_,k)=>buf.readFloatLE(i+12+j*12+k*4)));
  let [a,b,c]=pts;let [x,y,z]=b.map((v,j)=>v-a[j]),[r,s,t]=c.map((v,j)=>v-a[j]);
  let N=[y*t-z*s,z*r-x*t,x*s-y*r];if(!(Math.hypot(...N)>1e-7))throw Error("zero area");
  vol+=N.reduce((tot,v,j)=>tot+v*a[j],0)/6;
  for(let j=0;j<3;j++){let a=pts[j].join(','),b=pts[(j+1)%3].join(',');let key=[a,b].sort().join('/');let [cnt,balance]=edges.get(key)||[0,0];edges.set(key,[cnt+1,balance+(a<b?1:-1)])}
 }
 if([...edges.values()].some(([c,b])=>c!==2||b!==0)||vol<=0)throw Error('mesh');

let vertices=new Set(m.tris.flat().map(pt=>pt.map(Math.fround).join(',')));
if(vertices.size-edges.size+m.tris.length!==(m.fit?2:-2))throw Error('topology');

 const name='Prophecy-V8-'+(m.fit?'Fit':'W25')+'-G'+gap+'-D'+depth+(m.fit?'':'-L240')+'.stl';
 fs.writeFileSync(name,buf);
 console.log(name, m.tris.length+' triangles, '+(vol/1000).toFixed(2)+' cm3');
}
