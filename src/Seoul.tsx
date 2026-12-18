import {slowWindow} from "./scenePace.mjs";
import {NightSky,Airliner} from "./NightSky";
import {Grove} from "./Grove";
import {openingPlate} from "./launch.mjs";
import {carColors} from "./Vehicles";
import {cityRhythm,windowDrift} from "./traffic.mjs";
import {syncStart} from "./launch.mjs";
import {HomeClock} from "./Home";
import {nextHours} from "./home.mjs";
import "./surfaces.css";
import {sceneDay,sceneTime,sceneSky} from "./scenery.mjs";
import type {Scenery} from "./Scenery";
import {Ferry} from "./Ferry";
import {seoulDay} from "./season.mjs";
import {Current, CityLife} from "./Waterfront";
import { dryingRoad, atmosphere, sceneDensity, motionRates, precipitationMotion } from "./weather.mjs";
import type { CSSProperties } from "react";
import { Landscape } from "./Landscape";
import {Traffic, Riverside} from "./Traffic";
import {Reflections} from "./Reflections";
import { solarTimes, sunlight } from "./daylight.mjs";
import { memo, useMemo, useEffect, useState, useLayoutEffect, useRef } from "react";
import {
  Sun,
  Moon,
  Cloud,
  CloudRain,
  CloudSnow,
  CloudFog,
  CloudLightning,
  CloudSun,
} from "lucide-react";

const clearSky = atmosphere(null);
const endpoint =
  "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.978&current=temperature_2m,weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m&daily=sunrise,sunset&timezone=Asia%2FSeoul&hourly=temperature_2m,weather_code&forecast_days=2";
const clock = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const day = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "long",
  day: "numeric",
  weekday: "short",
});
const minutes = (t: string) =>
  Number(t.slice(-5, -3)) * 60 + Number(t.slice(-2));
