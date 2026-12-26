import {km,vec,add,norm,unvec,slerp} from './geo.js';
const HR=36e5,DAY=24*HR,FAR=70;
export function cityIndex(tsv){
  const g=new Map();
  for(const l of tsv.split('\n')){const[n,la,lo,p,cc,ad]=l.split('\t');const c={n:n.normalize('NFD').replace(/\u0304/g,'').normalize('NFC'),p:[+la,+lo],pop:+p,cc,ad};const k=Math.floor(la)+','+Math.floor(lo);let b=g.get(k);if(!b)g.set(k,b=[]);b.push(c)}
  const memo=new Map();
  return p=>{
    const key=p[0].toFixed(2)+','+p[1].toFixed(2);if(memo.has(key))return memo.get(key);
    let best=null,bs=-1;const a=Math.floor(p[0]),o=Math.floor(p[1]);
    for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)for(const c of g.get((a+i)+','+((o+j+540)%360-180))||[]){const d=km(p,c.p),s=c.pop/(1+(d/8)**3);if(d<80&&s>bs){bs=s;best=c}}
    memo.set(key,best);return best;
  };
}
const ym=t=>{const d=new Date(t);return d.getUTCFullYear()*12+d.getUTCMonth()};
const yearOf=t=>new Date(t).getUTCFullYear();
const doy=(t,y)=>(t-Date.UTC(y,0,1))/DAY; // t is local milliseconds

// The place slept in most, month by month, so moving city does not look like one endless trip.
function homes(visits){
  const C=[];const M=new Map();
  for(const v of visits){
    let c=C.find(c=>km(c.p,v.p)<25);if(!c)C.push(c={p:v.p,i:C.length});
    let t=v.s;const w=v.type==='home'?3:1;
    while(t<v.e){const m=ym(t+v.off*6e4),d=new Date(t+v.off*6e4),nx=Math.min(v.e,Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)-v.off*6e4);let r=M.get(m);if(!r)M.set(m,r=new Map());r.set(c.i,(r.get(c.i)||0)+(nx-t)*w);t=Math.max(nx,t+1)}
  }
  const memo=new Map();
  return m=>{
    if(memo.has(m))return memo.get(m);
    const s=new Map();for(let k=-2;k<3;k++)for(const[i,x]of M.get(m+k)||[])s.set(i,(s.get(i)||0)+x*(k?0.6:1));
    let b=null,bs=0;for(const[i,x]of s)if(x>bs){bs=x;b=C[i]}
    const r=b?b.p:null;memo.set(m,r);return r;
  };
}
const speed=(d,ms)=>d/Math.max(ms/HR,.05);
const lowerBound=(a,t)=>{let l=0,h=a.length;while(l<h){const m=(l+h)>>1;if(a[m].t<t)l=m+1;else h=m}return l};

export function analyse(data,city){
  const {visits,acts,pts}=data;
  const home=homes(visits.length?visits:acts.map(a=>({s:a.s,e:a.s+HR,off:a.off,p:a.a})));
  const priv=[...data.priv];
  for(const v of visits)if(v.type&&!priv.some(p=>km(p,v.p)<.5))priv.push(v.p);
  const years=new Map();
  const Y=y=>{if(!years.has(y))years.set(y,{year:y,days:new Float64Array(367),km:0,by:{},flights:0,regions:new Map(),countries:new Set(),trips:[],home:null});return years.get(y)};
  for(const a of acts){
    const t=a.s+a.off*6e4,y=Y(yearOf(t)),d=km(a.a,a.b),m=isFlight(a,d)?'plane':a.mode||'car';
    if(m!=='plane'&&speed(a.km,a.e-a.s)>350)continue; // GPS jump, not a journey
    a.mode=m;y.km+=a.km;y.by[m]=(y.by[m]||0)+a.km;if(m==='plane')y.flights++;y.days[Math.floor(doy(t,y.year))]+=a.km;
  }
  for(const v of visits){const y=Y(yearOf(v.s+v.off*6e4));if(v.e-v.s<HR/2)continue;const c=city(v.p);if(c){y.countries.add(c.cc);y.regions.set(c.cc+'.'+c.ad,1)}}
  for(const y of years.values()){const n={};for(let m=0;m<12;m++){const h=home(y.year*12+m);if(!h)continue;const c=city(h);if(c){n[c.n+c.cc]=n[c.n+c.cc]||{c,k:0};n[c.n+c.cc].k++}}const b=Object.values(n).sort((a,b)=>b.k-a.k)[0];y.home=b?b.c:null}
  // away stretches
  let cur=null,lastNear=null;
  const close=v=>{if(cur){cur.end=v?v.s:cur.v[cur.v.length-1].e;const t=makeTrip(cur,acts,pts,city,priv);if(t){const y=Y(t.year);t.id=`${t.year}-${y.trips.length}`;y.trips.push(t)}cur=null}};
  for(const v of visits){
    const h=home(ym(v.s+v.off*6e4));if(!h)continue;
    if(km(h,v.p)>FAR){if(!cur)cur={home:h,start:lastNear?Math.max(lastNear.e,v.s-3*DAY):v.s-DAY/2,v:[]};cur.v.push(v)}
    else{close(v);lastNear=v}
  }
  close(null);
  const o=[...years.values()].filter(y=>y.km>1||y.trips.length).sort((a,b)=>b.year-a.year);
  for(const y of o){
    y.regions=y.regions.size;y.countries=[...y.countries];y.days=Array.from(y.days);
    const by=[...y.trips].sort((a,b)=>b.score-a.score),rank=by.filter((t,i)=>i<3||(i<6&&t.score>by[0].score*.28));y.trips.forEach(t=>t.on=rank.includes(t));
  }
  return o;
}
const isFlight=(a,d)=>a.mode==='plane'||(d>250&&speed(d,a.e-a.s)>230);

