import {test} from "node:test";
import assert from "node:assert/strict";
import {defaults} from "../src/state.mjs";
import {defaults as scene} from "../src/scenery.mjs";
import {snapshot,parseBackup,replaceSettings,entries,keys,originalPanel} from "../src/backup.mjs";

const kit={...defaults(),board:{groups:["게임","건강","생활","도구"],compact:true}};
const settings={kit,view:"list",panel:{...originalPanel,dim:61},scene:{...scene,weather:"비",motion:"calm"}};
function memory(){
 const db=new Map([[keys.note,"나만의 메모"],[keys.studio,'{"lamp":57,"curtain":25}']]);
 return {db,getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v),removeItem:k=>db.delete(k)};
}
test("기본 백업은 메모를 읽지 않고 선택한 경우에만 복원한다",()=>{
 const storage=memory();
 const plain=snapshot(settings,{getItem:k=>{assert.notEqual(k,keys.note);return storage.getItem(k)}},false);
 assert.equal("note" in plain,false);
 const data=snapshot(settings,storage,true);
 assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(data)),kit.pinned),data);
 assert.equal(entries(data,false).some(([k])=>k===keys.note),false);
 assert.equal(entries(data,true).at(-1)[1],"나만의 메모");
});
test("이전 백업은 앱 구성만 기록하고 빈 즐겨찾기도 유지한다",()=>{
 const data=parseBackup({...defaults(),pinned:[]},kit.pinned);
 assert.deepEqual(data.kit.pinned,[]);
 assert.deepEqual(entries(data,true).map(([key])=>key),[keys.kit]);
});
test("복원 취소와 저장 중 오류 모두 기존 값과 비어 있던 키를 복구한다",()=>{
 const storage=memory(),before=[...storage.db];
 const pairs=entries({...snapshot(settings,storage,true),note:"변경"},true);
 const undo=replaceSettings(storage,pairs);
 assert.equal(storage.getItem(keys.note),"변경");
 replaceSettings(storage,undo);
 assert.deepEqual([...storage.db],before);
 const save=storage.setItem;
 storage.setItem=(k,v)=>{if(k===keys.note)throw Error();save(k,v)};
 assert.throws(()=>replaceSettings(storage,pairs));
 assert.deepEqual([...storage.db],before);
});
test("지원하지 않는 버전, 누락된 설정과 잘못된 값은 거부한다",()=>{
 const data=snapshot(settings,memory(),true);
 for(const bad of [{version:3},{scene:null},{view:"bad"},{studio:{lamp:106,curtain:0}},
   {note:8},{panel:{...originalPanel,opacity:12}},{scene:{...scene,weather:"임의"}}]){
   assert.throws(()=>parseBackup({...data,...bad},kit.pinned));
 }
});

test("대시보드 그룹별 카드 설정과 즐겨찾기 위치를 백업하고 잘못된 값은 거부한다",()=>{
 const board={...kit.board,favoriteAt:2,cards:{즐겨찾기:{size:"작게",info:"이름"},게임:{hidden:true},도구:{info:"설명",size:"크게"}}};
 const data=snapshot({...settings,kit:{...kit,board}},memory(),false);
 assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(data)),kit.pinned).kit.board,board);
 for(const invalid of [{favoriteAt:5},{favoriteAt:-1},{cards:{기타:{hidden:true}}},{cards:{게임:{size:"XL"}}},{cards:{생활:{info:"?"}}},{cards:{건강:{hidden:"false"}}}]){
  assert.throws(()=>parseBackup({...data,kit:{...kit,board:{...board,...invalid}}},kit.pinned));
 }
});
test("대시보드 앱 순서와 카드 불투명도를 백업하고 잘못된 값은 거부한다",()=>{
 const board={...kit.board,appOrder:[...kit.pinned].reverse(),alpha:65};
 const data=snapshot({...settings,kit:{...kit,board}},memory(),false);
 assert.deepEqual(parseBackup(JSON.parse(JSON.stringify(data)),kit.pinned).kit.board,board);
 for(const bad of [{alpha:49},{alpha:101},{appOrder:["abc","abc"]},{appOrder:["<script>"]}]){
  assert.throws(()=>parseBackup({...data,kit:{...kit,board:{...board,...bad}}},kit.pinned));
 }
});