type Weather = {
  temp: number;
  sky: ReturnType<typeof atmosphere>;
  rise: number;
  set: number;
  expiry: number;
  hourly: unknown;
};
export function useSeoul(settings:Scenery) {
  const [now, tick] = useState(Date.now);
  const [lastRain,rememberRain]=useState(()=>{
    try{return Number(sessionStorage.getItem("minopack:last-rain")) || 0}catch{return 0}
  });
  const [weather, setWeather] = useState<Weather>();
  useEffect(() => {
    let controller: AbortController | undefined;
    let last = 0;
    async function refresh() {
      if (document.hidden) return;
      tick(Date.now());
      if (!navigator.onLine || Date.now() - last < 900000) return;
      last = Date.now();
      controller?.abort();
      const request = (controller = new AbortController());
      const timeout = setTimeout(() => request.abort(), 8000);
      try {
        const res = await fetch(endpoint, {
          signal: request.signal,
          cache: "no-store",
          credentials: "omit",
          referrerPolicy: "no-referrer",
        });
        if (!res.ok) throw Error();
        const { current, daily, hourly } = await res.json();
        const expiry = Date.parse(current.time + "+09:00") + 3600000;
        if (
          !Number.isFinite(current.temperature_2m) ||
          !Number.isFinite(current.weather_code) ||
          !(expiry > Date.now())
        )
          throw Error();
        if (request.signal.aborted) return;
        const observed=atmosphere(current);
        if(observed.kind==="비" || observed.kind==="뇌우"){
          const timestamp=expiry-3600000;
          rememberRain(timestamp);
          try{sessionStorage.setItem("minopack:last-rain",String(timestamp))}catch{/* session storage unavailable */}
        }
        setWeather({
          temp: Math.round(current.temperature_2m),
          sky: observed,
          rise: minutes(daily?.sunrise?.[0] ?? "invalid"),
          set: minutes(daily?.sunset?.[0] ?? "invalid"),
          expiry,hourly,
        });
      } catch {
        last = Date.now() - 840000;
      } finally {
        clearTimeout(timeout);
      }
    }
    function reconnect() {
      last = 0;
      void refresh();
    }
    let timer: number;
    function schedule() {
      window.clearTimeout(timer);
      document.body.toggleAttribute("data-hidden", document.hidden);
      if (document.hidden) return;
      void refresh();
      // Wake at the next minute boundary, including after returning to the tab.
      timer = window.setTimeout(schedule, 60000 - Date.now() % 60000);
    }
    schedule();
    document.addEventListener("visibilitychange", schedule);
    window.addEventListener("online", reconnect);
    return () => {
      clearTimeout(timer);
      document.body.removeAttribute("data-hidden");
      controller?.abort();
      document.removeEventListener("visibilitychange", schedule);
      window.removeEventListener("online", reconnect);
    };
  }, []);
  const w = weather && weather.expiry > now ? weather : undefined;
  const fallback = solarTimes(now);
  const time = clock.format(now),
    actual = minutes(time),
    rise = w && Number.isFinite(w.rise) ? w.rise : fallback.rise,
    set = w && Number.isFinite(w.set) ? w.set : fallback.set;
  const m = sceneTime(settings.time, actual, rise, set);
  const sky = useMemo(()=>sceneSky(settings.weather, w?.sky ?? clearSky),[settings.weather,w?.sky]);
  // Manual changes need immediate feedback. Keep slow solar transitions afterwards.
  useLayoutEffect(()=>{
    const body=document.body;
    body.dataset.skyPreview="true";
    const timer=setTimeout(()=>delete body.dataset.skyPreview,550);
    return ()=>{clearTimeout(timer);delete body.dataset.skyPreview};
  },[settings.time,settings.weather]);
  const { night, dawn, morning, sunset, gold } = sunlight(
    m + new Date(now).getUTCSeconds() / 60,
    rise,
    set,
  );
  const {traffic,office,home}=cityRhythm(seoulDay(now),m);
  const daylight = Math.max(0, Math.min(1, (m - rise) / (set - rise)));
  useLayoutEffect(() => {
    document.body.style.setProperty("--sun-x", daylight * 100 + "%");
    // Looking north, the morning light comes from the right.
    const side=Math.cos(Math.PI*daylight);
    document.body.style.setProperty("--glint-x", (51 + 14*side) + "%");
    document.body.style.setProperty("--shadow-x", -24*side+"px");
    document.body.style.setProperty("--shadow-length",String(.7+.9*Math.abs(side)));
    document.body.style.setProperty("--direct",String(.24*(1-sky.cloud)*(1-night)));
    document.body.style.setProperty("--gold", String(gold * (1 - sky.cloud)));
    document.body.style.setProperty("--night", String(night));
    document.body.toggleAttribute("data-no-lamps",night<=.18);
    document.body.toggleAttribute("data-no-sun",night===1 && !gold);
    document.body.style.setProperty("--occupancy", String(office));
    document.body.style.setProperty("--residents", String(home));
    for(let i=0;i<8;i++){
      document.body.style.setProperty("--window-"+i,String(windowDrift(m,i)));
    }
    const warmth = 1 - 0.72 * sky.cloud;
    document.body.style.setProperty("--dawn", String(dawn * warmth));
    document.body.style.setProperty("--morning", String(morning * warmth));
    document.body.style.setProperty("--sunset", String(sunset * warmth));
  }, [night, dawn, morning, sunset, gold, daylight, sky.cloud, office, home, m]);
  useEffect(() => {
    const timer = setTimeout(() => {
      document.body.dataset.skyReady = "true";
    }, 500);
    return () => {
      clearTimeout(timer);
      delete document.body.dataset.skyReady;
    };
  }, []);
  const phase =
    m < rise - 30 || m >= set + 45
      ? "night"
      : m < rise + 105
        ? "morning"
        : m >= set - 40
          ? "sunset"
          : m >= set - 150
            ? "afternoon"
            : "day";

  const { kind } = w?.sky ?? clearSky;
  const Icon =
    kind === "눈"
      ? CloudSnow
      : kind === "비"
        ? CloudRain
        : kind === "뇌우"
          ? CloudLightning
          : kind === "안개"
            ? CloudFog
            : kind === "흐림" || kind==="구름 많음"
              ? Cloud
              : actual < rise - 30 || actual >= set + 45
                ? Moon
                : kind !== "맑음"
                  ? CloudSun
                  : Sun;
  return {
    phase,
    time,
    damp:w && settings.weather==="자동" && !sky.strength ? dryingRoad(now,lastRain,sky.wind,sky.cloud) : 0,
    traffic,
    litCity:night>.04,
    skyTime: seoulDay(now)*86400000+(m-540)*60000,
    dayIndex: sceneDay(settings.season,seoulDay(now)),
    sky,
    studioWeather:w?<><Icon/>{w.temp}°</>:null,
    homeClock:<HomeClock now={now} time={time} date={day.format(now)} hours={nextHours(w?.hourly,now)}
      weather={w?<><Icon/>{w.temp}°</>:"날씨"}/>,
    widget: (
      <div className="seoul">
        <span>서울</span>
        <span className="date">{day.format(now)}</span>
        <time>{time}</time>
        {w && (
          <a
            href="https://open-meteo.com/"
            target="_blank"
            rel="noopener noreferrer"
            title={kind + " · Open-Meteo"}
            aria-label={"서울 " + kind + " " + w.temp + "도 · Open-Meteo"}
          >
            <Icon />
            <span className="weather-name">{kind}</span>
            {w.temp}°
          </a>
        )}
      </div>
    ),
  };
}