function makeTrip(c,acts,pts,city,priv){
  const {home,start,end}=c;if(end-start>75*DAY)return null;
  const hc=city(home)||{n:'Home',p:home,cc:'',ad:''};
  const L=[];let at=home,atT=start;
  const near=(s,e)=>{const o=[];for(let i=lowerBound(pts,s);i<pts.length&&pts[i].t<=e;i++)o.push(pts[i]);return o};
  const push=(mode,a,b,s,e,off,offE)=>{const P=mode==='plane'?[]:near(s,e);L.push({mode,s,e,off,offE,P:[{t:s,p:a},...P,{t:e,p:b}]})};
  const gap=(p,t,off)=>{const d=km(at,p);if(d>8){const fl=(d>400&&speed(d,t-atT)>280)||(!L.length&&d>300&&t-atT<HR*.75);push(fl?'plane':null,at,p,atT,t,off,off)}};
  for(const a of acts){
    if(a.e<=start)continue;if(a.s>=end)break;
    const d=km(a.a,a.b);if(a.mode!=='plane'&&speed(d,a.e-a.s)>350)continue;
    gap(a.a,a.s,a.off);push(a.mode,a.a,a.b,a.s,a.e,a.off,a.offE);at=a.b;atT=a.e;
  }
  const lv=c.v[c.v.length-1];gap(home,Math.max(end,atT+HR),lv.off);
  // phones often lose track around airports: fold an untracked hop next to a flight into the flight
  for(let i=L.length-1;i>=0;i--){
    const l=L[i];if(l.mode!==null)continue;const nx=L[i+1],pv=L[i-1],d=km(l.P[0].p,l.P[l.P.length-1].p);
    if(d<40||l.P.length>2+d/12)continue;
    if(nx&&nx.mode==='plane'){nx.P.unshift(l.P[0]);L.splice(i,1)}else if(pv&&pv.mode==='plane'){pv.P.push(l.P[l.P.length-1]);L.splice(i,1)}
  }
  // stops, named by city
  const S=new Map();
  for(const v of c.v){const n=city(v.p);if(!n)continue;let s=S.get(n);if(!s)S.set(n,s={name:n.n,p:n.p,cc:n.cc,dwell:0,t:v.s,far:km(home,n.p)});s.dwell+=(v.e-v.s)/HR}
  let stops=[...S.values()];if(!stops.length)return null;
  const top=[...stops].sort((a,b)=>b.dwell-a.dwell);
  const keep=[];for(const s of top){if(keep.length>=8)break;if(keep.length&&s.dwell<3)continue;if(keep.some(k=>km(k.p,s.p)<20))continue;keep.push(s)}
  stops=keep.sort((a,b)=>a.t-b.t).map(s=>({...s,on:true}));
  const ext=Math.max(...stops.map(s=>s.far));
  // one continuous path
  const nodes=[];const spacing=Math.max(.6,ext*.006);
  const legs=[];
  for(const l of L){
    let P=l.P;
    if(l.mode!=='plane'){
      P=P.filter((q,i)=>i===0||i===P.length-1||!priv.some(h=>km(h,q.p)<2.5));
      for(let k=0;k<3;k++)P=P.filter((q,i,a)=>{if(!i||i===a.length-1)return true;const x=km(a[i-1].p,q.p),y=km(q.p,a[i+1].p),z=km(a[i-1].p,a[i+1].p);return!(x+y>2.4*z+Math.max(4,ext*.02)||speed(x,q.t-a[i-1].t)>350&&x>5)});
    }
    let span=0;for(const q of P)span=Math.max(span,km(P[0].p,q.p));
    if(l.mode!=='plane'&&span<Math.max(12,Math.min(60,ext*.07)))continue; // pottering about in one place
    const prev=legs[legs.length-1];const m=l.mode||(prev&&prev.mode!=='plane'?prev.mode:'car');
    const atStop=prev&&stops.some(s=>km(s.p,prev.P[prev.P.length-1].p)<18);
    if(prev&&prev.mode===m&&m!=='plane'&&!atStop){prev.P.push(...P);prev.e=l.e+l.offE*6e4}else legs.push({mode:m,P:[...P],s:l.s+l.off*6e4,e:l.e+l.offE*6e4});
  }
  if(!legs.length)return null;
  // snap ends to city centres so exact addresses never appear
  const snap=p=>{const n=city(p);if(km(p,hc.p)<40)return hc.p;for(const s of stops)if(km(p,s.p)<18)return s.p;return n&&km(p,n.p)<15?n.p:p};
  let last=hc.p;
  for(let i=0;i<legs.length;i++){
    const l=legs[i];let a=last,b=i===legs.length-1?hc.p:snap(l.P[l.P.length-1].p);
    if(l.mode==='plane'){const s=snap(l.P[0].p);if(km(a,s)>60)a=s}
    const D=km(a,b);let line;
    if(D<20&&l.mode!=='plane'&&!stops.some(s=>km(s.p,a)>25&&l.P.some(q=>km(q.p,s.p)<18)))continue; // a loop back to the same place
    if(l.mode==='plane'){const n=Math.max(16,Math.min(96,Math.round(D/40)));line=Array.from({length:n+1},(_,k)=>({v:slerp(vec(a),vec(b),k/n),u:k/n}))}
    else{
      const Q=[{p:a,t:l.P[0].t}];
      for(const q of l.P.slice(1,-1))if(km(Q[Q.length-1].p,q.p)>=spacing&&km(q.p,b)>=spacing&&(km(q.p,hc.p)>5))Q.push(q);
      Q.push({p:b,t:l.P[l.P.length-1].t});
      line=[];for(let k=0;k<Q.length;k++){const n=k?Math.max(1,Math.ceil(km(Q[k-1].p,Q[k].p)/(spacing*2.5))):1;for(let j=1;j<=n;j++)line.push({v:k?slerp(vec(Q[k-1].p),vec(Q[k].p),j/n):vec(a),u:0})}
      const V=line.map(q=>q.v);for(let r=0;r<3;r++)for(let k=1;k<V.length-1;k++)V[k]=norm(add(add(scaled(V[k],2),V[k-1]),V[k+1]));line.forEach((q,k)=>q.v=V[k]);
    }
    let sum=0;const cum=[0];for(let k=1;k<line.length;k++){sum+=km(unvec(line[k-1].v),unvec(line[k].v));cum.push(sum)}
    if(sum<1){continue}
    nodes.push({mode:l.mode,km:sum,ext:km(a,b),line,cum,s:l.s,e:l.e});last=b;
  }
  if(!nodes.length)return null;
  const y=yearOf(c.v[0].s+c.v[0].off*6e4);
  let dist=0;for(const a of acts)if(a.e>start&&a.s<end)dist+=a.km;
  const S0=c.start+c.v[0].off*6e4,E0=end+lv.off*6e4;
  return{year:y,home:hc,start:Math.max(S0,nodes[0].s-HR),end:Math.max(E0,nodes[nodes.length-1].e),stops,legs:nodes,km:dist||nodes.reduce((s,n)=>s+n.km,0),ext,modes:[...new Set(nodes.map(n=>n.mode))],title:titleOf(stops),score:ext*.6+dist*.5+Math.min(20,(end-start)/DAY)*25};
}
const scaled=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
export function titleOf(stops){
  const s=[...stops].sort((a,b)=>b.dwell-a.dwell).map(x=>x.name);
  return s.length===1?s[0]:s.length===2?`${s[0]} & ${s[1]}`:`${s[0]}, ${s[1]} & more`;
}
