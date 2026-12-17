import {homeOptions} from "./home.mjs";
export const KEY='minopack:kit:v1';
export const defaults=()=>({version:1,pinned:['valumin','nutrifit','musclemap','choicepilot'],recent:[],theme:'system'});
const catalogId=id=>id==="tool-merge"||id==="tool-photos"?"tool-split":id;
export function readFolders(raw,ids){
 const names=new Set();
 if(!Array.isArray(raw))return [];
 return raw.flatMap(f=>{
  if(typeof f?.name!=="string"||!Array.isArray(f.ids))return [];
  const name=f.name.trim();
  const items=[...new Set(f.ids.map(catalogId).filter(id=>ids.includes(id)))];
  if(!name||name.length>24||!items.length||names.has(name))return [];
  names.add(name);
  return [{name,ids:items}];
 });
}
export function normalize(value,ids){
 if(!value||value.version!==1||!Array.isArray(value.pinned)||!Array.isArray(value.recent)||!['system','light','dark'].includes(value.theme))throw Error('미노팩 백업 파일을 확인해 주세요.');
 const unique=a=>[...new Set(a.map(catalogId).filter(x=>typeof x==='string'&&ids.includes(x)))];
 const recent=unique(value.recent).slice(0,6);
 return {...(value.lastDemo===true && recent[0]==="valumin"?{lastDemo:true}:{}),version:1,pinned:unique(value.pinned),recent,theme:value.theme,...(value.folders?{folders:readFolders(value.folders,ids)}:{}),...(value.home?{home:homeOptions(value.home)}:{}),...(value.board ? {board:boardLayout(value.board)} : {})};
}
export function move(items,id,delta){const i=items.indexOf(id),j=i+delta;if(i<0||j<0||j>=items.length)return items;const next=[...items];[next[i],next[j]]=[next[j],next[i]];return next;}
export function opened(recent,id){return [id,...recent.filter(x=>x!==id)].slice(0,6);}

export const boardGroups=['생활','건강','도구','게임'];
export const sizes=["작게","기본","크게"];
export const details=["이름","요약","설명"];
export function boardOrder(board){
 const names=[...board.groups];
 names.splice(board.favoriteAt??0,0,"즐겨찾기");
 return names;
}
export function cardStyle(board,name){
 const card=board.cards?.[name];
 return {size:card?.size??(board.compact?"작게":"기본"),
  info:card?.info??(board.compact?"이름":"요약"),hidden:card?.hidden===true};
}
export function boardLayout(value){
 const groups=Array.isArray(value?.groups)?value.groups:[];
 /** @type {Record<string,{size?:string,info?:string,hidden?:boolean}>} */
 const cards={};
 for(const name of ["즐겨찾기",...boardGroups]){
  const card=value?.cards?.[name];
  const clean={
   ...(sizes.includes(card?.size)?{size:card.size}:{}),
   ...(details.includes(card?.info)?{info:card.info}:{}),
   ...(card?.hidden===true?{hidden:true}:{})
  };
  if(Object.keys(clean).length)cards[name]=clean;
 }
 const at=value?.favoriteAt;
 const appOrder=Array.isArray(value?.appOrder)
  ? [...new Set(value.appOrder.filter(id=>typeof id==="string" && /^[a-z0-9_-]{1,64}$/i.test(id)))].slice(0,100) : [];
 return {
  groups:[...new Set([...groups.filter(x=>boardGroups.includes(x)),...boardGroups])],
  compact:value?.compact===true,
  ...(appOrder.length?{appOrder}:{}),
  ...(Number.isInteger(value?.alpha)&&value.alpha>=50&&value.alpha<=100?{alpha:value.alpha}:{}),
  ...(Number.isInteger(at)&&at>0&&at<=boardGroups.length?{favoriteAt:at}:{}),
  ...(Object.keys(cards).length?{cards}:{})
 };
}
