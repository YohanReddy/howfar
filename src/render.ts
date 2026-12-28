// WebGL2 renderer: a true sphere drawn per pixel, thin borders, routes and little vehicles.
import {RAD,clamp,ss,mix,vec,add,scale,norm,dot,cross,angle} from './geo.ts';
import {FOV,pathAt,pathAtS} from './film.ts';
import VIX from './vehicles.json';
import type {Bounds,Camera,Film,Mode,Scene,States,Style,V3,World} from './types.ts';
type Program={p:WebGLProgram;u:Record<string,WebGLUniformLocation|null>};
type Vehicle=keyof typeof VIX;
type Placed=[Vehicle,V3,V3,V3,V3]; // which model, where, and its three axes
export const STYLES:Record<'black'|'white',Style>={
  black:{dark:1,bg:[0,0,0],ink:[.965,.965,.965],dim:'#c2c2c2',paper:'#f5f5f5',shade:'0,0,0',dotW:.278,dotI:.447,fillW:.094,fillI:.173,border:.80,outline:.85,world:.34,acc:[1,.33,0],past:.66},
  white:{dark:0,bg:[.958,.958,.958],ink:[.055,.055,.06],dim:'#4d4d4f',paper:'#0e0e0f',shade:'244,244,244',dotW:.828,dotI:.715,fillW:.936,fillI:.893,border:.66,outline:.78,world:.30,acc:[1,.33,0],past:.60}};
const GV=`#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;
const GF=`#version 300 es
precision highp float;out vec4 o;
uniform vec2 res,sh;uniform vec3 f,r,u,e;uniform float tn,asp,hh,lat0,lng0,dk,div;uniform vec4 rg;uniform float hasR;uniform sampler2D mw,mr;uniform vec3 bg;uniform vec4 tones;
const float D=57.29578;
vec2 mask(vec2 ll){float lo=ll.x;if(hasR>.5){float x=lo;x+=360.*floor((rg.x-x)/360.+1.);vec2 q=vec2((x-rg.x)/(rg.y-rg.x),(rg.w-ll.y)/(rg.w-rg.z));vec2 b=min(q,1.-q);if(min(b.x,b.y)>.002)return textureLod(mr,q,0.).rg;}
 return textureLod(mw,vec2(fract((lo+180.)/360.),(90.-ll.y)/180.),0.).rg;}
