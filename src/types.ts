// Shapes shared by more than one module.
export type LatLng=[number,number];
export type V3=[number,number,number]; // on or near the unit sphere
export type XY=[number,number];
export type Mode='plane'|'train'|'metro'|'bus'|'car'|'motorbike'|'bicycle'|'walk'|'ferry';

// ---- parse.ts: what every export is turned into. Times are epoch milliseconds, offsets are minutes.
export interface Visit{s:number;e:number;off:number;p:LatLng;type:'home'|'work'|null}
export interface Act{s:number;e:number;off:number;offE:number;a:LatLng;b:LatLng;km:number;mode:Mode|null}
export interface Pt{t:number;p:LatLng}
export interface Parsed{visits:Visit[];acts:Act[];pts:Pt[];priv:LatLng[]}

// ---- trips.ts
export interface Place{n:string;p:LatLng;cc:string;ad:string}
export interface City extends Place{pop:number}
export type FindCity=(p:LatLng)=>City|null;
export interface Stop{name:string;p:LatLng;cc:string;dwell:number;t:number;far:number;on:boolean}
export interface Leg{mode:Mode;km:number;ext:number;line:{v:V3;u:number}[];cum:number[];s:number;e:number}
export interface Trip{id?:string;on?:boolean;year:number;home:Place;start:number;end:number;stops:Stop[];legs:Leg[];km:number;ext:number;modes:Mode[];title:string;score:number}
export interface Year{year:number;days:number[];km:number;by:Partial<Record<Mode,number>>;flights:number;regions:number;countries:string[];trips:Trip[];home:City|null}

// ---- worker.ts
export interface WorkerJob{files:File[];base:string;sample?:unknown}
export interface WorkerReply{step?:string;years?:Year[];error?:string}

// ---- film.ts
export interface FilmOptions{title:string;tagline:string;ending:string;shape:'landscape'|'portrait';home:boolean;dates:boolean}
export interface Label{al:'l'|'r'|'c';tx:number;ty:number}
export interface Run{mode:Mode;a:number;b:number;i0:number;i1:number;s0:number;s1:number;ext:number}
export interface FilmStop{name:string;v:V3;at:number;near:number;lab?:Label|null}
export interface FilmTrip{src:Trip;name:string;km:number;t0:number;t1:number;runs:Run[];V:V3[];P:V3[];lift:number[];tm:number[];day:number[];s:number[];stops:FilmStop[];mid:V3;ext:number;homeLab:Label}
export interface Cues{dur:number;web:number;mid:number;finale:number;bells:[number,number][];swells:number[]}
export interface Bounds{lo0:number;lo1:number;la0:number;la1:number}
export interface Camera{h:number;d:number;C:V3;E:V3;N:V3;f:V3;e:V3;r:V3;u:V3;sx:number;sy:number;asp:number;R:number[][];M:Float32Array<ArrayBuffer>;eyeW:V3;local(P:V3):V3;project(P:V3):XY|null}
// the part of a film the renderer needs; the globe on the start page has only this
export interface Scene{trips:FilmTrip[];fin:number;countries:string[];portrait:boolean;bounds:Bounds;cam(t:number):Camera}
export interface Film extends Scene{W:number;H:number;asp:number;dur:number;tIn:number;year:Year;yd:number;opt:FilmOptions;homeV:V3;homeName:string;cum:number[];fact:string;fext:number;unit:number;cues:Cues;finLabels:{name:string;v:V3;home?:boolean;lab:Label}[];dayAt(t:number):number}

// ---- render.ts
export interface Style{dark:0|1;bg:V3;ink:V3;dim:string;paper:string;shade:string;dotW:number;dotI:number;fillW:number;fillI:number;border:number;outline:number;world:number;acc:V3;past:number}
export interface World{q:number;f:{id:string;n:string;r:number[][];d?:Float32Array[]}[]}
export interface States{q:number;s:Record<string,number[][]>}