test("예전 커튼 높이는 버리고 여닫은 폭만 복원한다",()=>{
 const storage=memory();
 const studio={lamp:40,curtain:87,raised:72,anchor:28};
 storage.setItem(keys.studio,JSON.stringify(studio));
 const data=snapshot(settings,storage,false);
 assert.deepEqual(parseBackup(data,kit.pinned).studio,{lamp:40,curtain:87});
});
test("비행기 설정이 없는 기존 백업을 읽고, 끄기 선택도 보존한다",()=>{
 const data=snapshot(settings,memory(),false);
 delete data.scene.aircraft;
 assert.equal(parseBackup(data,kit.pinned).scene.aircraft,true);
 data.scene.aircraft=false;
 assert.equal(parseBackup(data,kit.pinned).scene.aircraft,false);
});
test("작업실 프리셋과 자동 바탕화면을 복원하고 잘못된 값은 거부한다",()=>{
 const storage=memory();
 const room={lamp:80,curtain:45,screen:"자동",wood:"월넛",angle:13,kelvin:4100};
 storage.setItem(keys.studio,JSON.stringify({...room,routine:{focus:"독서"},presets:[{name:"독서",room}]}));
 const data=snapshot(settings,storage,false);
 const copy=parseBackup(JSON.parse(JSON.stringify(data)),kit.pinned);
 assert.deepEqual(copy.studio.presets,[{name:"독서",room}]);
 assert.deepEqual(copy.studio.routine,{focus:"독서"});
 copy.studio.presets[0].room.lamp=123;
 assert.throws(()=>parseBackup(copy,kit.pinned));
 delete data.studio.presets;
 delete data.studio.routine;
 assert.deepEqual(parseBackup(data,kit.pinned).studio,room);
});

test("메모를 포함할 때만 고정한 장을 복원하고 잘못된 장 번호를 거부한다",()=>{
 const storage=memory();
 storage.setItem(keys.note,"첫째\f둘째");
 storage.setItem(keys.bookmark,"1");
 assert.equal(snapshot(settings,storage,false).bookmark,undefined);
 const data=parseBackup(snapshot(settings,storage,true),kit.pinned);
 assert.equal(data.bookmark,1);
 assert.equal(entries(data,false).some(([k])=>k===keys.bookmark),false);
 assert.throws(()=>parseBackup({...data,bookmark:2},kit.pinned));
 replaceSettings(storage,entries({...data,bookmark:undefined},true));
 assert.equal(storage.getItem(keys.bookmark),null);
});

test("작업실 폴더는 중복을 제거하고 등록된 앱만 백업에서 불러온다",()=>{
 const folders=[{name:"생활",ids:["valumin","valumin","없는 앱"]},{name:"생활",ids:["nutrifit"]},{name:"",ids:[]}];
 const data=snapshot({...settings,kit:{...kit,folders}},memory(),false);
 assert.deepEqual(parseBackup(data,kit.pinned).kit.folders,[{name:"생활",ids:["valumin"]}]);
});
test("손글씨만 쓴 페이지도 선택한 경우에만 고정과 함께 복원한다",()=>{
 const storage=memory();
 storage.setItem(keys.note,"");
 storage.setItem(keys.bookmark,"0");
 storage.setItem(keys.ink,"[[[30,20,105,210]]]");
 assert.equal(snapshot(settings,storage,false).ink,undefined);
 const data=parseBackup(snapshot(settings,storage,true),kit.pinned);
 assert.equal(data.bookmark,0);
 assert.equal(entries(data,false).some(([k])=>k===keys.ink),false);
 assert.throws(()=>parseBackup({...data,ink:[[[0,1001]]]},kit.pinned));
 const other=memory();
 replaceSettings(other,entries(data,true));
 assert.equal(other.getItem(keys.ink),storage.getItem(keys.ink));
});
