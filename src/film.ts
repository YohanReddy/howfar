// Turns a year and its chosen trips into a timed film: where the head is, where the camera is, what is on screen.
import {RAD,clamp,ss,mix,vec,unvec,add,scale,norm,dot,cross,angle,slerp} from './geo.ts';
import type {Camera,Film,FilmOptions,FilmStop,FilmTrip,Label,LatLng,Trip,V3,XY,Year} from './types.ts';
export const FOV=34*RAD,HZ=30;
const T_IN=5.5,T_FIN=13;
const DAY=864e5;
export const lerpAt=(xs:number[],ys:number[],x:number)=>{let l=0,h=xs.length-1;if(x<=xs[0])return ys[0];if(x>=xs[h])return ys[h];while(h-l>1){const m=(l+h)>>1;if(xs[m]<=x)l=m;else h=m}return mix(ys[l],ys[h],(x-xs[l])/((xs[h]-xs[l])||1))};
function smooth(a:Float64Array,sig:number){const n=a.length,r=Math.ceil(sig*3),k:number[]=[];let s=0;for(let i=-r;i<=r;i++){const w=Math.exp(-i*i/(2*sig*sig));k.push(w);s+=w}const o=new Float64Array(n);for(let i=0;i<n;i++){let v=0;for(let j=-r;j<=r;j++)v+=a[clamp(i+j,0,n-1)]*k[j+r];o[i]=v/s}return o}
export function camera(c:LatLng,h:number,T:number,b:number,asp:number,sx=0,sy=0):Camera{
  const d=h*RAD/2/Math.tan(FOV/2),la=c[0]*RAD,lo=c[1]*RAD,sl=Math.sin(la),cl=Math.cos(la),so=Math.sin(lo),co=Math.cos(lo);
  const C:V3=[cl*co,cl*so,sl],E:V3=[-so,co,0],N:V3=[-sl*co,-sl*so,cl];
  const f:V3=[Math.sin(b)*Math.sin(T),Math.cos(b)*Math.sin(T),-Math.cos(T)],e=scale(f,-d),r:V3=[Math.cos(b),-Math.sin(b),0],u=cross(r,f);
  const s=1/Math.tan(FOV/2),n=d*.02,fa=d*8+2.5;
  // clip = P * V * (local position)
  const V=[r,u,scale(f,-1)],t=V.map(v=>-dot(v,e));
  const A=(fa+n)/(n-fa),B=2*fa*n/(n-fa);
  const R=[0,1,2,3].map(j=>{const v0=j<3?V[0][j]:t[0],v1=j<3?V[1][j]:t[1],v2=j<3?V[2][j]:t[2];return[v0*s/asp-v2*sx,v1*s-v2*sy,v2*A+(j===3?B:0),-v2]});
  const local=(P:V3):V3=>{const q=add(P,C,-1);return[dot(q,E),dot(q,N),dot(q,C)]};
  const eyeW=add(add(add(C,E,e[0]),N,e[1]),C,e[2]);
  return{h,d,C,E,N,f,e,r,u,sx,sy,asp,R,local,eyeW,M:new Float32Array(R.flat()),
    project(P){const q=local(P),c=[0,1,2,3].map(i=>R[0][i]*q[0]+R[1][i]*q[1]+R[2][i]*q[2]+R[3][i]);if(c[3]<=0)return null;
      const v=add(P,eyeW,-1),a=dot(v,v),tc=-dot(eyeW,v)/a;if(tc>0&&tc<1-1e-5&&dot(add(eyeW,v,tc),add(eyeW,v,tc))<1-1e-7)return null;return[c[0]/c[3]*.5+.5,.5-c[1]/c[3]*.5]}};
}
function tiltFor(h:number,want:number){ // tilt until the curved horizon sits near the top of the frame
  const d=h*RAD/2/Math.tan(FOV/2),lim=Math.atan(Math.tan(FOV/2)*want);let a=0,b=.95;
  for(let i=0;i<18;i++){const T=(a+b)/2,ex=-Math.sin(T)*d,ez=Math.cos(T)*d+1,k=Math.hypot(ex,ez);const phi=T+Math.atan2(-ex,ez)*-1;const hor=Math.asin(1/k)-phi;if(hor>lim)a=T;else b=T}
  return (a+b)/2;
}
const FACT=(k:number)=>{const f=k/40075;return f>=1.8?`${f.toFixed(1)} times around the Earth`:f>=.95?'all the way around the Earth':f>=.7?'about three quarters of the way around the Earth':f>=.6?'about two thirds of the way around the Earth':f>=.42?'about halfway around the Earth':f>=.29?'about a third of the way around the Earth':f>=.21?'about a quarter of the way around the Earth':`${Math.max(1,Math.round(f*100))}% of the way around the Earth`};

