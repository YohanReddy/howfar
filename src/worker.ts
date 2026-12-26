import {parseTimeline,mergeParsed,TimelineError} from './parse.ts';import {analyse,cityIndex} from './trips.ts';
import type {FindCity,Parsed,WorkerJob,WorkerReply} from './types.ts';
let city:FindCity|null=null;
onmessage=async(e:MessageEvent<WorkerJob>)=>{try{
  if(!city){const r=await fetch(new URL(e.data.base+'data/cities.txt',location.origin));if(!r.ok)throw Error('Could not load the city list.');city=cityIndex(await r.text())}
  const L:Parsed[]=[];for(const f of e.data.files){postMessage({step:'Reading '+f.name} satisfies WorkerReply);let j;try{j=JSON.parse(await f.text())}catch{throw new TimelineError(`${f.name} is not a JSON file, or it did not finish downloading.${/\.zip$/i.test(f.name)?' Please unzip it first.':''}`)}L.push(parseTimeline(j))}
  if(e.data.sample)L.push(parseTimeline(e.data.sample));
  postMessage({step:'Finding your trips'} satisfies WorkerReply);postMessage({years:analyse(mergeParsed(L),city)} satisfies WorkerReply);
}catch(x:any){postMessage({error:x instanceof TimelineError?x.message:'Something went wrong while reading this file: '+x.message} satisfies WorkerReply)}};
