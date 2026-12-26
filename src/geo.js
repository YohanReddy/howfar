export const RAD=Math.PI/180;
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const mix=(a,b,t)=>a+(b-a)*t;
export function km(a,b){const x=Math.sin((b[0]-a[0])*RAD/2)**2+Math.cos(a[0]*RAD)*Math.cos(b[0]*RAD)*Math.sin((b[1]-a[1])*RAD/2)**2;return 12742*Math.asin(Math.sqrt(Math.min(1,x)))}
// points are [lat,lng]; vectors are on the unit sphere
export const vec=([la,lo])=>{const c=Math.cos(la*RAD);return[c*Math.cos(lo*RAD),c*Math.sin(lo*RAD),Math.sin(la*RAD)]};
export const unvec=v=>[Math.atan2(v[2],Math.hypot(v[0],v[1]))/RAD,Math.atan2(v[1],v[0])/RAD];
export const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
export const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
export const norm=a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]};
export const angle=(a,b)=>Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
export function slerp(a,b,t){const w=angle(a,b);if(w<1e-7)return norm(add(scale(a,1-t),b,t));const s=Math.sin(w);return norm(add(scale(a,Math.sin((1-t)*w)/s),b,Math.sin(t*w)/s))}
