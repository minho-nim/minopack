import {Train} from "./Vehicles";
import {Bridge} from "./Bridge";
// Track coordinates are in the original wallpaper pixels. Scale around
// the vanishing point so the cars stay on the rails as they approach.
function Rail({ portrait }: { portrait: boolean }) {
  const [width, height, x, y, slope] = portrait
    ? [941, 1672, 436, 945, 0.32]
    : [1672, 941, 636, 664, 0.252];
  const id = portrait ? "phone" : "wide";
  const base = y - x * slope;
  return (
    <svg
      className={"track " + id}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <Bridge phone={portrait} front={false}/>
      <g transform={`translate(${x} ${base})`}>
        <g
          className="commuter"
          onAnimationIteration={(event) => {
            // Vary each crossing without resetting its position at the loop boundary.
            const crossing = event.currentTarget.getAnimations()[0];
            crossing?.updatePlaybackRate(0.82 + Math.random() * 0.36);
          }}
        >
          <Train distance={x} slope={slope}/>
        </g>
      </g>
      {(portrait ? [42, 90, 150, 208] : [61, 118, 193, 255]).map((p) => (
        <path
          key={p}
          d={`M${p} ${y - p * slope + 3}v-48`}
          stroke="#e0e6eb"
          strokeWidth="2.2"
        />
      ))}
      <Bridge phone={portrait} front/>
    </svg>
  );
}
export function Riverside() {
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
}
export function Traffic() {
  return <><Rail portrait={false}/><Rail portrait/></>;
}
