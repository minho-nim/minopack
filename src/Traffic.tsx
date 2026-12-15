import {memo} from "react";
import {Train} from "./Vehicles";
import {Bridge,bridgeView} from "./Bridge";
// Track coordinates are in the original wallpaper pixels. Scale around
// the vanishing point so the cars stay on the rails as they approach.
export const Traffic=memo(function Traffic({portrait,cars,train}:{portrait:boolean;cars:boolean;train:boolean}){
  const {width,height,vanishing:x,origin:y,slope}=bridgeView(portrait);
  const id = portrait ? "phone" : "wide";
  const base = y - x * slope;
  return (
    <svg
      key={id} className={"track " + id}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <defs>
        <clipPath id="rail-water">
          <path d={portrait?"M0 0H436V993H280L200 943H115L0 1009Z":"M0 0H636V679H355V650L0 697Z"}/>
        </clipPath>
      </defs>
      <Bridge phone={portrait} cars={cars}>
        {train && <g clipPath="url(#rail-water)"><g transform={`translate(${x} ${base})`}>
          <g className="commuter outbound">
            <Train distance={x} slope={slope-17/x} outbound/>
          </g>
          <g className="commuter">
            <Train distance={x} slope={slope}/>
          </g>
        </g></g>}
      </Bridge>
    </svg>
  );
});
export const Riverside=memo(function Riverside() {
  // Fixed groups so that re-rendering the clock never relocates lights.
  return (
    <div className="riverside">
      {Array.from({ length: 84 }, (_, i) => {
        const threshold = 0.26 + ((i * 29) % 47) / 100;
        return (
          <i
            key={i}
            style={{
              left: i * 1.18 + Math.sin(i) * 0.36 + 0.3 + "%",
              top: Math.sin(i * 13) * 45 + "%",
              width: 1 + (i % 4) + "px",
              opacity: `clamp(0, (var(--night,0) - ${threshold}) * 3, ${0.35 + (i % 6) * 0.1})`,
            }}
          />
        );
      })}
    </div>
  );
});