export function buildFilm(year:Year,sel:Trip[],opt:FilmOptions):Film{
  const portrait=opt.shape==='portrait',W=portrait?1080:1920,H=portrait?1920:1080,asp=W/H,vk=portrait?1.62:1;
  const homeV=vec(sel[0]?sel[0].home.p:year.home!.p),y0=Date.UTC(year.year,0,1),yd=(Date.UTC(year.year+1,0,1)-y0)/DAY;
  const doy=(t:number)=>clamp((t-y0)/DAY,0,yd);
  // ---- pacing
  const raw=sel.map(t=>1.7+t.legs.reduce((s,l)=>s+Math.min(l.mode==='plane'?3.4:4.6,1.05+.42*(l.km/100)**.62)+.5,0));
  const sum=raw.reduce((a,b)=>a+b,0),k=clamp(56/sum,.5,1);
  let t0=T_IN;const trips=sel.map((t,i)=>{
    const len=Math.max(4.2,raw[i]*k),T={src:t,name:t.title,km:t.km,t0,t1:t0+len,runs:[]}as unknown as FilmTrip;t0+=len;
    const fixed=1.5,w=t.legs.map(l=>Math.min(l.mode==='plane'?3.4:4.6,1.05+.42*(l.km/100)**.62)),pause=.5*k,avail=len-fixed-pause*(t.legs.length-1),ws=w.reduce((a,b)=>a+b,0);
    let c=T.t0+.85;T.V=[];T.lift=[];T.tm=[];T.day=[];T.s=[];let S=0;
    t.legs.forEach((l,j)=>{
      const d=avail*w[j]/ws,tot=l.cum[l.cum.length-1],D=angle(l.line[0].v,l.line[l.line.length-1].v),i0=T.V.length;
      l.line.forEach((q,n)=>{const u=l.cum[n]/tot,e=invEase(u);T.V.push(q.v);T.lift.push(l.mode==='plane'?Math.sin(Math.PI*u)*Math.min(.09,D*.16):0);T.tm.push(c+d*e);T.day.push(doy(mix(l.s,Math.max(l.e,l.s),e)));if(n)S+=angle(l.line[n-1].v,q.v);T.s.push(S)});
      T.runs.push({mode:l.mode,a:c,b:c+d,i0,i1:T.V.length-1,s0:T.s[i0],s1:S,ext:D/RAD});c+=d+pause;
    });
    for(let n=1;n<T.day.length;n++)T.day[n]=Math.max(T.day[n],T.day[n-1]);
    for(let n=1;n<T.tm.length;n++)if(T.tm[n]<=T.tm[n-1])T.tm[n]=T.tm[n-1]+1e-4;
    T.P=T.V.map((v,n)=>scale(v,1+T.lift[n]));
    let from=0;T.stops=t.stops.filter(s=>s.on).map((s):FilmStop=>{const v=vec(s.p);let b=-1,bd=9;for(let n=from;n<T.V.length;n++){const d=angle(v,T.V[n]);if(d<bd-1e-6){bd=d;b=n}}if(b>=0&&bd<60/6371)from=b;return{name:s.name,v,at:T.tm[Math.max(b,0)],near:bd*6371}});
    const mid=norm([...T.stops.map(s=>s.v),homeV].reduce((a,b)=>add(a,b)));let m=0;for(const v of T.V)m=Math.max(m,angle(mid,v));T.mid=mid;T.ext=Math.max(.6,2*m/RAD);
    return T;
  });
  const fin=t0,dur=fin+T_FIN,n=Math.ceil(dur*HZ)+2;
  // ---- everything the finale must hold
  const all=[homeV,...trips.flatMap(t=>t.V)];let fc=norm(all.reduce((a,b)=>add(a,b)));for(let i=0;i<60;i++){let far=all[0],fd=0;for(const v of all){const d=angle(fc,v);if(d>fd){fd=d;far=v}}fc=slerp(fc,far,.12/(1+i*.3))}
  let fr=0;for(const v of all)fr=Math.max(fr,angle(fc,v));const fext=clamp(2*fr/RAD,2,140);
  // ---- tracks
  const lh=new Float64Array(n),cx=new Float64Array(n),cy=new Float64Array(n),cz=new Float64Array(n),day=new Float64Array(n),ti=new Float64Array(n),sx=new Float64Array(n),sy=new Float64Array(n);
  const home=unvec(homeV),globe=portrait?255:168,first=trips[0];
  const hop=(T:FilmTrip)=>clamp(T.ext*.8,2.4,40)*vk;
  let pd=0,pt=T_IN*.55;const dk:XY[]=[[0,0],[pt,0]];
  for(const T of trips){dk.push([T.tm[0],T.day[0]]);for(let i=1;i<T.tm.length;i+=1)dk.push([T.tm[i],T.day[i]])}
  dk.push([fin+1.2,yd]);const dx=dk.map(a=>a[0]),dy=dk.map(a=>a[1]);for(let i=1;i<dy.length;i++)dy[i]=Math.max(dy[i],dy[i-1]);
  for(let i=0;i<n;i++){
    const t=i/HZ;let c:V3,h:number;day[i]=lerpAt(dx,dy,t);
    if(t<T_IN){const z=ss(1.9,T_IN+.3,t);h=Math.exp(mix(Math.log(globe),Math.log(first?hop(first):20),z));c=vec([mix(home[0]*.55+6,home[0],ss(1.5,T_IN,t)),home[1]-52*(1-ss(-1.5,T_IN-.9,t))])}
    else if(t<fin){
      const T=trips.find(q=>t<q.t1)||trips[trips.length-1],p=pathAt(T,t);const r=T.runs.reduce((a,q)=>t>=q.a-.4?q:a,T.runs[0]);
      h=clamp(r.ext*.85+1.5,2.3,Math.min(62,T.ext*.95+1.6))*vk;const f=1-clamp(h/vk/(T.ext*2.1),0,.72);c=slerp(T.mid,norm(p.V),f);
    }else{const z=ss(dur-5.4,dur-1,t);h=Math.exp(mix(Math.log(clamp(fext*(portrait?3.25:2.2),7,portrait?230:150)),Math.log(portrait?235:140),z));c=slerp(fc,homeV,ss(dur-5.4,dur-3,t)*.6)}
    lh[i]=Math.log(h);[cx[i],cy[i],cz[i]]=c;
  }
  const sg=.58*HZ,LH=smooth(lh,sg),X=smooth(cx,sg*.8),Y=smooth(cy,sg*.8),Z=smooth(cz,sg*.8);
  for(let i=0;i<n;i++){
    const t=i/HZ,h=Math.exp(LH[i]),a=ss(T_IN-1.4,T_IN+1.2,t)*(1-ss(fin-.5,fin+1.6,t));ti[i]=mix(.03,Math.min(.9,tiltFor(h,portrait?.80:.80)),a);
    const f1=ss(fin,fin+2.2,t),out=ss(dur-5.2,dur-3,t);
    if(portrait){sy[i]=-.22*(1-ss(3.6,5.6,t))+.10*a-.33*f1*(1-out)+.10*out}
    else{sx[i]=.42*(1-ss(3.4,5.4,t))+.30*f1*(1-out);sy[i]=-.04*a}
  }
  const TI=smooth(ti,.4*HZ);
  const at=(a:Float64Array,t:number)=>{const x=clamp(t*HZ,0,n-1.001),i=Math.floor(x);return mix(a[i],a[i+1],x-i)};
  const cum=[0];for(let i=0;i<yd;i++)cum.push(cum[i]+(year.days[i]||0));
  const film={W,H,asp,portrait,dur,fin,tIn:T_IN,trips,year,yd,opt,homeV,homeName:sel[0]?sel[0].home.n:year.home?.n||'Home',cum,fact:FACT(year.km),fext,
    cam:(t:number)=>{const c=unvec([at(X,t),at(Y,t),at(Z,t)]);return camera(c,Math.exp(at(LH,t)),at(TI,t),7*RAD*ss(T_IN-1,T_IN+2,t)*(1-ss(fin-.5,fin+2,t)),asp,at(sx,t),at(sy,t))},
    dayAt:(t:number)=>at(day,t),unit:Math.min(W,H)/1080}as unknown as Film;
  labels(film);
  film.countries=[...new Set([sel[0]?.home.cc,...sel.flatMap(t=>t.stops.map(s=>s.cc))].filter(Boolean)as string[])];
  // rectangle around everything seen up close, for the detailed coast
  const ll=all.map(unvec);let lo0=1e9,lo1=-1e9,la0=90,la1=-90;for(const[a,o]of ll){let d=((o-home[1]+540)%360)-180;lo0=Math.min(lo0,d);lo1=Math.max(lo1,d);la0=Math.min(la0,a);la1=Math.max(la1,a)}
  const pad=Math.max(4,Math.min(14,(lo1-lo0)*.35));film.bounds={lo0:home[1]+lo0-pad*1.4,lo1:home[1]+lo1+pad*1.4,la0:Math.max(-85,la0-pad),la1:Math.min(85,la1+pad*1.3)};
  film.cues={dur,web:T_IN,mid:trips[Math.floor(trips.length/2)]?.t0??fin,finale:fin,bells:trips.flatMap(T=>T.stops.map((s,i):[number,number]=>[s.at,[74,81,77,84,86,79,81,88][i%8]])).concat([[1.4,69],[fin+1.5,81],[dur-4,77]]),swells:[T_IN+.4,...trips.slice(1).map(t=>t.t0),fin+.6]};
  return film;
}
// gentle start and stop on every leg
const ease=(x:number)=>mix(x,ss(0,1,x),.75);
function invEase(u:number){let a=0,b=1;for(let i=0;i<22;i++){const m=(a+b)/2;if(ease(m)<u)a=m;else b=m}return(a+b)/2}
export function pathAt(T:FilmTrip,t:number){
  const A=T.tm;if(t<=A[0])return{V:T.V[0],P:T.P[0],s:T.s[0],lift:0};const e=A.length-1;if(t>=A[e])return{V:T.V[e],P:T.P[e],s:T.s[e],lift:0};
  let l=0,h=e;while(h-l>1){const m=(l+h)>>1;if(A[m]<=t)l=m;else h=m}const u=(t-A[l])/(A[h]-A[l]);
  return{V:add(scale(T.V[l],1-u),T.V[h],u),P:add(scale(T.P[l],1-u),T.P[h],u),s:mix(T.s[l],T.s[h],u),lift:mix(T.lift[l],T.lift[h],u)};
}
export function pathAtS(T:FilmTrip,s:number){const A=T.s,e=A.length-1;s=clamp(s,A[0],A[e]);let l=0,h=e;while(h-l>1){const m=(l+h)>>1;if(A[m]<=s)l=m;else h=m}const u=(s-A[l])/((A[h]-A[l])||1);return add(scale(T.P[l],1-u),T.P[h],u)}
// ---- choose a side for each label once, so names never jump about
type Box=[number,number,number,number];
function place(items:{name:string;xy:XY|null}[],size:number,W:number,H:number,taken:Box[]=[]):(Label|null)[]{
  const boxes=[...taken],o:(Label|null)[]=[],dots=items.map((i):Box|null=>i.xy&&[i.xy[0]*W-size*.3,i.xy[1]*H-size*.3,i.xy[0]*W+size*.3,i.xy[1]*H+size*.3]),hit=(a:Box,q:Box|null)=>q&&a[0]<q[2]&&a[2]>q[0]&&a[1]<q[3]&&a[3]>q[1];
  for(const it of items){
    if(!it.xy){o.push(null);continue}const x=it.xy[0]*W,y=it.xy[1]*H,w=it.name.length*size*.56,h=size*1.05,g=size*.42;let ok:Label|null=null;
    for(const[side,bx,by,al,tx,ty]of[['r',x+g,y-h/2,'l',g,size*.36],['l',x-g-w,y-h/2,'r',-g,size*.36],['t',x-w/2,y-g-h,'c',0,-g-size*.1],['b',x-w/2,y+g,'c',0,g+size*.78]]as[string,number,number,Label['al'],number,number][]){
      const b:Box=[bx,by,bx+w,by+h];if(b[0]<W*.02||b[2]>W*.98)continue;const c:Box=[b[0]-size*.25,b[1],b[2]+size*.25,b[3]];if(boxes.some(q=>hit(c,q))||dots.some((q,j)=>items[j]!==it&&hit(c,q)))continue;ok={al,tx,ty};boxes.push(b);break}
    o.push(ok);
  }
  return o;
}
function labels(F:Film){
  const S=F.portrait?46:36;
  for(const T of F.trips){const cam=F.cam((T.t0+T.t1)/2);const it=[{name:F.homeName,v:F.homeV},...T.stops].map(s=>({name:s.name,xy:cam.project(s.v)}));const p=place(it,S,F.W,F.H);T.homeLab=p[0]||{al:'l',tx:S*.42,ty:S*.36};T.stops.forEach((s,i)=>{s.lab=p[i+1]||(it[i+1].xy?null:{al:'l',tx:S*.42,ty:S*.36})})}
  const cam=F.cam(F.fin+4.5),seen=new Map<string,FilmStop>();for(const T of F.trips)for(const s of T.stops)if(!seen.has(s.name))seen.set(s.name,s);
  const list:{name:string;v:V3;home?:boolean}[]=[{name:F.homeName,v:F.homeV,home:true},...[...seen.values()].map(s=>({name:s.name,v:s.v}))];const p=place(list.map(s=>({name:s.name,xy:cam.project(s.v)})),F.portrait?34:27,F.W,F.H);
  F.finLabels=list.map((s,i)=>({...s,lab:p[i]})).filter(s=>s.lab)as Film['finLabels'];
}