float dots(vec2 ll,float sp,out vec2 c){float J=floor(ll.y/sp+.5),la=J*sp,k=max(cos(radians(la)),.05);float n=max(floor(45.*k+.5),1.)*8./sp,sx=360./n,I=floor(ll.x/sx+.5);c=vec2(I*sx,la);return length((ll-c)*vec2(k,1.))/sp;}
void main(){vec2 n=gl_FragCoord.xy/res*2.-1.-sh;vec3 d=normalize(f+r*n.x*tn*asp+u*n.y*tn);
 vec3 oc=e+vec3(0,0,1);float B=dot(oc,d),C=dot(e,e)+2.*e.z,q=B*B-C;float far_=smoothstep(8.,40.,hh);
 float x=sqrt(max(dot(oc,oc)-B*B,0.))-1.;float px=tn*2./res.y*length(oc)*.8;float cov=B<0.?smoothstep(px,-px,x):0.;
 vec3 sky=dk>.5?vec3(.50)*pow(exp(-max(x,0.)*34.),.4545)*far_*step(B,0.):bg*(1.-.11*exp(-max(x,0.)*16.)*far_);
 vec3 c=sky;
 if(cov>0.){float t=C/(-B+sqrt(max(q,0.)));vec3 p=e+d*t,N=normalize(p+vec3(0,0,1));
  float s0=sin(lat0),c0=cos(lat0),a=c0*(1.+p.z)-s0*p.y,rr=length(vec2(p.x,a)),s=s0*(1.+p.z)+c0*p.y;
  vec2 ll=vec2(lng0+atan(p.x,a),lat0+atan(s*c0-rr*s0,rr*c0+s*s0))*D;
  float nv=max(dot(N,-d),0.);float fp=t*tn*2./res.y*D/max(nv,.12);
  float want=max(hh,.35)/div,sp=exp2(floor(log2(want))),g=fract(log2(want)),g2=(1.+g)*.5,kp=sqrt(max(0.,(1.-g2*g2)/.75));
  float al=0.,tone=0.;
  for(int i=0;i<2;i++){float s_=i==0?sp*2.:sp;vec2 cn;float dd=dots(ll,s_,cn);vec2 m=mask(cn);float R=mix(.31,.36,m.g),rad=R*(i==0?g2:kp),w=fp/s_*.8+.004;
   float b=smoothstep(rad+w,rad-w,dd)*step(.5,m.r)*smoothstep(0.,.03,rad);b=mix(b,3.14*R*R*step(.5,m.r)*(i==0?1.:0.),smoothstep(.30,.8,w*(i==0?2.:1.)));if(b>=al){al=b;tone=m.g;}}
  vec2 m=mask(ll);float land=smoothstep(.3,.7,m.r),hi=smoothstep(.3,.7,m.g);
  vec3 bs=mix(bg,vec3(mix(tones.z,tones.w,hi)),land);vec3 gc=mix(bs,vec3(mix(tones.x,tones.y,tone)),al*mix(.0,1.,step(.02,land+al)));
  gc=mix(gc,bg,smoothstep(.40,.05,nv)*(dk>.5?.8:.9)*(1.-far_));
  gc=dk>.5?gc+vec3(.16)*pow(1.-nv,4.)*far_:gc*(1.-.20*pow(1.-nv,3.)*far_);
  c=mix(sky,gc,cov);}
 float ns=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);o=vec4(c+(ns-.5)/255.,1);}`;
const LV=`#version 300 es
precision highp float;layout(location=0)in vec3 A;layout(location=1)in vec3 B;layout(location=2)in vec2 T;
uniform mat4 M;uniform vec3 C,E,N,eye;uniform vec2 res,sh;uniform float w,tn,fl;out vec2 v;out float hw,len,vis;
vec4 pj(vec3 P){vec3 q=P-C;return M*vec4(dot(q,E),dot(q,N),dot(q,C),1.);}
float see(vec3 P){vec3 d=P-eye;float a=dot(d,d),t=-dot(eye,d)/a;if(t<=0.||t>=1.-2e-5)return 1.;vec3 c=eye+d*t;return dot(c,c)<1.-1e-6?0.:1.;}
void main(){vec3 b3=B;vec3 a3=A;if(fl>.5){if(T.x>=tn){gl_Position=vec4(2,2,2,1);return;}if(T.y>tn)b3=mix(A,B,(tn-T.x)/(T.y-T.x));}
 vis=min(see(a3),see(b3));vec4 a=pj(a3),b=pj(b3);const float n=1e-4;
 if(vis<.5||(a.w<n&&b.w<n)){gl_Position=vec4(2,2,2,1);return;}
 if(a.w<n)a=mix(a,b,(n-a.w)/(b.w-a.w));if(b.w<n)b=mix(b,a,(n-b.w)/(a.w-b.w));
 vec2 pa=a.xy/a.w*res*.5,pb=b.xy/b.w*res*.5,d=pb-pa;len=length(d);d=len>1e-4?d/len:vec2(1,0);hw=w*.5;float x=hw+1.;
 vec2 k=vec2(gl_VertexID&1,(gl_VertexID>>1)&1);vec2 c=vec2(mix(-x,len+x,k.x),mix(-x,x,k.y));v=c;vec2 p=pa+d*c.x+vec2(-d.y,d.x)*c.y;gl_Position=vec4(p/res*2.,0,1);}`;
const LF=`#version 300 es
precision highp float;in vec2 v;in float hw,len,vis;uniform vec4 col;uniform vec3 bg;uniform int mode;out vec4 o;
void main(){float x=clamp(v.x,0.,len),d=length(v-vec2(x,0));
 if(mode==1){float g=exp(-d*d/(hw*hw)*4.);o=vec4(mix(bg,col.rgb,g*col.a),1);return;}
 float a=clamp(hw+.5-d,0.,1.)*min(1.,hw*2.);if(a<=0.)discard;
 if(mode==0)o=vec4(mix(bg,col.rgb,a*col.a),1);else o=vec4(col.rgb,a*col.a);}`;
const VV=`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec3 c;uniform mat4 M;uniform vec3 X,Y,Z,O;uniform float sz,grow,flat_;out vec3 N,K;
void main(){vec3 q=p*1.6383+n*grow;if(flat_>.5)q.z=.0;gl_Position=M*vec4(O+(X*q.x+Y*q.y+Z*q.z)*sz,1);N=X*n.x+Y*n.y+Z*n.z;K=c;}`;
const VF=`#version 300 es
precision highp float;in vec3 N,K;uniform vec3 L,acc;uniform vec4 solid;uniform float dk;out vec4 o;
void main(){if(solid.a>0.){o=vec4(solid.rgb,1);return;}vec3 n=normalize(N);float d=max(dot(n,L),0.);float gy=dot(K,vec3(.3,.6,.1));bool A=K.r>.6&&K.g<.12;
 float b=dk>.5?mix(.10,.95,smoothstep(.02,.45,gy)):mix(.008,.16,smoothstep(.05,.8,gy));vec3 k=A?pow(acc,vec3(2.2)):vec3(b);float lt=A?.62+.55*d:.36*(.65+.35*n.z)+d;o=vec4(pow(clamp(k*lt,0.,1.),vec3(.4545)),1);}`;
function prog(g:WebGL2RenderingContext,v:string,f:string):Program{const p=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]as[number,string][]){const h=g.createShader(t)!;g.shaderSource(h,s);g.compileShader(h);if(!g.getShaderParameter(h,g.COMPILE_STATUS))throw Error(g.getShaderInfoLog(h)!);g.attachShader(p,h)}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw Error(g.getProgramInfoLog(p)!);const u:Program['u']={};const n=g.getProgramParameter(p,g.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=g.getActiveUniform(p,i)!;u[a.name]=g.getUniformLocation(p,a.name)}return{p,u}}
export function decode(rings:number[][],q:number){return rings.map(r=>{const o=new Float32Array(r.length);let x=0,y=0;for(let i=0;i<r.length;i+=2){x+=r[i];y+=r[i+1];o[i]=x/q;o[i+1]=y/q}return o})}
export class Renderer{
  g:WebGL2RenderingContext;c:HTMLCanvasElement;G!:Program;L!:Program;V!:Program;empty!:WebGLVertexArrayObject;
  lines!:Record<string,{vao:WebGLVertexArrayObject;b:WebGLBuffer;n:number}>;
  onrestore?:()=>void;private buf?:ArrayBuffer;private map?:Parameters<Renderer['setMap']>;vao?:WebGLVertexArrayObject;mapKey?:string;world?:World;mw?:WebGLTexture;mr?:WebGLTexture;reg?:Bounds|null;film!:Scene;cam!:Camera;
  constructor(canvas:HTMLCanvasElement){
    const g=this.g=canvas.getContext('webgl2',{antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'})!;if(!g)throw Error('This browser cannot draw 3D graphics (WebGL2).');
    this.c=canvas;this.setup();
    // the system can take the graphics away at any time; everything on the card is then gone and has to be made again
    canvas.addEventListener('webglcontextlost',e=>e.preventDefault());
    canvas.addEventListener('webglcontextrestored',()=>{this.setup();this.vao=this.mw=this.mr=this.mapKey=undefined;if(this.buf)this.setVehicles(this.buf);if(this.map)this.setMap(...this.map);if(this.film)this.setFilm(this.film);this.onrestore?.()});
  }
  get lost(){return this.g.isContextLost()}
  private setup(){const g=this.g;if(this.lost)throw Error('The graphics on this device are not available right now. Please reload the page.');this.G=prog(g,GV,GF);this.L=prog(g,LV,LF);this.V=prog(g,VV,VF);this.empty=g.createVertexArray();this.lines={}}
  setVehicles(buf:ArrayBuffer){this.buf=buf;if(this.lost)return;const g=this.g;this.vao=g.createVertexArray();g.bindVertexArray(this.vao);g.bindBuffer(g.ARRAY_BUFFER,g.createBuffer());g.bufferData(g.ARRAY_BUFFER,buf,g.STATIC_DRAW);
    g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.SHORT,true,16,0);g.enableVertexAttribArray(1);g.vertexAttribPointer(1,3,g.BYTE,true,16,8);g.enableVertexAttribArray(2);g.vertexAttribPointer(2,3,g.UNSIGNED_BYTE,true,16,12);g.bindVertexArray(null)}
  line(name:string,data:Float32Array<ArrayBuffer>){ // data: 8 floats per segment
    const g=this.g;let l=this.lines[name];if(!l){l=this.lines[name]={vao:g.createVertexArray(),b:g.createBuffer(),n:0};g.bindVertexArray(l.vao);g.bindBuffer(g.ARRAY_BUFFER,l.b);for(const[i,n,o]of[[0,3,0],[1,3,12],[2,2,24]]){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,n,g.FLOAT,false,32,o);g.vertexAttribDivisor(i,1)}g.bindVertexArray(null)}
    g.bindBuffer(g.ARRAY_BUFFER,l.b);g.bufferData(g.ARRAY_BUFFER,data,g.STATIC_DRAW);l.n=data.length/8;
  }
  setMap(world:World,states:States,film:Pick<Film,'countries'|'bounds'>){
    this.map=[world,states,film];if(this.lost)return;const key=film.countries.join()+JSON.stringify(film.bounds);if(this.mapKey===key&&this.world===world)return;this.mapKey=key;this.world=world;
    const g=this.g,F=world.f.map(f=>({id:f.id,r:f.d||(f.d=decode(f.r,world.q))})),hi=new Set(film.countries);
    const draw=(w:number,h:number,X:(x:number)=>number,Y:(y:number)=>number,shift:number[])=>{const c=new OffscreenCanvas(w,h),x=c.getContext('2d')!;x.fillStyle='#000';x.fillRect(0,0,w,h);for(const f of F){x.fillStyle=hi.has(f.id)?'#ff0':'#f00';for(const s of shift){x.beginPath();for(const r of f.r){for(let i=0;i<r.length;i+=2){const a=X(r[i]+s),b=Y(r[i+1]);i?x.lineTo(a,b):x.moveTo(a,b)}x.closePath()}x.fill('evenodd')}}return c};
    const tex=(old:WebGLTexture|undefined,c:OffscreenCanvas)=>{if(old)g.deleteTexture(old);const t=g.createTexture();g.bindTexture(g.TEXTURE_2D,t);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,c);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MAG_FILTER,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_S,g.CLAMP_TO_EDGE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_WRAP_T,g.CLAMP_TO_EDGE);return t};
    this.mw=tex(this.mw,draw(4096,2048,x=>(x+180)/360*4096,y=>(90-y)/180*2048,[0]));
    const b=film.bounds,w=b.lo1-b.lo0,h=b.la1-b.la0;this.reg=w<130?b:null;
    if(this.reg){const s=Math.min(4096/w,4096/h,60),W=Math.ceil(w*s),H=Math.ceil(h*s);this.mr=tex(this.mr,draw(W,H,x=>(x-b.lo0)/w*W,y=>(b.la1-y)/h*H,[-360,0,360]))}
    const segs=(rings:Float32Array[],max=1.2)=>{const o:number[]=[];for(const r of rings)for(let i=2;i<r.length;i+=2){const x0=r[i-2],y0=r[i-1],x1=r[i],y1=r[i+1];if(Math.abs(x0)>179.9&&Math.abs(x1)>179.9)continue;if(y0<-89||y1<-89)continue;const n=Math.max(1,Math.ceil(Math.hypot(x1-x0,y1-y0)/max));for(let k=0;k<n;k++)o.push(...vec([mix(y0,y1,k/n),mix(x0,x1,k/n)]),...vec([mix(y0,y1,(k+1)/n),mix(x0,x1,(k+1)/n)]),0,0)}return new Float32Array(o)};
    this.line('world',segs(F.filter(f=>!hi.has(f.id)).flatMap(f=>f.r)));this.line('own',segs(F.filter(f=>hi.has(f.id)).flatMap(f=>f.r)));
    this.line('states',segs(film.countries.flatMap(c=>states.s[c]?decode(states.s[c],states.q):[])));
  }
  setFilm(film:Scene){this.film=film;if(this.lost)return;film.trips.forEach((T,i)=>{const o:number[]=[];for(let k=1;k<T.P.length;k++)if(T.s[k]>T.s[k-1])o.push(...T.P[k-1],...T.P[k],T.tm[k-1],T.tm[k]);this.line('t'+i,new Float32Array(o))})}
  draw(t:number,st:Style){
    const g=this.g,F=this.film,W=this.c.width,H=this.c.height,cam=F.cam(t),px=Math.min(W,H)/1080;this.cam=cam;if(this.lost)return;
    g.viewport(0,0,W,H);g.disable(g.DEPTH_TEST);g.disable(g.BLEND);g.depthMask(true);g.clearColor(...st.bg,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
    let u=this.G.u;g.useProgram(this.G.p);g.bindVertexArray(this.empty);
    const la=Math.asin(cam.C[2]),lo=Math.atan2(cam.C[1],cam.C[0]);
    g.uniform2f(u.res,W,H);g.uniform2f(u.sh,cam.sx,cam.sy);g.uniform3fv(u.f,cam.f);g.uniform3fv(u.r,cam.r);g.uniform3fv(u.u,cam.u);g.uniform3fv(u.e,cam.e);g.uniform1f(u.tn,Math.tan(FOV/2));g.uniform1f(u.asp,cam.asp);g.uniform1f(u.hh,cam.h);g.uniform1f(u.lat0,la);g.uniform1f(u.lng0,lo);g.uniform1f(u.dk,st.dark);g.uniform1f(u.div,F.portrait?150:105);
    g.uniform1f(u.hasR,this.reg?1:0);if(this.reg)g.uniform4f(u.rg,this.reg.lo0,this.reg.lo1,this.reg.la0,this.reg.la1);g.uniform3fv(u.bg,st.bg);g.uniform4f(u.tones,st.dotW,st.dotI,st.fillW,st.fillI);
    g.activeTexture(g.TEXTURE0);g.bindTexture(g.TEXTURE_2D,this.mw!);g.uniform1i(u.mw,0);g.activeTexture(g.TEXTURE1);g.bindTexture(g.TEXTURE_2D,this.reg?this.mr!:this.mw!);g.uniform1i(u.mr,1);g.drawArrays(g.TRIANGLES,0,3);
    // ---- lines
    g.useProgram(this.L.p);u=this.L.u;g.uniformMatrix4fv(u.M,false,cam.M);g.uniform3fv(u.C,cam.C);g.uniform3fv(u.E,cam.E);g.uniform3fv(u.N,cam.N);g.uniform3fv(u.eye,cam.eyeW);g.uniform2f(u.res,W,H);g.uniform3fv(u.bg,st.bg);g.enable(g.BLEND);g.uniform1f(u.tn,t);
    const ext=()=>{g.blendEquation(st.dark?g.MAX:g.MIN);g.blendFunc(g.ONE,g.ONE)},nor=()=>{g.blendEquation(g.FUNC_ADD);g.blendFuncSeparate(g.SRC_ALPHA,g.ONE_MINUS_SRC_ALPHA,g.ONE,g.ONE)};
    const L=(n:string,w:number,col:V3,a:number,mode:number,time=0)=>{const l=this.lines[n];if(!l||!l.n||a<=.003)return;g.uniform1f(u.w,w*px);g.uniform4f(u.col,...col,a);g.uniform1i(u.mode,mode);g.uniform1f(u.fl,time);g.bindVertexArray(l.vao);g.drawArraysInstanced(g.TRIANGLE_STRIP,0,4,l.n)};
    const near=1-ss(40,120,cam.h/(F.portrait?1.5:1));ext();L('world',1.1,st.ink,st.world*(.35+.65*near),0);L('states',1.9,st.ink,st.border*near,0);L('own',2.1,st.ink,st.outline*(.45+.55*near),0);
    const fin=ss(F.fin+.2,F.fin+1.6,t),pa=st.ink.map((c,i)=>mix(st.bg[i],c,st.past))as V3,run=F.trips.map((T,i)=>({T,i})).filter(q=>t>=q.T.t0);
    if(st.dark)for(const{T,i}of run){const on=Math.max(fin,t<T.t1+.6?1-ss(T.t1-.1,T.t1+.6,t):0);ext();L('t'+i,64,st.acc,.26*on,1,1)}
    nor();for(const{i}of run)L('t'+i,7.5,st.bg,.55,2,1);
    for(const{T,i}of run){const on=Math.max(fin,1-ss(T.t1-.1,T.t1+.6,t));const c=pa.map((p,k)=>mix(p,st.acc[k],on))as V3;L('t'+i,mix(2.4,4.8,on),c,1,2,1)}
    this.vehicles(t,cam,st);g.bindVertexArray(null);
  }
  vehicles(t:number,cam:Camera,st:Style){
    const F=this.film,T=F.trips.find(q=>t>=q.t0&&t<q.t1);if(!T||!this.vao)return;const g=this.g;
    const j=T.runs.reduce((a,q,i)=>t>=q.a-.02?i:a,0),R=T.runs[j],m=R.mode;
    const show=ss(T.t0+.35,T.t0+.9,t)*(1-ss(T.t1-.45,T.t1-.1,t))*(j&&T.runs[j-1].mode!==m?ss(R.a-.02,R.a+.3,t):1);if(show<.02)return;
    const big={plane:.135,train:.056,metro:.056,car:.062,bus:.062,motorbike:.062,bicycle:.058,ferry:.085,walk:.04}[m]||.06;
    const sz=big*cam.h*RAD*(F.portrait?.80:1)*show,p=pathAt(T,t);
    const out:Placed[]=[];const put=(k:Vehicle,a:V3,b:V3)=>{let X=norm(add(b,a,-1));const mid=scale(add(a,b),.5);let Z=norm(mid);if(Math.hypot(...add(b,a,-1))<sz*.12){const q=pathAtS(T,R.s0+sz*2),w=pathAtS(T,R.s0);X=norm(add(q,w,-1))}const Y=norm(cross(Z,X));out.push([k,mid,X,Y,m==='plane'?norm(cross(X,Y)):norm(cross(X,Y))])};
    if(m==='train'||m==='metro'){const step=sz*1.05,n=m==='train'?6:3;for(let i=0;i<n;i++){const s=p.s-i*step;if(i&&s-step*.6<R.s0)break;put(m==='train'?(i?'coach':'loco'):(i?'metrocar':'metro'),pathAtS(T,Math.max(R.s0,s-step*.5)),pathAtS(T,Math.min(R.s1,s+step*.5)))}}
    else if(m==='walk')return;
    else{const w=sz*(m==='plane'?.5:.9);let a=pathAtS(T,Math.max(R.s0,p.s-w)),b=pathAtS(T,Math.min(R.s1,p.s+w));put(({plane:'plane',ferry:'boat',motorbike:'bike',bicycle:'bike'}as Partial<Record<Mode,Vehicle>>)[m]||'car',a,b);out[0][1]=p.P}
    g.useProgram(this.V.p);const u=this.V.u;g.uniformMatrix4fv(u.M,false,cam.M);g.uniform1f(u.sz,sz);g.uniform3fv(u.acc,st.acc);g.uniform1f(u.dk,st.dark);g.uniform3fv(u.L,norm([-.45,-.35,.82]));g.bindVertexArray(this.vao);
    const loc=(v:V3):V3=>[dot(v,cam.E),dot(v,cam.N),dot(v,cam.C)];
    const go=(o:Placed,pos:V3)=>{g.uniform3fv(u.X,loc(o[2]));g.uniform3fv(u.Y,loc(o[3]));g.uniform3fv(u.Z,loc(o[4]));g.uniform3fv(u.O,cam.local(pos));g.drawArrays(g.TRIANGLES,...VIX[o[0]]as[number,number])};
    // soft shadow, separating rim, then the model
    g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendEquation(g.MIN);g.blendFunc(g.ONE,g.ONE);g.uniform1f(u.grow,0);g.uniform1f(u.flat_,1);const sd=st.dark?.055:.80;g.uniform4f(u.solid,sd,sd,sd,1);for(const o of out)go(o,scale(norm(o[1]),1+1e-6));
    g.blendEquation(g.FUNC_ADD);g.disable(g.BLEND);g.uniform1f(u.flat_,0);g.uniform1f(u.grow,.022);g.uniform4f(u.solid,...st.bg,1);for(const o of out)go(o,o[1]);
    g.clear(g.DEPTH_BUFFER_BIT);g.enable(g.DEPTH_TEST);g.depthFunc(g.LEQUAL);g.uniform1f(u.grow,0);g.uniform4f(u.solid,0,0,0,0);for(const o of out)go(o,o[1]);g.disable(g.DEPTH_TEST);
  }
}
