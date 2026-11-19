import {isDeepStrictEqual as equal} from 'node:util';
import {markerStart,markerEnd} from './source.mjs';
const normalize=text=>text.replace(/\r\n/g,'\n').replace(/[ \t]+$/gm,'').trim();
// Locate the managed block by its markers so edits elsewhere in the file never matter.
// hashMarkers selects '#' comment markers (TOML config, .gitignore) instead of HTML comments.
export function findBlock(text, hashMarkers=false) {
  const start=hashMarkers?'# fridaynight:begin':markerStart,end=hashMarkers?'# fridaynight:end':markerEnd;
  const a=text.indexOf(start),b=text.indexOf(end);
  if(a<0&&b<0) return null;
  if(a<0||b<a||text.indexOf(start,a+1)>=0||text.indexOf(end,b+1)>=0) throw new Error('Malformed managed block markers');
  let stop=b+end.length;
  if(text[stop]==='\r')stop++;
  if(text[stop]==='\n')stop++;
  return {start:a,stop,body:text.slice(a,stop)};
}
export const sameBlock=(a,b)=>normalize(a)===normalize(b);
// Returns the merged text. A block the user customized is kept as-is (customized: true).
export function textMerge(current, previous, next, hashMarkers=false) {
  const found=findBlock(current,hashMarkers);
  if(!found) {
    if(!next) return {text:current,customized:false,missing:Boolean(previous)};
    return {text:current+(current && !current.endsWith('\n')?'\n':'')+next,customized:false,missing:Boolean(previous)};
  }
  const expected=previous??next;
  if(!expected || !sameBlock(found.body,expected)) return {text:current,customized:true,missing:false};
  return {text:current.slice(0,found.start)+(next||'')+current.slice(found.stop),customized:false,missing:false};
}
function object(v) {return v!==null && typeof v==='object' && !Array.isArray(v);}
export function removeFragment(current, fragment, trail='') {
  if(Array.isArray(fragment)) {
    if(!Array.isArray(current)) throw new Error(`Edited config: ${trail}`);
    const result=structuredClone(current);
    for(const item of fragment) {
      const at=result.findIndex(x=>equal(x,item));
      if(at<0) throw new Error(`Edited managed array: ${trail}`);
      result.splice(at,1);
    }
    return result;
  }
  if(object(fragment)) {
    if(!object(current)) throw new Error(`Edited config: ${trail}`);
    const result=structuredClone(current);
    for(const [key,value] of Object.entries(fragment)) {
      const rest=removeFragment(result[key],value,`${trail}/${key}`);
      if(rest===undefined || (object(rest)&&!Object.keys(rest).length) || (Array.isArray(rest)&&!rest.length)) delete result[key];
      else result[key]=rest;
    }
    return result;
  }
  // A value the user changed is theirs now: keep it rather than conflict.
  if(!equal(current,fragment)) return current;
}
export function addFragment(current, fragment, trail='') {
  if(Array.isArray(fragment)) {
    if(current!==undefined&&!Array.isArray(current)) throw new Error(`Config collision: ${trail}`);
    const result=structuredClone(current||[]);
    for(const item of fragment) if(!result.some(x=>equal(x,item))) result.push(item);
    return result;
  }
  if(object(fragment)) {
    if(current!==undefined&&!object(current)) throw new Error(`Config collision: ${trail}`);
    const result=structuredClone(current||{});
    for(const [key,value] of Object.entries(fragment)) result[key]=addFragment(result[key],value,`${trail}/${key}`);
    return result;
  }
  // An existing user value wins over a FridayNight default and is not recorded as managed.
  return current!==undefined?current:fragment;
}
