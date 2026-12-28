// Reads every known Google Timeline export and returns one simple shape:
// {visits:[{s,e,off,p,type}], acts:[{s,e,off,offE,a,b,km,mode}], pts:[{t,p}], priv:[[lat,lng]]}
import {km} from './geo.ts';import type {LatLng,Mode,Parsed,Visit} from './types.ts';
// The files come from outside and vary by phone and year, so nothing about them is assumed: every field is checked as it is read.
type Raw=any;
type Time={t:number;off:number|null};
export class TimelineError extends Error{}
function ll(x:Raw):LatLng|null{
  if(!x)return null;
  if(typeof x==='object'){
    if(x.latitudeE7!=null){let lo=x.longitudeE7/1e7;if(lo>180)lo-=429.4967296;let la=x.latitudeE7/1e7;if(la>90)la-=429.4967296;return ok([la,lo])}
    if(x.latE7!=null)return ok([x.latE7/1e7,x.lngE7/1e7]);
    return ll(x.latLng||x.LatLng||x.placeLocation);
  }
  const m=String(x).match(/-?\d+(?:\.\d+)?/g);return m&&m.length>=2?ok([+m[0],+m[1]]):null;
}
const ok=(p:LatLng)=>Number.isFinite(p[0])&&Number.isFinite(p[1])&&Math.abs(p[0])<=90&&Math.abs(p[1])<=180&&!(p[0]===0&&p[1]===0)?p:null;
function tm(s:Raw,min?:number|null):Time|null{
  if(s==null)return null;
  const t=/^\d{12,}$/.test(s)?+s:Date.parse(s);if(!Number.isFinite(t))return null;
  const m=String(s).match(/([+-])(\d\d):?(\d\d)$/);
  return{t,off:min!=null?min:m?(m[1]==='-'?-1:1)*(+m[2]*60+ +m[3]):null};
}
const guessOff=(o:number|null,p:LatLng)=>o!=null?o:p?Math.round(p[1]/15)*60:0;
const MODE:Record<string,Mode>={FLYING:'plane',IN_TRAIN:'train',IN_SUBWAY:'metro',IN_TRAM:'metro',IN_BUS:'bus',IN_PASSENGER_VEHICLE:'car',IN_VEHICLE:'car',IN_TAXI:'car',IN_ROAD_VEHICLE:'car',IN_RAIL_VEHICLE:'train',MOTORCYCLING:'motorbike',CYCLING:'bicycle',WALKING:'walk',RUNNING:'walk',ON_FOOT:'walk',HIKING:'walk',IN_FERRY:'ferry',BOATING:'ferry',SAILING:'ferry',ON_BICYCLE:'bicycle',IN_CABLECAR:'metro',IN_GONDOLA_LIFT:'metro',IN_FUNICULAR:'metro'};
const mode=(s:Raw):Mode|null=>MODE[String(s||'').toUpperCase().trim().replace(/[\s-]+/g,'_')]||null;
// one damaged entry must not cost the user the whole file
const each=(list:Raw[],read:(x:Raw,out:Parsed)=>void,out:Parsed)=>{for(const x of list)try{read(x,out)}catch{}};
const kind=(s:Raw):Visit['type']=>/HOME/i.test(s||'')?'home':/WORK/i.test(s||'')?'work':null;

