// Builds the compact map and city files in public/data from npm packages.
import fs from 'node:fs';import {createRequire} from 'node:module';
const req=createRequire(import.meta.url);
const G='node_modules/@amcharts/amcharts5-geodata/';
const load=n=>JSON.parse(fs.readFileSync(`${G}json/${n}.json`));
const Q=200; // 0.005 degree grid
const rings=f=>f.geometry.type==='Polygon'?f.geometry.coordinates:f.geometry.type==='MultiPolygon'?f.geometry.coordinates.flat():[];
const quant=r=>{const o=[];for(const[x,y]of r){const a=Math.round(x*Q),b=Math.round(y*Q);const n=o.length;if(!n||o[n-1][0]!==a||o[n-1][1]!==b)o.push([a,b]);}return o};
const delta=r=>{const o=[];let x=0,y=0;for(const p of r){o.push(p[0]-x,p[1]-y);x=p[0];y=p[1];}return o};
function world(name){return load(name).features.filter(f=>f.properties.id!=='AQ'||true).map(f=>({id:f.properties.id,n:f.properties.name,r:rings(f).map(quant).filter(r=>r.length>3).map(delta)}))}
fs.writeFileSync('public/data/world.json',JSON.stringify({q:Q,f:world('worldUltra')}));
fs.writeFileSync('public/data/world-in.json',JSON.stringify({q:Q,f:world('worldIndiaUltra')}));
// interior state borders: edges shared by two regions of one country
const C=(await import('../'+G+'data/countries2.js')).default,S={};let miss=[];
const pick={IN:'india2023High',KZ:'kazakhstan2023High',NP:'nepal2020High',NO:'norway2020High',US:'usaHigh',GB:'ukCountriesHigh',FR:'franceHigh',ES:'spainHigh',IT:'italyHigh'};
for(const[id,c]of Object.entries(C)){
  let nm=pick[id];if(!nm)for(const m of c.maps||[]){const h=m.replace(/Low$/,'High');if(fs.existsSync(`${G}json/${h}.json`)){nm=h;break}}
  if(!nm||!fs.existsSync(`${G}json/${nm}.json`)){miss.push(id);continue}
  const E=new Map();
  load(nm).features.forEach((f,i)=>{for(const r of rings(f).map(quant))for(let k=1;k<r.length;k++){const a=r[k-1].join(),b=r[k].join(),key=a<b?a+'|'+b:b+'|'+a;let e=E.get(key);if(!e)E.set(key,e={s:new Set(),p:[r[k-1],r[k]]});e.s.add(i)}});
  const adj=new Map(),add=(a,b)=>{const k=a.join();if(!adj.has(k))adj.set(k,[]);adj.get(k).push(b)};let n=0;
  for(const e of E.values())if(e.s.size>1){add(e.p[0],e.p[1]);add(e.p[1],e.p[0]);n++}
  const L=[],take=(a,b)=>{const l=adj.get(a.join());const i=l?l.findIndex(p=>p[0]===b[0]&&p[1]===b[1]):-1;if(i>=0)l.splice(i,1)};
  const starts=[...adj.entries()].sort((a,b)=>(a[1].length===2)-(b[1].length===2)).map(e=>e[0]);
  for(const s of starts){let l=adj.get(s);while(l.length){let c=s.split(',').map(Number);const line=[c];while(true){const m=adj.get(c.join());if(!m||!m.length||(line.length>1&&m.length>1&&false))break;const nx=m[0];take(c,nx);take(nx,c);line.push(nx);c=nx}L.push(delta(line))}}
  if(L.length)S[id]=L;
}
fs.writeFileSync('public/data/states.json',JSON.stringify({q:Q,s:S}));
console.log('states for',Object.keys(S).length,'countries; none for',miss.length,'IN lines',S.IN?.length);
const cities=req('all-the-cities');
const rows=cities.filter(c=>c.population>=1000&&c.featureCode!=='PPLX').sort((a,b)=>b.population-a.population).map(c=>[c.name,c.loc.coordinates[1].toFixed(3),c.loc.coordinates[0].toFixed(3),c.population,c.country,c.adminCode].join('\t'));
fs.writeFileSync('public/data/cities.tsv',rows.join('\n'));console.log(rows.length,'cities',rows[0]);
