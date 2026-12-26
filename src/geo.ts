import type {LatLng,V3} from './types.ts';
export const RAD=Math.PI/180;
export const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const ss=(a:number,b:number,x:number)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export function km(a:LatLng,b:LatLng){const x=Math.sin((b[0]-a[0])*RAD/2)**2+Math.cos(a[0]*RAD)*Math.cos(b[0]*RAD)*Math.sin((b[1]-a[1])*RAD/2)**2;return 12742*Math.asin(Math.sqrt(Math.min(1,x)))}
// points are [lat,lng]; vectors are on the unit sphere
export const vec=([la,lo]:LatLng):V3=>{const c=Math.cos(la*RAD);return[c*Math.cos(lo*RAD),c*Math.sin(lo*RAD),Math.sin(la*RAD)]};
export const unvec=(v:V3):LatLng=>[Math.atan2(v[2],Math.hypot(v[0],v[1]))/RAD,Math.atan2(v[1],v[0])/RAD];
export const dot=(a:V3,b:V3)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
export const cross=(a:V3,b:V3):V3=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const add=(a:V3,b:V3,k=1):V3=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
export const scale=(a:V3,k:number):V3=>[a[0]*k,a[1]*k,a[2]*k];
export const norm=(a:V3):V3=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l]};
export const angle=(a:V3,b:V3)=>Math.atan2(Math.hypot(...cross(a,b)),dot(a,b));
export function slerp(a:V3,b:V3,t:number):V3{const w=angle(a,b);if(w<1e-7)return norm(add(scale(a,1-t),b,t));const s=Math.sin(w);return norm(add(scale(a,Math.sin((1-t)*w)/s),b,Math.sin(t*w)/s))}
