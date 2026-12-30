// @ts-check
/**
 * @typedef {number} NodeId Root is 0; worker IDs are never recycled.
 * @typedef {number} LayoutVersion
 * @typedef {{op:string, version?:number, params?:Record<string,unknown>, inputs?:Record<string,string|string[]>, bind?:Record<string,string>, context?:Record<string,string|number>}} GraphNode
 * @typedef {{id:string, root:string, start:number, duration:number}} Slide
 * @typedef {{from:string,to:string,op:string,at:number,duration:number}} Transition
 * @typedef {string | {op:string,args:(string|number)[]} | {source:string,key?:string}} Signal
 * @typedef {{params:string[],signals:Record<string,Signal>,output:string}} Subgraph
 * @typedef {{version:number,operators:Record<string,GraphNode>,signals?:Record<string,Signal>,subgraphs?:Record<string,Subgraph>,slides:Slide[],transitions?:Transition[],content?:Record<string,unknown>,stillMs?:number,stepMs?:number}} GraphDoc
 * @typedef {{row:number,value:number,interp?:"step"|"linear"|"smooth"|"ramp"}} Key
 * @typedef {{version:number,bpm:number,rowsPerBeat:number,tracks:Record<string,Key[]>}} TrackDoc
 * @typedef {(
 *   {op:"create",id:NodeId,tag:string,parent:NodeId,before?:NodeId,className?:string} |
 *   {op:"remove",id:NodeId} | {op:"text",id:NodeId,text:string} |
 *   {op:"class",id:NodeId,className:string} | {op:"attr",id:NodeId,name:string,value:string|null} |
 *   {op:"styleStatic",id:NodeId,name:string,value:string} |
 *   {op:"canvas",id:NodeId,width:number,height:number}
 * )} Op
 * @typedef {{slot:number,id:NodeId,prop:`--${string}`,ambient?:string}} SlotDef
 * @typedef {(
 *   {type:"patch",layoutVersion:LayoutVersion,ops:Op[],slots:SlotDef[]} |
 *   {type:"frame",layoutVersion:LayoutVersion,t:number,values:Float32Array,revision:number,workerUs:number,capture?:boolean} |
 *   {type:"ready"} |
 *   {type:"compiled",domains:string[],dependencies:Record<string,string[]>} |
 *   {type:"error",message:string,detail?:unknown}
 * )} ToUI
 * @typedef {(
 *   {type:"init",transport:"sab"|"transfer",sab?:SharedArrayBuffer} |
 *   {type:"load",graph:GraphDoc,tracks:TrackDoc} |
 *   {type:"seek",t:number,steps?:number[],ambientTime?:number|null,signals?:Record<string,number>,revision:number,domains:Record<string,number>,capture?:boolean} |
 *   {type:"canvasReady",id:NodeId,canvas:OffscreenCanvas} | {type:"returnBuffer",buffer:ArrayBuffer}
 * )} ToWorker
 */
export const MAX_SLOTS = 4096;
export const WRITE_SEQ = 0, READY_BANK = 1, LAYOUT_VERSION = 2, SLOT_COUNT = 3;
export const REVISION = 4, WORKER_US = 5;
export const TIME_OFFSET = 6 * Int32Array.BYTES_PER_ELEMENT;
export const BANK_OFFSET = TIME_OFFSET + 2 * Float64Array.BYTES_PER_ELEMENT;

export function sharedBytes(capacity = MAX_SLOTS) {
  if (!Number.isSafeInteger(capacity) || capacity < 1) throw new RangeError("Invalid slot capacity");
  return BANK_OFFSET + 2 * capacity * Float32Array.BYTES_PER_ELEMENT;
}

/** @param {SharedArrayBuffer} sab */
export function sharedViews(sab) {
  const stride = (sab.byteLength - BANK_OFFSET) / 2;
  const capacity = stride / Float32Array.BYTES_PER_ELEMENT;
  sharedBytes(capacity);
  return {
    header: new Int32Array(sab, 0, 6),
    times: new Float64Array(sab, TIME_OFFSET, 2),
    banks: [new Float32Array(sab, BANK_OFFSET, capacity), new Float32Array(sab, BANK_OFFSET + stride, capacity)],
  };
}
