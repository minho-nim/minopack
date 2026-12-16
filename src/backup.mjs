import {validInk} from "./ink.mjs";
import {KEY,normalize,boardLayout} from "./state.mjs";
import {readScenery} from "./scenery.mjs";
import {readLevels,readStudio} from "./studioLevels.mjs";

export const keys={
  kit:KEY,view:KEY+":view",panel:"minopack:panel:v1",scene:"minopack:scenery:v1",
  ink:"minopack:studio-ink:v1",studio:"minopack:studio-levels:v1",note:"minopack:studio-note",bookmark:"minopack:studio-bookmark"
};
export const limit=1024*1024;
export const sizeError="1MB 이하의 파일만 복원할 수 있어요.";
export const originalPanel={opacity:61,blur:21,dark:false,dim:0,auto:true};
export function readPanel(value){
  function level(key,min,max){
    const n=value?.[key];
    return Number.isInteger(n)&&n>=min&&n<=max?n:originalPanel[key];
  }
  return {opacity:level("opacity",30,100),blur:level("blur",0,36),dark:value?.dark===true,auto:typeof value?.auto==="boolean"?value.auto:!value?.dark,dim:level("dim",0,80)};
}

/** @param {number[][][]=} ink */
export function validBookmark(note,index,ink=undefined){
  return Number.isInteger(index)&&index>=0&&typeof note==="string"&&(!!note.split("\f")[index]?.trim()||!!ink?.[index]?.length);
}

export function snapshot(settings,storage,includeNote){
  const raw=storage.getItem(keys.studio);
  const saved=readStudio(raw?JSON.parse(raw):null);
  const studio=saved.presets.length?saved:readLevels(saved);
  const note=includeNote?storage.getItem(keys.note):null;
  const ink=includeNote?JSON.parse(storage.getItem(keys.ink)||"[]"):[];
  const drawn=validInk(ink,(note??"").split("\f").length)&&ink.some(page=>page.length);
  const bookmark=note||drawn?Number(storage.getItem(keys.bookmark)??-1):-1;
  return {version:2,kit:{...settings.kit,board:boardLayout(settings.kit.board)},view:settings.view,panel:settings.panel,scene:settings.scene,studio,
    ...(note||drawn?{note:note??""}:{}),...(drawn?{ink}:{}),...(validBookmark(note,bookmark,ink)?{bookmark}:{})};
}

function check(ok){
  if(!ok)throw Error("백업 형식이나 설정값이 올바르지 않아요.");
}
function checked(value,clean){
  check(value && Object.keys(clean).every(key=>value[key]===clean[key]));
  return clean;
}
export function parseBackup(data,ids){
  const legacy=data?.version===1;
  if(!legacy && data?.version!==2)throw Error("지원하지 않는 백업 파일이에요.");
  const raw=legacy?data:data.kit;
  const kit=normalize(raw,ids);
  check([...raw.pinned,...raw.recent].every(id=>typeof id==="string"));
  if(raw.board!==undefined){
    const clean=boardLayout(raw.board);
    if(raw.board?.alpha!==undefined)check(raw.board.alpha===clean.alpha);
    if(raw.board?.appOrder!==undefined)check(JSON.stringify(raw.board.appOrder)===JSON.stringify(clean.appOrder));
    if(raw.board?.favoriteAt!==undefined)check(raw.board.favoriteAt===(clean.favoriteAt??0));
    if(raw.board?.cards!==undefined){
      const cards=raw.board.cards;
      check(cards && typeof cards==="object" && !Array.isArray(cards));
      for(const [name,card] of Object.entries(cards)){
        check(Object.hasOwn(clean.cards??{},name) && card && !Array.isArray(card));
        check(Object.entries(card).every(([k,v])=>Object.hasOwn(clean.cards[name],k)&&clean.cards[name][k]===v));
      }
    }
    check(raw.board?.compact===clean.compact && JSON.stringify(raw.board.groups)===JSON.stringify(clean.groups));
  }
  if(legacy)return {version:1,kit};
  check(raw.board!==undefined);
  check(["grid","list"].includes(data.view));
  check(data.note===undefined||typeof data.note==="string");
  check(data.ink===undefined||typeof data.note==="string"&&validInk(data.ink,data.note.split("\f").length));
  check(data.bookmark===undefined||validBookmark(data.note,data.bookmark,data.ink));
  const studio=readStudio(data.studio);
  checked(data.studio,readLevels(data.studio));
  if(data.studio.routine!==undefined){
    const value=data.studio.routine;
    check(value&&typeof value==="object"&&!Array.isArray(value));
    check(Object.entries(value).every(([slot,name])=>Object.hasOwn(studio.routine,slot)&&studio.routine[slot]===name));
  }
  if(data.studio.presets!==undefined){
    check(Array.isArray(data.studio.presets)&&data.studio.presets.length===studio.presets.length);
    studio.presets.forEach(({name,room},i)=>{
      const saved=data.studio.presets[i];
      check(saved.name===name && Object.keys(saved.room).length===Object.keys(room).length);
      checked(saved.room,room);
    });
  }
  return {version:2,kit,view:data.view,panel:checked({...data.panel,auto:data.panel?.auto??false},readPanel({...data.panel,auto:data.panel?.auto??false})),
    scene:checked({aircraft:true,...data.scene},readScenery(data.scene)),studio:studio.presets.length?studio:readLevels(studio),
    ...((data.note||data.ink)?{note:data.note}:{}),...(data.ink?{ink:data.ink}:{}),...(data.bookmark!==undefined?{bookmark:data.bookmark}:{})};
}

// Only write known keys. A legacy restore leaves other preferences untouched.
export function entries(data,withNote){
  const pairs=[[keys.kit,JSON.stringify(data.kit)]];
  if(data.version===2){
    pairs.push([keys.view,data.view]);
    for(const name of ["scene","panel","studio"])pairs.push([keys[name],JSON.stringify(data[name])]);
    if(withNote&&(data.note||data.ink))pairs.push([keys.ink,data.ink?JSON.stringify(data.ink):null],[keys.bookmark,data.bookmark===undefined?null:String(data.bookmark)],[keys.note,data.note]);
  }
  return pairs;
}

export function replaceSettings(storage,pairs){
  const previous=pairs.map(([key])=>[key,storage.getItem(key)]);
  function write([key,value]){
    if(value===null)storage.removeItem(key);
    else storage.setItem(key,value);
  }
  let count=0;
  try{
    for(const pair of pairs){write(pair);count++}
  }catch{
    let failed=false;
    for(const pair of previous.slice(0,count).reverse()){
      try{write(pair)}catch{failed=true}
    }
    throw Error(failed?"일부 설정을 되돌리지 못했어요. 저장 공간을 확인해 주세요.":"저장하지 못해 이전 설정을 유지했어요. 기기 저장 공간을 확인해 주세요.");
  }
  return previous;
}
