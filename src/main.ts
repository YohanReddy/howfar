import '@fontsource-variable/inter';import './style.css';
import {Renderer,STYLES} from './render.ts';import {buildFilm,camera} from './film.ts';import {overlay,dateRange} from './overlay.ts';import {score} from './music.ts';import {exportFilm,canExport} from './export.ts';import {sampleTimeline} from './sample.ts';
import type {Film,FilmOptions,Scene,States,Style,WorkerJob,WorkerReply,World,Year} from './types.ts';
type Assets=[World,World,States,ArrayBuffer,...unknown[]];
type Settings={y:Year;style:keyof typeof STYLES;shape:FilmOptions['shape'];res:number;home:boolean;dates:boolean};
type Timer=ReturnType<typeof setTimeout>|number;
type Words=Pick<FilmOptions,'title'|'tagline'|'ending'>;
declare global{interface Window{__app?:unknown;__last?:Blob}} // handles for poking at a film in development
const $=<T extends HTMLElement=HTMLElement>(s:string,r:ParentNode=document)=>r.querySelector<T>(s)!,app=$('#app'),base=import.meta.env.BASE_URL==='./'?new URL('./',location.href).pathname:import.meta.env.BASE_URL;
const el=<T extends HTMLElement=HTMLElement>(h:string)=>{const t=document.createElement('template');t.innerHTML=h.trim();return t.content.firstChild as T};
const esc=(s:unknown)=>String(s).replace(/[&<>"]/g,c=>(({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}as Record<string,string>)[c]));
const get=async(p:string,t:'json'|'arrayBuffer'='json')=>{const r=await fetch(base+'data/'+p);if(!r.ok)throw Error('Could not load map data.');return r[t]()};
let assets:Promise<Assets>|null=null;const load=()=>assets||(assets=Promise.all([get('world.json'),get('world-in.json'),get('states.json'),get('vehicles.bin','arrayBuffer'),document.fonts.load("500 40px 'Inter Variable'"),document.fonts.load("600 40px 'Inter Variable'")]).catch(e=>{assets=null;throw e})as Promise<Assets>);
class Screen{ // one renderer plus the canvas that carries the type
  gl:HTMLCanvasElement;cv:HTMLCanvasElement;x:CanvasRenderingContext2D;w!:World;wi!:World;s!:States;r!:Renderer;f!:Film;st!:Style;
  constructor(){this.gl=document.createElement('canvas');this.cv=document.createElement('canvas');this.x=this.cv.getContext('2d',{alpha:false})!}
  async init(){const[w,wi,s,v]=await load();this.w=w;this.wi=wi;this.s=s;this.r=new Renderer(this.gl);this.r.setVehicles(v);return this}
  film(f:Film,style:keyof typeof STYLES){this.f=f;this.st=STYLES[style];this.r.setMap(f.countries[0]==='IN'?this.wi:this.w,this.s,f);this.r.setFilm(f)}
  size(w:number,h:number){if(this.gl.width!==w||this.gl.height!==h){this.gl.width=this.cv.width=w;this.gl.height=this.cv.height=h}}
  draw(t:number){this.r.draw(t,this.st);this.x.drawImage(this.gl,0,0);overlay(this.x,this.f,t,this.st,this.r.cam,this.cv.width)}
  free(){this.r?.g.getExtension('WEBGL_lose_context')?.loseContext()}
}
// the quiet turning globe behind the start page
async function globe(cv:HTMLCanvasElement){
  let r:Renderer|null=null;const s=await new Screen().init().catch(()=>null);if(!s||!cv.isConnected)return s?.free();r=s.r;
  const F:Scene={trips:[],fin:1e9,countries:[],portrait:false,bounds:{lo0:0,lo1:360,la0:-80,la1:80},cam:t=>camera([16,-20+t*3],120,.03,0,cv.width/cv.height,0,-1.32)};
  r.setMap(s.w,s.s,F);r.setFilm(F);const x=cv.getContext('2d')!,still=matchMedia('(prefers-reduced-motion: reduce)').matches,t0=performance.now();
  const tick=()=>{if(!cv.isConnected)return s.free();const k=Math.min(devicePixelRatio||1,1.5),w=Math.round(cv.clientWidth*k),h=Math.round(cv.clientHeight*k);if(w&&h){if(s.gl.width!==w||s.gl.height!==h){s.gl.width=cv.width=w;s.gl.height=cv.height=h}r!.draw(still?0:(performance.now()-t0)/1000,STYLES.black);x.drawImage(s.gl,0,0)}if(!still)requestAnimationFrame(tick)};tick();if(still)addEventListener('resize',tick);
}
function start(msg?:string){
  document.title='Howfar: your year of travel, as a film';
  app.replaceChildren(el(`<main class="start"><canvas class="globe" aria-hidden="true"></canvas><div><p class="brand">Howfar</p><h1>Your year of travel, as a film</h1><p class="lead">Drop in your Google Timeline. This page finds your trips, draws them on a globe and saves a video. It all happens in your browser: <b>your file is never uploaded.</b></p><div class="row"><button class="btn" id="sample">Try it with a made-up year</button></div></div>
  <div><label class="drop"><input type="file" id="file" accept=".json,application/json" multiple><b>Choose your Timeline file</b><span class="dim">or drop it here. It ends in .json</span></label><p class="err" role="alert" hidden></p>
  <div class="help"><details><summary>Get the file on Android</summary><p>Open Settings, then Location, Location services, Timeline. Tap “Export Timeline data” and save the file. Send it to this computer.</p></details><details><summary>Get the file on iPhone</summary><p>In Google Maps, tap your picture, then Your Timeline. Open the menu, choose Location and privacy settings, then “Export Timeline data”.</p></details><details><summary>I have an older Google Takeout</summary><p>Unzip it, open the “Semantic Location History” folder, and choose all the monthly files for a year together.</p></details></div>
  <p class="foot dim">Map data by <a href="https://www.amcharts.com/" target="_blank" rel="noopener">amCharts</a>. City names from <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a>. <a href="data/AMCHARTS-LICENSE.txt" target="_blank">Map licence</a>.</p></div></main>`));
  globe($<HTMLCanvasElement>('.globe'));
  const err=$('.err'),fail=(m:string)=>{err.hidden=false;err.textContent=m;$('.drop b').textContent='Choose your Timeline file';busy=false;$<HTMLInputElement>('#file').value=''};let busy=false;if(msg)fail(msg);
  const go=(files:File[],sample?:unknown)=>{if(busy||(!files.length&&!sample))return;busy=true;err.hidden=true;const w=new Worker(new URL('./worker.ts',import.meta.url),{type:'module'});
    w.onmessage=({data:d}:MessageEvent<WorkerReply>)=>{if(d.step)$('.drop b').textContent=d.step+'…';if(d.error){w.terminate();fail(d.error)}if(d.years){w.terminate();const y=d.years.filter(y=>y.trips.length);y.length?studio(y):fail('No trips further than 70 km from home were found in this file.')}};
    w.onerror=()=>{w.terminate();fail('This file could not be read. It may be too large for this device.')};w.postMessage({files,base,sample}satisfies WorkerJob)};
  $('#file').onchange=e=>go([...(e.target as HTMLInputElement).files!]);$('#sample').onclick=()=>go([],sampleTimeline(2026));
  const m=$('main');m.ondragover=e=>{e.preventDefault();$('.drop').classList.add('over')};m.ondragleave=e=>{if(!m.contains(e.relatedTarget as Node|null))$('.drop').classList.remove('over')};m.ondrop=e=>{e.preventDefault();$('.drop').classList.remove('over');go([...e.dataTransfer!.files])};
}
function studio(years:Year[]){
  const S:Settings={y:years.find(y=>y.trips.some(t=>t.ext>300))||years[0],style:'black',shape:'landscape',res:1080,home:true,dates:true};
  const txt=(y:Year):Words=>({title:String(y.year),tagline:`A year of leaving ${y.trips[0].home.n}, and coming back`,ending:'And home again.'});let T=txt(S.y);
  app.replaceChildren(el(`<main class="studio"><section class="stage" aria-label="Preview"><div class="view"><div class="cover"><p>Drawing the map…</p></div></div><div class="bar"><button class="play" aria-label="Play"></button><input type="range" min="0" max="1" step="0.001" value="0" aria-label="Position in film"><span class="time"></span></div></section>
  <section class="side"><div class="scroll"><h2>Year</h2><div class="years"></div><h2>Trips in the film</h2><div class="trips"></div><h2>Style</h2><div class="seg" data-k="style"><button data-v="black">Black</button><button data-v="white">White</button></div><h2>Shape</h2><div class="seg" data-k="shape"><button data-v="landscape">Widescreen</button><button data-v="portrait">Vertical</button></div>
  <h2>Words</h2><label class="field">Title<input data-t="title" maxlength="40"></label><label class="field">Line under the title<input data-t="tagline" maxlength="80"></label><label class="field">Last words<input data-t="ending" maxlength="50"></label>
  <h2>Privacy</h2><p class="dim">Routes start and end at city centres. Your home, work and other frequent places are left out.</p><label class="opt"><input type="checkbox" data-o="home" checked><span>Show the name of my home city on the map</span></label><label class="opt"><input type="checkbox" data-o="dates" checked><span>Show dates</span></label>
  <h2>Quality</h2><div class="seg" data-k="res"><button data-v="1080">1080p</button><button data-v="2160">4K, slower</button></div><p style="margin-top:26px"><button class="btn" id="again">Use another file</button></p><p class="foot dim">Map data by <a href="https://www.amcharts.com/" target="_blank" rel="noopener">amCharts</a></p></div><div class="save"></div></section></main>`));
  const PLAY='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2l10 6-10 6z" fill="currentColor"/></svg>',PAUSE='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 2h4v12H3zM9 2h4v12H9z" fill="currentColor"/></svg>';
  const view=$('.view'),rng=$<HTMLInputElement>('.bar input'),time=$('.time'),play=$('.play'),cover=$('.cover');play.innerHTML=PLAY;
  let scr=null as Screen|null,film=null as Film|null,t=0,playing=false,ac=null as AudioContext|null,src=null as AudioBufferSourceNode|null,buf=null as Promise<AudioBuffer>|null,bufKey='',t0=0,exporting=null as AbortController|null,dead=false,runs=0,warm:Timer=0,url='';
  const fmt=(s:number)=>`${Math.floor(s/60)}:${String(Math.floor(s%60)).padStart(2,'0')}`;
  const paint=()=>{if(!film||exporting)return;scr!.draw(t);rng.value=t/film.dur as unknown as string;time.textContent=`${fmt(t)} / ${fmt(film.dur)}`};
  const fit=()=>{if(!film||exporting)return;const r=view.getBoundingClientRect(),w=r.width-44,h=r.height-44,k=Math.min(w/film.W,h/film.H),d=Math.min(devicePixelRatio||1,2),W=Math.max(2,Math.round(film.W*k*d)),q=Math.min(1,1920/Math.max(W,W*film.H/film.W));scr!.size(Math.round(W*q),Math.round(W*q*film.H/film.W));scr!.cv.style.width=film.W*k+'px';scr!.cv.style.height=film.H*k+'px';paint()};
  const sel=()=>S.y.trips.filter(q=>q.on);
  const rebuild=(keep=true)=>{
    const s=sel();clearTimeout(warm);$('.save .main')&&($<HTMLButtonElement>('.save .main').disabled=!s.length);if(!s.length){stop();cover.hidden=false;cover.innerHTML='<p>Pick at least one trip to see the film.</p>';film=null;return}if(!scr)return;cover.hidden=true;const was=film?t/film.dur:-1;
    film=buildFilm(S.y,s,{...T,shape:S.shape,home:S.home,dates:S.dates});scr.film(film,S.style);if(!keep)t=2.6;else t=was<0?2.6:Math.min(film.dur-.1,was*film.dur);if(playing){stop();toggle()}fit();warm=setTimeout(()=>{if(film&&!dead)music().catch(()=>{})},900)};
  let deb:Timer=0;const soon=()=>{clearTimeout(deb);deb=setTimeout(()=>{rebuild()},160)};
  // the score is made once per film, ahead of time, so Play and Save do not wait for it
  const music=()=>{const k=JSON.stringify(film!.cues);if(bufKey!==k){bufKey=k;buf=score(film!.cues);buf.catch(()=>{if(bufKey===k)bufKey=''})}return buf!};
  const stop=()=>{playing=false;play.innerHTML=PLAY;play.setAttribute('aria-label','Play');try{src?.stop()}catch{}src=null};
  const toggle=()=>{
    if(playing){stop();return}if(!film||exporting)return;playing=true;play.innerHTML=PAUSE;play.setAttribute('aria-label','Pause');ac=ac||new AudioContext();ac.resume();
    if(t>film.dur-.2)t=0;const run=++runs,live=()=>playing&&!dead&&run===runs,now=()=>performance.now()/1000;t0=now()-t;
    music().then(b=>{if(!live())return;const g=ac!.createGain();g.gain.setValueAtTime(0,ac!.currentTime);g.gain.linearRampToValueAtTime(1,ac!.currentTime+.25);src=ac!.createBufferSource();src.buffer=b;src.connect(g).connect(ac!.destination);src.start(0,Math.max(0,now()-t0))}).catch(()=>{});
    const tick=()=>{if(!live())return;t=now()-t0;if(t>=film!.dur){stop();t=0;paint();return}paint();requestAnimationFrame(tick)};tick()};
  play.onclick=toggle;rng.oninput=()=>{const p=playing;stop();if(!film)return;t=(rng.value as unknown as number)*film.dur*.9995;paint();if(p)rng.onchange=()=>{rng.onchange=null;toggle()}};
  const key=(e:KeyboardEvent)=>{if(dead)return;if(e.code==='Space'&&!/INPUT|BUTTON|SUMMARY|A/.test(document.activeElement!.tagName)){e.preventDefault();toggle()}};addEventListener('keydown',key);
  const ro=new ResizeObserver(()=>fit());ro.observe(view);
  const press=()=>{for(const g of document.querySelectorAll<HTMLElement>('.seg'))for(const b of g.children as HTMLCollectionOf<HTMLElement>)b.setAttribute('aria-pressed',(String(S[g.dataset.k as keyof Settings])===b.dataset.v)as unknown as string);for(const b of document.querySelectorAll<HTMLElement>('.years .chip'))b.setAttribute('aria-pressed',((b.dataset.y as unknown as number)==S.y.year)as unknown as string);for(const i of document.querySelectorAll<HTMLInputElement>('[data-t]'))if(document.activeElement!==i)i.value=T[i.dataset.t as keyof Words]};
  const list=()=>{const b=$('.trips');b.replaceChildren(...S.y.trips.map(q=>{const n=el(`<div class="trip ${q.on?'':'off'}"><input type="checkbox" ${q.on?'checked':''} aria-label="Include ${esc(q.title)}"><input class="name" value="${esc(q.title)}" maxlength="48" aria-label="Trip title"><div class="meta">${dateRange(q.start,q.end)} · ${Math.round(q.km).toLocaleString('en-US')} km</div><div class="stops"></div></div>`);
      (n.children[0] as HTMLElement).onchange=e=>{q.on=(e.target as HTMLInputElement).checked;n.classList.toggle('off',!q.on);soon()};(n.children[1] as HTMLElement).oninput=e=>{q.title=(e.target as HTMLInputElement).value;soon()};n.children[3].append(...q.stops.map(s=>{const c=el(`<button class="stop" aria-pressed="${s.on}" title="Show or hide this name">${esc(s.name)}</button>`);c.onclick=()=>{s.on=!s.on;c.setAttribute('aria-pressed',s.on as unknown as string);soon()};return c}));return n}))};
  $('.years').append(...years.map(y=>{const b=el(`<button class="chip" data-y="${y.year}">${y.year}</button>`);b.onclick=()=>{S.y=y;T=txt(y);list();press();rebuild(false)};return b}));
  for(const g of document.querySelectorAll<HTMLElement>('.seg'))g.onclick=e=>{const v=(e.target as HTMLElement).dataset.v;if(!v||exporting)return;(S as Record<string,unknown>)[g.dataset.k!]=g.dataset.k==='res'?+v:v;press();g.dataset.k==='res'||rebuild()};
  for(const i of document.querySelectorAll<HTMLInputElement>('[data-t]'))i.oninput=()=>{T[i.dataset.t as keyof Words]=i.value;soon()};for(const i of document.querySelectorAll<HTMLInputElement>('[data-o]'))i.onchange=()=>{S[i.dataset.o as 'home'|'dates']=i.checked;if(i.dataset.o==='home'){const was=txt(S.y).tagline;if(!i.checked&&T.tagline===was)T.tagline='Everywhere I went, and back';else if(i.checked&&T.tagline==='Everywhere I went, and back')T.tagline=was}press();rebuild()};
  $('#again').onclick=()=>{dead=true;exporting?.abort();stop();ac?.close();ro.disconnect();removeEventListener('keydown',key);scr?.free();start()};
  const idle=(m='')=>{const s=$('.save');s.innerHTML=`<button class="btn main">Save video</button>${m?`<p role="status">${m}</p>`:'<p class="dim">Made on this device. Keep this tab open while it saves.</p>'}`;$('.main',s).onclick=save;$<HTMLButtonElement>('.main',s).disabled=!sel().length};
  const save=async()=>{
    if(!film)return;stop();clearTimeout(deb);rebuild();exporting=new AbortController();const s=$('.save');s.innerHTML='<div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div><div class="row" style="justify-content:space-between"><span class="say">Writing the music…</span><button class="btn" style="width:auto">Cancel</button></div>';$('button',s).onclick=()=>exporting?.abort();$('.side .scroll').inert=true;$('.bar').inert=true;
    const k=S.res/1080,began=performance.now();let done='';
    try{const audio=await music();scr!.size(film.W*k,film.H*k);if(!await canExport(film.W*k,film.H*k))throw Error('This browser cannot save video at this size. Try 1080p, or the latest Chrome, Edge or Safari on a computer.');
      const r=await exportFilm({canvas:scr!.cv,draw:q=>scr!.draw(q),dur:film.dur,fps:S.res>1080?60:30,bitrate:S.res>1080?45e6:12e6,audio,signal:exporting.signal,onProgress:p=>{const e=$('.prog');if(!e)return;(e.firstChild as HTMLElement).style.width=p*100+'%';e.setAttribute('aria-valuenow',Math.round(p*100)as unknown as string);const left=(performance.now()-began)/1000*(1-p)/Math.max(p,.01);$('.say').textContent=p<.03?'Saving…':`${Math.round(p*100)}%, ${left>75?Math.round(left/60)+' min':Math.max(1,Math.round(left))+' s'} left`}});
      if(url)URL.revokeObjectURL(url);const u=url=URL.createObjectURL(r.blob),a=document.createElement('a');a.href=u;a.download=`howfar-${S.y.year}-${S.style}${S.shape==='portrait'?'-vertical':''}${S.res>1080?'-4k':''}.mp4`;if(import.meta.env.DEV)window.__last=r.blob;a.click();done=`Saved to your downloads (${Math.round(r.blob.size/1e6)} MB).${r.sound?'':' This browser could not add sound.'} <a href="${u}" download="${a.download}">Save again</a>`;
    }catch(e:any){done=e.name==='AbortError'?'Cancelled.':esc(e.message)}
    exporting=null;if(dead)return;$('.side .scroll').inert=false;$('.bar').inert=false;idle(done);fit()};
  list();press();idle();
  new Screen().init().then(s=>{if(dead)return s.free();scr=s;view.prepend(s.cv);rebuild(false);if(import.meta.env.DEV)window.__app={scr,get film(){return film},seek:(x:number)=>{t=x;paint()},sheet(ts:number[],cols=4,w=480){stop();const F=film!,h=Math.round(w*F.H/F.W),c=document.createElement('canvas');c.width=cols*w;c.height=Math.ceil(ts.length/cols)*h;const x=c.getContext('2d')!;scr!.size(F.W,F.H);ts.forEach((q,i)=>{scr!.draw(q);x.drawImage(scr!.cv,(i%cols)*w,Math.floor(i/cols)*h,w,h)});document.querySelector('#sheet')?.remove();c.id='sheet';c.style.cssText='position:fixed;inset:0;z-index:99;max-width:100%;max-height:100%;background:#333';document.body.append(c);c.onclick=()=>{c.remove();fit()};return F.trips.map(T=>T.name+' '+T.t0.toFixed(1)+'-'+T.t1.toFixed(1)+' '+T.runs.map(r=>r.mode+r.a.toFixed(1)).join())+' dur '+F.dur.toFixed(1)}}}).catch(e=>{cover.hidden=false;cover.innerHTML=`<p>${esc(e.message)}</p>`});
}
start();
