// A made-up year, in the same format a phone exports. Nobody's real travels.
const C={Lisbon:[38.722,-9.139],Porto:[41.15,-8.61],Paris:[48.857,2.352],Rome:[41.894,12.483],Florence:[43.77,11.255],Tokyo:[35.69,139.692],Kyoto:[35.021,135.754],Lagos:[37.102,-8.673],Madrid:[40.417,-3.704]};
export function sampleTimeline(year=2026){
  const seg=[];const iso=t=>new Date(t).toISOString().replace('Z','+00:00');const pt=p=>`${p[0].toFixed(6)}°, ${p[1].toFixed(6)}°`;
  const km=(a,b)=>{const r=Math.PI/180,x=Math.sin((b[0]-a[0])*r/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin((b[1]-a[1])*r/2)**2;return 12742*Math.asin(Math.sqrt(x))};
  const H=36e5;let t=Date.UTC(year,0,1,8),at='Lisbon',seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const visit=(h,p=C[at],type='UNKNOWN')=>{seg.push({startTime:iso(t),endTime:iso(t+h*H),visit:{hierarchyLevel:0,topCandidate:{semanticType:type,placeLocation:{latLng:pt(p)}}}});t+=h*H};
  const move=(to,mode,sp,via=[])=>{const P=[C[at],...via,C[to]];let d=0;for(let i=1;i<P.length;i++)d+=km(P[i-1],P[i]);const s=t,e=t+Math.max(.5,d/sp)*H;
    if(mode!=='FLYING'){const path=[];for(let i=1;i<P.length;i++)for(let k=0;k<12;k++){const u=k/12,w=Math.sin(u*6.28)*.03;path.push({point:pt([P[i-1][0]+(P[i][0]-P[i-1][0])*u+w,P[i-1][1]+(P[i][1]-P[i-1][1])*u-w]),time:iso(s+(e-s)*(i-1+u)/(P.length-1))})}seg.push({startTime:iso(s),endTime:iso(e),timelinePath:path})}
    seg.push({startTime:iso(s),endTime:iso(e),activity:{start:{latLng:pt(C[at])},end:{latLng:pt(C[to])},distanceMeters:d*1000,topCandidate:{type:mode,probability:.9}}});t=e;at=to};
  const until=(m,d)=>{const end=Date.UTC(year,m-1,d,8);while(t<end){visit(12,C.Lisbon,'HOME');const w=[38.76+rnd()*.03,-9.16-rnd()*.04],s=t;seg.push({startTime:iso(s),endTime:iso(s+H/2),activity:{start:{latLng:pt(C.Lisbon)},end:{latLng:pt(w)},distanceMeters:6000+rnd()*9000,topCandidate:{type:rnd()>.5?'IN_SUBWAY':'CYCLING',probability:.8}}});t+=H/2;visit(11,w,'WORK');t+=H/2}};
  until(2,20);move('Porto','IN_TRAIN',110,[[40.2,-8.42]]);visit(60);move('Lisbon','IN_TRAIN',110,[[40.2,-8.42]]);
  until(5,2);move('Paris','FLYING',650);visit(70);move('Rome','FLYING',650);visit(66);move('Florence','IN_TRAIN',170,[[42.9,12.0]]);visit(44);move('Lisbon','FLYING',620);
  until(7,18);move('Lagos','IN_PASSENGER_VEHICLE',80,[[37.9,-8.4]]);visit(90);move('Lisbon','IN_PASSENGER_VEHICLE',80,[[37.9,-8.4]]);
  until(10,9);move('Tokyo','FLYING',780);visit(120);move('Kyoto','IN_TRAIN',190,[[34.75,137.4]]);visit(80);move('Tokyo','IN_TRAIN',190,[[34.75,137.4]]);visit(30);move('Lisbon','FLYING',760);
  until(12,28);
  return{semanticSegments:seg};
}
