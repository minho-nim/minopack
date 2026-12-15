import {homeOptions} from "./home.mjs";
export const KEY='minopack:kit:v1';
export const defaults=()=>({version:1,pinned:['valumin','nutrifit','musclemap','choicepilot'],recent:[],theme:'system'});
export function normalize(value,ids){
 if(!value||value.version!==1||!Array.isArray(value.pinned)||!Array.isArray(value.recent)||!['system','light','dark'].includes(value.theme))throw Error('미노팩 백업 파일을 확인해 주세요.');
 const unique=a=>[...new Set(a.filter(x=>typeof x==='string'&&ids.includes(x)))];
 return {version:1,pinned:unique(value.pinned),recent:unique(value.recent).slice(0,6),theme:value.theme,...(value.home?{home:homeOptions(value.home)}:{}),...(value.board ? {board:boardLayout(value.board)} : {})};
}
export function move(items,id,delta){const i=items.indexOf(id),j=i+delta;if(i<0||j<0||j>=items.length)return items;const next=[...items];[next[i],next[j]]=[next[j],next[i]];return next;}
export function opened(recent,id){return [id,...recent.filter(x=>x!==id)].slice(0,6);}

export const boardGroups=['생활','건강','도구','게임'];
export function boardLayout(value){
 const groups=Array.isArray(value?.groups)?value.groups:[];
 return {
  groups:[...new Set([...groups.filter(x=>boardGroups.includes(x)),...boardGroups])],
  compact:value?.compact===true
 };
}
