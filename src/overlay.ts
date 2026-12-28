import {ss,mix,clamp} from './geo.ts';
import type {Camera,Film,Label,Mode,Style,V3,XY,Year} from './types.ts';
const FF="'Inter Variable',Inter,system-ui,sans-serif";
const io=(t:number,a:number,b:number,f=.7)=>ss(a,a+f,t)*(1-ss(b-f,b,t));
const MON=['January','February','March','April','May','June','July','August','September','October','November','December'];
const nf=(n:number)=>Math.round(n).toLocaleString('en-US');
const BY:Record<Mode,string>={plane:'by air',train:'by train',metro:'by metro',car:'by road',bus:'by bus',motorbike:'by motorbike',bicycle:'by bicycle',ferry:'by boat',walk:'on foot'};
export function dateRange(a:number,b:number){const x=new Date(a),y=new Date(b),d=x.getUTCDate(),e=y.getUTCDate(),m=MON[x.getUTCMonth()],n=MON[y.getUTCMonth()];return m===n?(d===e?`${d} ${m}`:`${d} – ${e} ${m}`):`${d} ${m} – ${e} ${n}`}
export function overlay(x:CanvasRenderingContext2D,F:Film,t:number,st:Style,cam:Camera,W:number){
  const P=F.portrait,k=W/F.W,o=F.opt;x.save();x.scale(k,k);x.textBaseline='alphabetic';
  const text=(s:string,X:number,Y:number,size:number,a:number,col=st.paper,al:Label['al']='l',wt=500,halo=true)=>{if(a<=.004||!s)return;x.globalAlpha=a;x.font=`${wt} ${size}px ${FF}`;x.textAlign=({l:'left',r:'right',c:'center'}as const)[al];x.letterSpacing=(size>60?-size*.022:0)+'px';if(halo){x.shadowColor=`rgba(${st.shade},.95)`;x.shadowBlur=size*.28*k}x.fillStyle=col;x.fillText(s,X,Y);if(halo){x.fillText(s,X,Y);x.shadowBlur=0}};
  const fit=(s:string,size:number,max:number,wt=500)=>{x.font=`${wt} ${size}px ${FF}`;x.letterSpacing=(size>60?-size*.022:0)+'px';const w=x.measureText(s).width;return w>max?size*max/w:size};
  const grad=(g:CanvasGradient,a:number)=>{if(a<=.004)return;g.addColorStop(0,`rgba(${st.shade},${a})`);g.addColorStop(.45,`rgba(${st.shade},${a*.55})`);g.addColorStop(1,`rgba(${st.shade},0)`);x.globalAlpha=1;x.fillStyle=g;x.fillRect(0,0,F.W,F.H)};
  const hud=io(t,F.tIn+.3,F.fin+.7,.9),fin=F.fin,D=F.dur,out=1-ss(D-4.9,D-4.1,t);
  // quiet areas behind type
  if(P){grad(x.createLinearGradient(0,F.H,0,F.H*.56),.92*hud);grad(x.createRadialGradient(900,270,0,900,270,430),.85*hud);grad(x.createLinearGradient(0,0,0,F.H*.46),.9*ss(fin+1.2,fin+2.4,t)*out)}
  else{grad(x.createLinearGradient(0,F.H,0,F.H*.60),.88*hud);grad(x.createRadialGradient(1760,90,0,1760,90,470),.88*hud);grad(x.createLinearGradient(0,0,F.W*.5,0),.85*ss(fin+1.2,fin+2.4,t)*out)}
  // opening
  const a0=io(t,.9,5.1,1.),y0=-10*ss(.9,5.1,t);
  if(P){text(o.title,540,430+y0,fit(o.title,270,900,600),a0,st.paper,'c',600);text(o.tagline,540,512+y0,fit(o.tagline,40,900),io(t,1.7,5.1,.9),st.paper,'c',400)}
  else{text(o.title,150,560+y0,fit(o.title,230,860,600),a0,st.paper,'l',600);text(o.tagline,158,636+y0,fit(o.tagline,36,800),io(t,1.7,5.1,.9),st.paper,'l',400)}
  // calendar strip and counter
  const dd=F.dayAt(t),i=Math.min(F.cum.length-2,Math.floor(dd)),km=mix(F.cum[i],F.cum[i+1],clamp(dd-i));
  if(hud>0){
    const [x0,x1,yb]=P?[70,940,1512]:[150,1770,1004],bw=(x1-x0)/F.yd;x.shadowBlur=0;
    if(o.dates){
      for(let n=0;n<F.yd;n++){const bh=(P?2:1.5)+(P?50:34)*Math.min(1,Math.pow((F.year.days[n]||0)/1600,.55)),on=n<dd,tr=F.trips.some(T=>n>=Math.floor(T.day[0])&&n<=Math.floor(T.day[T.day.length-1]));x.globalAlpha=hud*(on?.95:.22);x.fillStyle=on&&tr?'#ff5400':st.dim;x.fillRect(x0+n*bw,yb-bh,bw*.62,bh)}
      for(let m=0;m<12;m++){const n=(Date.UTC(F.year.year,m,1)-Date.UTC(F.year.year,0,1))/864e5;text('JFMAMJJASOND'[m],x0+n*bw,yb+(P?32:25),P?21:17,hud*(dd>=n?1:.5),st.dim,'l',500,false)}
      x.globalAlpha=hud;x.fillStyle=st.paper;x.fillRect(x0+dd*bw-1,yb-(P?62:46),P?3:2,P?66:50);
    }
    const [rx,ry,S]=P?[1010,290,78]:[1770,118,58];x.font=`500 ${S*.44}px ${FF}`;x.letterSpacing='0px';const kw=x.measureText('km').width;
    text('km',rx,ry,S*.44,hud,st.paper,'r');(x as {fontVariantNumeric?:string}).fontVariantNumeric='tabular-nums';text(nf(km),rx-kw-S*.2,ry,S,hud,st.paper,'r');
    const T=F.trips.find(q=>t>=q.t0+.4&&t<q.t1);
    if(o.dates){const d=new Date(Date.UTC(F.year.year,0,1)+Math.min(dd,F.yd-.01)*864e5);text(`${d.getUTCDate()} ${MON[d.getUTCMonth()]}`,rx,ry+(P?48:38),P?30:23,hud,st.dim,'r',400)}
    if(T){const r=T.runs.find(q=>t>=q.a-.1&&t<=q.b+.1);if(r)text(BY[r.mode]||'',rx,ry+(P?88:68)-(o.dates?0:P?40:30),P?30:23,hud*io(t,r.a-.1,r.b+.1,.2),st.dim,'r',400)}
  }
  for(const T of F.trips){
    const a=io(t,T.t0+.3,T.t1+.05,.5);if(a<=0)continue;const y=-6*ss(T.t0,T.t1,t),mx=P?870:1150;
    const sub=(o.dates?dateRange(T.src.start,T.src.end)+'   ·   ':'')+nf(T.km)+' km';
    if(P){text(T.name,70,1370+y,fit(T.name,92,mx),a);text(sub,74,1424+y,31,io(t,T.t0+.6,T.t1+.05,.5),st.dim,'l',450)}
    else{text(T.name,150,850+y,fit(T.name,80,mx),a);text(sub,154,898+y,25,io(t,T.t0+.6,T.t1+.05,.5),st.dim,'l',450)}
  }
  // names on the map
  const L=P?40:31,at=(v:V3):XY|null=>{const q=cam.project(v);return q&&[q[0]*F.W,q[1]*F.H]};
  const edge=(p:XY,name:string,lab:Label,S:number)=>{const w=name.length*S*.55,[a,b]=lab.al==='l'?[p[0]+lab.tx,p[0]+lab.tx+w]:lab.al==='r'?[p[0]+lab.tx-w,p[0]+lab.tx]:[p[0]-w/2,p[0]+w/2];let e=ss(8,60,a)*(1-ss(F.W-60,F.W-8,b));
    if(t<fin){const[ya,yb]=P?[1215,1270]:[740,790];e*=P||a<1250?1-ss(ya,yb,p[1]):1-ss(900,950,p[1]);const cx=P?640:1430,cy=P?395:215;if(b>cx)e*=ss(cy-20,cy+25,p[1])}return e};
  const mark=(v:V3,name:string,lab:Label,a:number,S:number,ring=0)=>{if(a<=.004)return;const p=at(v);if(!p)return;a*=edge(p,name,lab,S);if(a<=.004)return;x.shadowBlur=0;
    if(ring>0&&ring<1){x.globalAlpha=(1-ring)*.8*a;x.strokeStyle='#ff5400';x.lineWidth=3;x.beginPath();x.arc(p[0],p[1],6+44*ring,0,7);x.stroke()}
    x.globalAlpha=a;x.fillStyle=st.paper;x.beginPath();x.arc(p[0],p[1],S*.14,0,7);x.fill();text(name,p[0]+lab.tx,p[1]+lab.ty,S,a,st.paper,lab.al,500)};
  for(const T of F.trips){if(t<T.t0||t>T.t1+.4)continue;const off=1-ss(T.t1-.4,T.t1+.2,t);if(o.home)mark(F.homeV,F.homeName,T.homeLab,ss(T.t0+.3,T.t0+.9,t)*off*.92,L*.9);
    for(const s of T.stops)if(s.lab)mark(s.v,s.name,s.lab,ss(s.at-.25,s.at+.3,t)*off,L,ss(s.at-.1,s.at+1.3,t))}
  const fa=ss(fin+1.7,fin+2.6,t)*(1-ss(D-4.8,D-4.1,t));for(const s of F.finLabels)if(!s.home||o.home)mark(s.v,s.name,s.lab,fa,P?33:26);
  // totals
  const f0=fin+1.6,u=ss(f0,f0+2.2,t),fA=ss(f0,f0+.8,t)*out,Y=F.year,st_=stats(Y);
  const big=nf(F.cum[F.cum.length-1]*u)+' km',bigF=nf(F.cum[F.cum.length-1])+' km';
  if(P){text(big,540,420,fit(bigF,150,900,600),fA,st.paper,'c',600);text(F.fact,540,490,fit(F.fact,38,900),ss(f0+1.4,f0+2.2,t)*out,st.paper,'c',400);
    st_.forEach(([b,s],n)=>{const X=540+(n-(st_.length-1)/2)*330,a=ss(f0+2.2+n*.5,f0+3+n*.5,t)*out;text(b,X,640,54,a,st.paper,'c');text(s,X,684,26,a,st.dim,'c',500)})}
  else{text(big,150,350,fit(bigF,118,700,600),fA,st.paper,'l',600);text(F.fact,155,408,fit(F.fact,31,640),ss(f0+1.4,f0+2.2,t)*out,st.paper,'l',400);
    st_.forEach(([b,s],n)=>{const a=ss(f0+2.2+n*.5,f0+3+n*.5,t)*out;text(b,150,540+n*140,62,a);text(s,154,576+n*140,23,a,st.dim,'l',450)})}
  text(o.ending,F.W/2,P?1440:850,fit(o.ending,P?84:72,F.W*.84),ss(D-3.9,D-3,t)*(1-ss(D-1.3,D-.4,t)),st.paper,'c',500);
  // the map and city licences ask for a visible credit, and a saved video has no page around it to carry one
  text('Map: amcharts.com  ·  Cities: geonames.org, CC BY 4.0',F.W/2,P?1850:1040,P?26:20,ss(f0,f0+.8,t),st.dim,'c',450);
  const fade=Math.max(1-ss(0,.9,t),ss(D-1.4,D-.15,t));if(fade>0){x.globalAlpha=fade;x.shadowBlur=0;x.fillStyle=`rgb(${st.bg.map(c=>Math.round(c*255)).join()})`;x.fillRect(0,0,F.W,F.H)}
  x.restore();
}
export function stats(Y:Year){
  const o:[string,string][]=[];const pl=(n:number,a:string,b:string)=>`${n} ${n===1?a:b}`;
  if(Y.countries.length>1)o.push([pl(Y.countries.length,'country','countries'),`${pl(Y.regions,'region','regions')} in all`]);else if(Y.regions>1)o.push([pl(Y.regions,Y.countries[0]==='IN'?'state':'region',Y.countries[0]==='IN'?'states':'regions'),'visited this year']);
  const m=(Object.entries(Y.by)as[Mode,number][]).filter(([k,v])=>k!=='walk'&&k!=='plane'&&v>=20).sort((a,b)=>b[1]-a[1]);const N:Partial<Record<Mode,string>>={train:'by train',car:'by car',motorbike:'by motorbike',metro:'by metro',bus:'by bus',bicycle:'by bicycle',ferry:'by boat'};
  const tr=m.find(e=>e[0]==='train'&&e[1]>300)||m[0];if(tr)o.push([nf(tr[1])+' km',N[tr[0]]!]);
  if(Y.flights)o.push([pl(Y.flights,'flight','flights'),nf(Y.by.plane!)+' km by air']);else{const x=m.find(e=>e!==tr);if(x)o.push([nf(x[1])+' km',N[x[0]]!])}
  return o.slice(0,3);
}
