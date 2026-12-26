import {Output,Mp4OutputFormat,BufferTarget,CanvasSource,AudioBufferSource,canEncodeVideo,canEncodeAudio} from 'mediabunny';
interface ExportJob{canvas:HTMLCanvasElement;draw(t:number):void;dur:number;fps:number;bitrate:number;audio:AudioBuffer|null;onProgress(p:number):void;signal:AbortSignal}
export async function canExport(w:number,h:number){if(typeof VideoEncoder==='undefined')return null;for(const c of['avc','hevc','vp9']as const)if(await canEncodeVideo(c,{width:w,height:h,bitrate:12e6}))return c;return null}
export async function exportFilm({canvas,draw,dur,fps,bitrate,audio,onProgress,signal}:ExportJob){
  const codec=await canExport(canvas.width,canvas.height);if(!codec)throw Error('This browser cannot save video at this size. Try the latest Chrome, Edge or Safari on a computer, or pick 1080p.');
  const out=new Output({format:new Mp4OutputFormat({fastStart:'in-memory'}),target:new BufferTarget()});
  const v=new CanvasSource(canvas,{codec,bitrate,keyFrameInterval:2,latencyMode:'quality'});out.addVideoTrack(v,{frameRate:fps});
  let a:AudioBufferSource|null=null;if(audio){const ac=await canEncodeAudio('aac',{numberOfChannels:2,sampleRate:audio.sampleRate,bitrate:192e3})?'aac':await canEncodeAudio('opus',{numberOfChannels:2,sampleRate:audio.sampleRate,bitrate:192e3})?'opus':null;if(ac){a=new AudioBufferSource({codec:ac,bitrate:192e3});out.addAudioTrack(a)}}
  await out.start();const N=Math.round(dur*fps);
  try{
    const au=a?a.add(audio!).then(()=>a.close()):null;if(au)au.catch(()=>{});
    let last=performance.now();
    for(let i=0;i<N;i++){if(signal.aborted)throw new DOMException('Cancelled','AbortError');draw(i/fps);await v.add(i/fps,1/fps);if(performance.now()-last>120){last=performance.now();onProgress((i+1)/N);await new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=r;c.port2.postMessage(0)})}}
    v.close();if(au)await au;await out.finalize();onProgress(1);
  }catch(e){if(out.state!=='finalized')await out.cancel().catch(()=>{});throw e}
  return{blob:new Blob([out.target.buffer!],{type:'video/mp4'}),codec,sound:!!a};
}