export function parseTimeline(json:Raw):Parsed{
  const out:Parsed={visits:[],acts:[],pts:[],priv:[]};
  const segs=Array.isArray(json)?json:json&&json.semanticSegments;
  if(Array.isArray(segs))each(segs,segment,out);
  else if(json&&Array.isArray(json.timelineObjects))each(json.timelineObjects,legacy,out);
  else if(json&&Array.isArray(json.locations))throw new TimelineError('This is a raw location log (Records.json). It has no trips or visits in it. Please use the Timeline export from your phone, or the monthly files in the "Semantic Location History" folder.');
  else throw new TimelineError('This file does not look like a Google Timeline export. The file is usually called Timeline.json or location-history.json.');
  const places=json.userLocationProfile?.frequentPlaces;if(Array.isArray(places))each(places,f=>{const p=ll(f.placeLocation);if(p)out.priv.push(p)},out);
  return out;
}
function segment(s:Raw,out:Parsed){
  const a=tm(s.startTime,s.startTimeTimezoneUtcOffsetMinutes),b=tm(s.endTime,s.endTimeTimezoneUtcOffsetMinutes);if(!a||!b)return;
  if(s.visit){
    if(+s.visit.hierarchyLevel>0)return;const c=s.visit.topCandidate||{},p=ll(c.placeLocation);
    if(p)out.visits.push({s:a.t,e:b.t,off:guessOff(a.off,p),p,type:kind(c.semanticType)});
  }else if(s.activity){
    const c=s.activity,p=ll(c.start),q=ll(c.end);
    if(p&&q)out.acts.push({s:a.t,e:b.t,off:guessOff(a.off,p),offE:guessOff(b.off,q),a:p,b:q,km:(+c.distanceMeters||0)/1000||km(p,q),mode:mode(c.topCandidate&&c.topCandidate.type)});
  }else if(Array.isArray(s.timelinePath)){
    for(const q of s.timelinePath){const p=ll(q.point);if(!p)continue;const t=q.time?tm(q.time):q.durationMinutesOffsetFromStartTime!=null?{t:a.t+q.durationMinutesOffsetFromStartTime*6e4}:null;if(t)out.pts.push({t:t.t,p})}
  }
}
function legacy(o:Raw,out:Parsed){
  const D=(d:Raw):[Time|null,Time|null]=>[tm(d&&(d.startTimestamp||d.startTimestampMs)),tm(d&&(d.endTimestamp||d.endTimestampMs))];
  if(o.placeVisit){
    const v=o.placeVisit,[a,b]=D(v.duration),p=ll(v.location);if(!a||!b||!p)return;
    out.visits.push({s:a.t,e:b.t,off:guessOff(null,p),p,type:kind(v.location.semanticType)});
  }else if(o.activitySegment){
    const v=o.activitySegment,[a,b]=D(v.duration),p=ll(v.startLocation),q=ll(v.endLocation);if(!a||!b)return;
    const way=(v.simplifiedRawPath&&v.simplifiedRawPath.points)||(v.waypointPath&&v.waypointPath.waypoints)||[];
    way.forEach((w:Raw,i:number)=>{const r=ll(w);if(r)out.pts.push({t:tm(w.timestamp||w.timestampMs)?.t??a.t+(b.t-a.t)*(i+1)/(way.length+1),p:r})});
    if(p&&q)out.acts.push({s:a.t,e:b.t,off:guessOff(null,p),offE:guessOff(null,q),a:p,b:q,km:(+v.distance||+v.distanceMeters||0)/1000||km(p,q),mode:mode(v.activityType)});
  }
}
export function mergeParsed(list:Parsed[]):Parsed{
  const o:Parsed={visits:[],acts:[],pts:[],priv:[]};
  for(const l of list)for(const k in o)for(const x of l[k as keyof Parsed])(o[k as keyof Parsed] as unknown[]).push(x);
  const uniq=<T>(a:T[],f:(x:T)=>number)=>{a.sort((x,y)=>f(x)-f(y));return a};
  uniq(o.visits,v=>v.s);uniq(o.acts,v=>v.s);uniq(o.pts,v=>v.t);
  o.visits=o.visits.filter((v,i,a)=>!i||v.s!==a[i-1].s||v.e!==a[i-1].e);
  o.acts=o.acts.filter((v,i,a)=>!i||v.s!==a[i-1].s||v.e!==a[i-1].e);
  if(!o.visits.length&&!o.acts.length)throw new TimelineError('This file opened, but it has no visits or journeys in it.');
  return o;
}
