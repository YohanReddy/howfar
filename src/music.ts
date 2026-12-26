// The score is synthesised here, timed to the film, so there is nothing to license.
import type {Cues} from './types.ts';
type Envelope=(p:AudioParam,t:number,d:number,g:number)=>void;
const SR=48000,f=(m:number)=>440*2**((m-69)/12);
export async function score(c:Cues){
  const D=c.dur,x=new OfflineAudioContext(2,Math.ceil(D*SR),SR);let seed=3;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const master=x.createGain(),comp=x.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3;const hp=x.createBiquadFilter();hp.type='highpass';hp.frequency.value=30;
  master.gain.setValueAtTime(0,0);master.gain.linearRampToValueAtTime(1.15,1.5);master.gain.setValueAtTime(1.15,D-3.6);master.gain.linearRampToValueAtTime(0,D-.05);master.connect(hp).connect(comp).connect(x.destination);
  const wetIn=x.createGain(),dry=x.createGain(),rev=x.createConvolver(),wet=x.createGain();dry.gain.value=.75;wet.gain.value=.55;
  const n=Math.floor(3.4*SR),ir=x.createBuffer(2,n,SR);for(let ch=0;ch<2;ch++){const a=ir.getChannelData(ch);let lp=0;for(let i=0;i<n;i++){lp+=((rnd()*2-1)-lp)*.42;a[i]=lp*Math.exp(-i/SR*1.9)}}rev.buffer=ir;
  wetIn.connect(dry).connect(master);wetIn.connect(rev).connect(wet).connect(master);
  const wave=(k:number,p:number)=>{const im=new Float32Array(k+1);for(let i=1;i<=k;i++)im[i]=1/i**p;return x.createPeriodicWave(new Float32Array(k+1),im,{disableNormalization:true})};
  const Wp=wave(6,2.1),Wf=wave(7,1.9);
  const voice=(w:OscillatorType|PeriodicWave,fr:number,t:number,d:number,g:number,env:Envelope,to:AudioNode=wetIn,pan=0)=>{if(t<0||t>=D)return;const o=x.createOscillator();if(typeof w==='string')o.type=w as OscillatorType;else o.setPeriodicWave(w);o.frequency.value=fr;const a=x.createGain();env(a.gain,t,d,g);let z:AudioNode=o.connect(a);if(pan){const p=x.createStereoPanner();p.pan.value=pan;z=z.connect(p)}z.connect(to);o.start(t);o.stop(Math.min(D,t+d));o.onended=()=>{o.disconnect();a.disconnect()};return o};
  const padE:Envelope=(p,t,d,g)=>{p.setValueAtTime(0,t);p.linearRampToValueAtTime(g,t+Math.min(1.8,d/3));p.setValueAtTime(g,t+d-2.2);p.linearRampToValueAtTime(0,t+d-.01)};
  const pluck=(q:number):Envelope=>(p,t,d,g)=>{p.setValueAtTime(0,t);p.linearRampToValueAtTime(g,t+.006);p.setTargetAtTime(0,t+.006,1/q)};
  const CH:[number,number[]][]=[[38,[57,62,64,69]],[34,[58,62,65,69]],[41,[57,60,64,67]],[36,[55,60,62,67]]],B=4,nb=Math.ceil(D/B),SEQ=[0,2,1,3,2,1,3,2,0,3,1,2,3,1,2,3];
  const nz=x.createBuffer(1,SR*3,SR);{const a=nz.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=rnd()*2-1}
  const noise=(t:number,d:number,lo:number,hi:number,env:Envelope,g:number,to:AudioNode,pan=0)=>{if(t<0||t>=D)return;const s=x.createBufferSource();s.buffer=nz;const b=x.createBiquadFilter();b.type='bandpass';b.frequency.value=Math.sqrt(lo*hi);b.Q.value=Math.sqrt(lo*hi)/(hi-lo);const a=x.createGain();env(a.gain,t,d,g);const p=x.createStereoPanner();p.pan.value=pan;s.connect(b).connect(a).connect(p).connect(to);s.start(t,rnd());s.stop(Math.min(D,t+d))};
  const bar=(b:number)=>{
    const t=b*B,last=t>=D-B*2.2,[r,c_]=last?CH[2]:CH[b%4],lev=t<c.web-1?.5:t<c.mid?.8:1;
    c_.forEach((m,i)=>{for(const det of[-.0025,.0025])voice(Wp,f(m)*(1+det),t,Math.min(B+2.2,D-t+2.3),.042*lev,padE,wetIn,(i-1.5)*.4)});
    if(t>=c.web-1)voice('sine',f(r),t,B+1,.13*lev,(p,t,d,g)=>{p.setValueAtTime(0,t);p.linearRampToValueAtTime(g,t+.3);p.setValueAtTime(g,t+d-1);p.linearRampToValueAtTime(0,t+d-.01)},master);
    const n=last||t<c.web-1?2:t>=c.finale+2?4:t<c.mid?8:16;
    for(let k=0;k<n;k++)voice(Wf,f(c_[SEQ[k%16]]+12+(k%4===3?12:0)),t+k*B/n+rnd()*.012,2.8,(.075+.028*((k%4===0)as unknown as number))*(n===16?.8:1),pluck(2.2),wetIn,rnd()-.5);
    if(t>=c.web-.5&&t<c.finale){for(let k=0;k<4;k++){const s=t+k*B/4;const o=voice('sine',55,s,.35,.17*lev,pluck(13),master);if(o){o.frequency.setValueAtTime(85,s);o.frequency.exponentialRampToValueAtTime(45,s+.09)}}const q=t<c.mid?8:16;for(let k=0;k<q;k++)noise(t+k*B/q,.08,5000,15000,pluck(60),.035*(1+.8*(k%2)),master,.3*(k%2?-1:1))}
  };
  const bell=([t,m]:[number,number])=>{for(const[r,q,a]of[[1,1.2,1],[2.76,2.4,.35],[5.4,4.5,.14]])voice('sine',f(m)*r,t,3.8,.07*a,pluck(q),wetIn,.2)};
  const swell=(t:number)=>noise(t-2.4,2.4,300,2600,(p,t,d,g)=>{p.setValueAtTime(.0001,t);p.exponentialRampToValueAtTime(g,t+d-.12);p.linearRampToValueAtTime(0,t+d)},.10,wetIn);
  // Make each bar's notes just before they sound: thousands of idle notes would make this several times slower.
  const jobs:[number,()=>void][]=[];for(let b=0;b<nb;b++)jobs.push([b*B,()=>bar(b)]);for(const q of c.bells)jobs.push([q[0],()=>bell(q)]);for(const t of c.swells)jobs.push([t-2.4,()=>swell(t)]);
  const slots=new Map<number,(()=>void)[]>();for(const[t,j]of jobs){const k=(x.suspend as unknown)?Math.max(0,Math.floor(t)-1):0;if(k<D-.1)slots.set(k,[...(slots.get(k)||[]),j])}
  for(const[k,js]of slots)if(k===0)js.forEach(j=>j());else x.suspend(k).then(()=>{js.forEach(j=>j());x.resume()});
  const buf=await x.startRendering();let pk=0;for(let ch=0;ch<2;ch++)for(const v of buf.getChannelData(ch))pk=Math.max(pk,Math.abs(v));const g=.84/(pk||1);for(let ch=0;ch<2;ch++){const a=buf.getChannelData(ch);for(let i=0;i<a.length;i++)a[i]*=g}
  return buf;
}
