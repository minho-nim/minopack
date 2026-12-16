import {atmosphere} from "./weather.mjs";

export const times = ["자동","아침","낮","노을","밤"];
const months = {봄:3, 여름:6, 가을:9, 겨울:0};
const codes = {맑음:0,"구름 많음":2,흐림:3,비:63,눈:73,안개:45,뇌우:95};
export const seasons = ["자동",...Object.keys(months)];
export const skies = ["자동",...Object.keys(codes)];
export const defaults = {
  time:"자동", season:"자동", weather:"자동", brightness:100,
  train:true, cars:true, ferry:true, aircraft:true, power:false, motion:"auto"
};

export function readScenery(value, legacyMotion) {
  const result = {...defaults};
  for (const [key,choices] of Object.entries({time:times,season:seasons,weather:skies})) {
    if (choices.includes(value?.[key])) result[key]=value[key];
  }
  for (const key of ["train","cars","ferry","aircraft","power"]) {
    if (typeof value?.[key]==="boolean") result[key]=value[key];
  }
  const level=value?.brightness;
  if (Number.isInteger(level) && level>=45 && level<=120) result.brightness=level;
  const motion=value?.motion ?? legacyMotion;
  if (["auto","calm","off"].includes(motion)) result.motion=motion;
  return result;
}

export function sceneTime(choice, minute, rise, set) {
  return ({아침:rise+30,낮:(rise+set)/2,노을:set,밤:1320})[choice] ?? minute;
}
export function sceneDay(choice, day) {
  return choice==="자동" ? day : Date.UTC(2024,months[choice],choice==="가을" ? 30 : 14)/86400000;
}
export function sceneSky(choice, sky) {
  if(choice==="자동") return sky;
  const preset=atmosphere({weather_code:codes[choice]});
  return {...preset,wind:sky.wind,crosswind:sky.crosswind};
}
