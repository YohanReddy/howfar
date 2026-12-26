import {parseTimeline,mergeParsed,TimelineError} from './parse.js';import {analyse,cityIndex} from './trips.js';
let city=null;
onmessage=async e=>{try{
  if(!city){const r=await fetch(new URL(e.data.base+'data/cities.txt',location.origin));if(!r.ok)throw Error('Could not load the city list.');city=cityIndex(await r.text())}
  const L=[];for(const f of e.data.files){postMessage({step:'Reading '+f.name});let j;try{j=JSON.parse(await f.text())}catch{throw new TimelineError(`${f.name} is not a JSON file, or it did not finish downloading.${/\.zip$/i.test(f.name)?' Please unzip it first.':''}`)}L.push(parseTimeline(j))}
  if(e.data.sample)L.push(parseTimeline(e.data.sample));
  postMessage({step:'Finding your trips'});postMessage({years:analyse(mergeParsed(L),city)});
}catch(x){postMessage({error:x instanceof TimelineError?x.message:'Something went wrong while reading this file: '+x.message})}};