export const Scene = memo(function Scene({
  dayIndex, traffic, damp, skyTime, litCity,
  phase,
  sky,
  paused,
  settings,
}: {
  settings: Scenery;
  phase: string;
  dayIndex: number;
  skyTime: number;
  litCity:boolean;
  traffic: number;
  damp: number;
  sky: ReturnType<typeof atmosphere>;
  paused: boolean;
}) {
  const { kind, wind, cloud, strength } = sky;
  const snow = kind === "눈";
  const flight=settings.aircraft && !settings.power && settings.motion!=="off" && cloud<.65 && !strength && kind!=="안개";
  const [compact, setCompact] = useState(() => matchMedia("(max-width: 740px)").matches);
  useEffect(() => {
    const media = matchMedia("(max-width: 740px)");
    const resize = () => setCompact(media.matches);
    media.addEventListener("change", resize);
    return () => media.removeEventListener("change", resize);
  }, []);
  const [portrait,setPortrait]=useState(()=>matchMedia("(orientation:portrait)").matches);
  useLayoutEffect(()=>{
    const orientation=matchMedia("(orientation:portrait)");
    const sync=()=>setPortrait(orientation.matches);
    orientation.addEventListener("change",sync);
    return ()=>orientation.removeEventListener("change",sync);
  },[]);
  const density = sceneDensity(strength, compact || settings.power);
  const pace = settings.motion === "calm" ? .55 : 1;
  const drops = Math.ceil(density.drops * pace * (settings.power ? .4 : 1));
  const panorama = useRef<HTMLDivElement>(null);
  // Power saving is opt-in. CSS pause preserves the position of each vehicle.
  useEffect(()=>{
    if(!settings.power || paused)return;
    const node=panorama.current!;
    let timer=0;
    function wake(){
      node.removeAttribute("data-resting");
      clearTimeout(timer);
      timer=window.setTimeout(()=>node.setAttribute("data-resting",""),12000);
    }
    const events=["pointerdown","keydown","wheel","scroll"] as const;
    for(const name of events)window.addEventListener(name,wake,{passive:true});
    wake();
    return ()=>{
      clearTimeout(timer);
      node.removeAttribute("data-resting");
      for(const name of events)window.removeEventListener(name,wake);
    };
  },[settings.power,paused]);
  // Probe briefly after the painting settles, never run a permanent JS loop.
  useEffect(()=>{
    const node=panorama.current!;
    const media=matchMedia("(prefers-reduced-motion: reduce)");
    if(paused || settings.power) return;
    let timer=0, frame=0;
    function cancelProbe(){
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    }
    function sample(){
      cancelProbe();
      if(media.matches || document.hidden || node.hasAttribute("data-light-motion"))return;
      timer=window.setTimeout(probe,2100);
    }
    function probe(){
      if(document.hidden || document.querySelector("#board[open]"))return;
      const gaps:number[]=[];
      let last=0;
      function tick(now:number){
        if(last)gaps.push(now-last);
        last=now;
        if(gaps.length<40)frame=requestAnimationFrame(tick);
        else if(slowWindow(gaps.slice(0,20)) && slowWindow(gaps.slice(20))){
          node.setAttribute("data-light-motion","");
        } else {
          // Catch late stalls without monitoring every animation frame.
          timer=window.setTimeout(probe,15000);
        }
      }
      frame=requestAnimationFrame(tick);
    }
    // A desktop may be smooth on the home screen but slower at the desk.
    // Recheck when the scene becomes visible after closing the dashboard.
    let desk=document.body.classList.contains("at-desk");
    const observer=new MutationObserver(()=>{
      const next=document.body.classList.contains("at-desk");
      if(next===desk)return;
      desk=next;
      // Carry an already constrained home budget into the heavier desk.
      if(!desk || !node.hasAttribute("data-light-motion"))sample();
    });
    observer.observe(document.body,{attributes:true,attributeFilter:["class"]});
    const onClose=(event:Event)=>{
      if(event.target instanceof HTMLDialogElement && event.target.id==="board"
        && !node.hasAttribute("data-light-motion"))sample();
    };
    document.addEventListener("visibilitychange",sample);
    document.addEventListener("close",onClose,true);
    sample();
    window.addEventListener("resize",sample);
    media.addEventListener("change",sample);
    return ()=>{
      cancelProbe();
      node.removeAttribute("data-light-motion");
      document.removeEventListener("visibilitychange",sample);
      observer.disconnect();
      document.removeEventListener("close",onClose,true);
      window.removeEventListener("resize",sample);
      media.removeEventListener("change",sample);
    };
  },[paused,settings.power,kind]);
  const rates=motionRates(sky);
  const {drift, angle}=precipitationMotion(sky);
  useLayoutEffect(()=>{
    // Update the rate on the running animation. Changing duration/direction
    // would move a car or a wave to a different point on every forecast.
    const media=matchMedia("(prefers-reduced-motion: reduce)");

    function sync(){
      const now=Date.now();
      const groups:[string,number][]=[
        [".commuter",rates.train],[".bridge-auto,.sedan",rates.road],
        [".sailing,.wake path",rates.ferry],[".airliner",1],
        [".drops i,.impacts b,.ferry-shine",1],
        [".river-fog",-.6*rates.surface],
        [".channel,.shallows",rates.current],[".breeze",rates.surface],
        [".reflections g,.river i,.light-trails .ripple-phase",rates.shimmer]
      ];
      for(const [selector,rate] of groups) {
        for(const layer of panorama.current!.querySelectorAll(selector)){
          for(const animation of layer.getAnimations()){
            if(!(animation instanceof CSSAnimation)) continue;
            // Remap the entire trip, preserving the easing of each bend.
            const travel=layer.getAttribute("data-travel");
            if(travel && CSS.supports("animation-timing-function","linear(0,1)")){
              animation.effect?.updateTiming({easing:`linear(0, 1 ${Number(travel)*100}%, 1)`});
            }
            syncStart(animation,now,rate*pace);
            animation.updatePlaybackRate(rate * pace);
          }
        }
      }
    }
    sync();
    media.addEventListener("change",sync);

    return ()=>{
      media.removeEventListener("change",sync);

    };
  },[rates.ferry,rates.train,rates.road,rates.current,rates.surface,rates.shimmer,flight,litCity,portrait,compact,pace,kind,phase,drops,damp>0,settings.train,settings.cars,settings.ferry,settings.power]);
  useLayoutEffect(()=>{
    const node=panorama.current!;
    function dispatch(car:SVGElement){
      car.style.visibility=Number(car.dataset.demand)<=traffic?"visible":"hidden";
    }
    // Let each vehicle finish its trip before applying a new timetable.
    for(const car of node.querySelectorAll<SVGElement>("[data-demand]")){
      if(!car.style.visibility || paused || document.body.dataset.skyPreview) dispatch(car);
    }
    function next(event:AnimationEvent){
      const car=event.target;
      if(car instanceof SVGElement && car.dataset.demand){
        dispatch(car);
        // Repaint only at the offscreen end of a trip, never while crossing.
        const batch=Math.round(event.elapsedTime/parseFloat(car.style.animationDuration));
        const index=(batch+Math.round(Number(car.dataset.demand)*37))%carColors.length;
        car.style.setProperty("--paint",carColors[index]);
      }
    }
    node.addEventListener("animationiteration",next);
    return ()=>node.removeEventListener("animationiteration",next);
  },[traffic,portrait,paused,settings.cars,settings.time]);
  const weatherStyle = {
    filter: settings.brightness===100 ? undefined : `brightness(${settings.brightness}%)`,
    "--cloud": cloud,
    "--wind": wind,
    "--water-speed": (4.5-1.7*wind-.6*strength)+"s",
    "--drift-x": drift + "vh",
    "--slant": angle + "deg",
    "--wet": strength,
    "--damp": damp,
    "--sway": sky.crosswind*1.7+"px",
    "--leaf-cover": openingPlate(dayIndex)==="winter"?0:1,
    "--storm": kind === "뇌우" ? 1 : 0,
    "--mist": kind === "안개" ? 0.82 : snow ? 0.46 : strength * 0.32,
  } as CSSProperties;
  return (
    <div
      aria-hidden="true"
      className={"scene " + phase + (paused ? " paused" : "")}
      data-weather={kind}
      data-train={settings.train}
      data-cars={settings.cars}
      data-ferry={settings.ferry}
      data-power={settings.power}
      style={weatherStyle}
    >
      <div className="panorama" data-clear={!cloud && !strength || undefined} ref={panorama}>
        <Landscape staticSky={settings.power||settings.motion==="off"} speed={rates.clouds * pace} dayIndex={dayIndex} />
        <Grove phone={portrait} day={dayIndex} snow={snow} moving={!settings.power&&settings.motion==="auto"}/>
        {damp>0 && <><div className="street-surface rain drying"/><div className="after-rain"/></>}
        {strength>0 && <div className={"street-surface "+(snow?"snow":"rain")}/>}
        <div className="river-glow" />
        {!settings.power && <Current />}
        <Traffic portrait={portrait} cars={settings.cars} train={settings.train}/>
        <div className="haze" />
        {(kind==="안개" || kind==="비" || kind==="뇌우" || damp>0 || phase==="morning") &&
          <div className="river-fog" style={{opacity:kind==="안개" ? .93 : Math.max(.36*(strength||damp),phase==="morning" ? .22*(1-wind) : 0)}}/>}
        <div className="air">
          <div className="dawn-band" />
          <div className="morning-light" />
          <div className="low-sun" />
        </div>
        {phase==="night" && <NightSky epoch={skyTime} cloud={cloud} moving={!settings.power && settings.motion==="auto"}/>}
        {flight && <Airliner/>}
        <div className="lamps" />
        {litCity && <Riverside />}
        <CityLife litCity={litCity} trails={!settings.power} phone={portrait} cars={settings.cars}/>
        {!settings.power && <Reflections />}
        {settings.ferry && <Ferry phone={portrait}/>}
        {!settings.power && <div className="river">
          {Array.from({length: density.ripples}, (_, i) => (
            <i key={i} style={{
              left: (i * 37.37 % 96) + "%",
              top: (i * 71.7 % 98) + "%",
              width: (1 + i % 5) + "%",
              animationDelay: -i * .37 + "s",
              animationDirection: i % 2 ? "alternate" : "alternate-reverse",
            }}/>
          ))}
        </div>}
        {!settings.power && strength > 0 && !snow && (
          <div className="river impacts">
            {Array.from({ length: Math.round((compact ? 12 : 25) * strength) + 3 }, (_, i) => (
              <b key={i} style={{
                left: (i * 37 % 85 + 8) + "%",
                top: (i * 51 % 79 + 12) + "%",
                animationDelay: -(i * 0.53) + "s",
                animationDuration: (3.4 - 1.9 * strength + i % 5 * .21) + "s",
                width: (6 + (i * 51 % 79) / 6) + "px",
              }} />
            ))}
          </div>
        )}
        {strength > 0 && (
          <div className="drops">
            {Array.from({ length: drops }, (_, i) => (
              <i
                key={i}
                style={
                  {
                    left: ((i * 61.8034) % 100) + "%",
                    opacity: 0.34 + (i % 5) * 0.14,
                    "--flake-gap": snow ? (i * 47 % 137 - 68) + "px" : undefined,
                    "--rest": ((i * 37) % 100) + "%",
                    animationDelay: -(i * 0.873) + "s",
                    animationDuration:
                      (snow ? 8 - 3 * wind : 1.45 - 0.7 * strength) *
                        (1 + (i % 3) * .24 + (i % 7) * .035) +
                      "s",
                  } as CSSProperties
                }
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
});
