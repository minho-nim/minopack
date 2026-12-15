import {useEffect, useRef} from "react";
// Track coordinates are in the original wallpaper pixels. Scale around
// the vanishing point so the cars stay on the rails as they approach.
function Rail({ portrait }: { portrait: boolean }) {
  const [width, height, x, y, slope] = portrait
    ? [941, 1672, 510, 820, 0.34]
    : [1672, 941, 665, 756, 0.248];
  const id = portrait ? "phone" : "wide";
  const base = y - x * slope;
  return (
    <svg
      className={"track " + id}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id={id + "-metal"} x2="0" y2="1">
          <stop stopColor="#f1f5f7" />
          <stop offset=".22" stopColor="#a9bdcf" />
          <stop offset=".85" stopColor="#dce0df" />
          <stop offset="1" stopColor="#536778" />
        </linearGradient>
        <pattern
          id={id + "-windows"}
          width="17"
          height="20"
          patternUnits="userSpaceOnUse"
        >
          <rect width="12" height="10" y="2" rx="1" fill="#344c66" />
          <rect width="12" height="8" y="3" fill="#ffda92" opacity="var(--night,0)" />
          <path d="M2 4h8" stroke="#65819b" />
        </pattern>
      </defs>
      <g transform={`translate(${x} ${base})`}>
        <g
          className="commuter"
          onAnimationIteration={(event) => {
            // Vary each crossing without resetting its position at the loop boundary.
            const crossing = event.currentTarget.getAnimations()[0];
            crossing?.updatePlaybackRate(0.82 + Math.random() * 0.36);
          }}
        >
          {Array.from({ length: 7 }, (_, i) => {
            const size = 1 / (1 + i * 0.18),
              next = 1 / (1 + (i + 1) * 0.18);
            const a = -x * size,
              b = -x * next - 1;
            const line = (dy: number) =>
              `M${a} ${-slope * a - dy * size} L${b} ${-slope * b - dy * next}`;
            return (
              <g key={i}>
                <path
                  d={
                    line(0) +
                    ` L${b} ${-slope * b - 31 * next} L${a} ${-slope * a - 31 * size}Z`
                  }
                  fill={`url(#${id}-metal)`}
                  stroke="#6c8191"
                  strokeWidth={size}
                />
                <path d={line(5)} stroke="#cc664d" strokeWidth={3 * size} />
                <path d={line(28)} stroke="#edf1ef" strokeWidth={4 * size} />
                <g
                  transform={`translate(${a + 2} ${-slope * a - 23 * size}) skewY(${(-Math.atan(slope) * 180) / Math.PI + 1.8}) scale(${size})`}
                >
                  <rect
                    width={(b - a - 4) / size}
                    height="14"
                    fill={`url(#${id}-windows)`}
                  />
                </g>
              </g>
            );
          })}
          <g transform={`translate(${-x - 20} ${x * slope - 30})`}>
            <rect
              width="22"
              height="31"
              rx="4"
              fill="#abbac7"
              stroke="#627385"
            />
            <rect x="2" y="4" width="18" height="15" rx="2" fill="#334960" />
            <path d="M1 24h20" stroke="#bf5844" strokeWidth="3" />
            <circle cx="5" cy="24" r="2" fill="#fff9c4" />
            <circle cx="17" cy="24" r="2" fill="#fff9c4" />
          </g>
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
export function Traffic({wind}: {wind:number}) {
  const clouds = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Preserve distance travelled as the latest wind reading arrives.
    for (const animation of clouds.current?.getAnimations({subtree:true}) ?? [])
      animation.updatePlaybackRate(173 / (210 - 145 * wind));
  }, [wind]);
  return (
    <>
      <Rail portrait={false} />
      <Rail portrait />
      <div ref={clouds}>
      <div className="drift far">
        <svg viewBox="0 0 260 40">
          <path
            fill="white"
            d="M0 33Q25 31 48 24L77 22Q83 14 108 17Q134 6 152 12L197 9L179 15L250 8L172 20L103 23L58 30L62 26Z"
          />
        </svg>
      </div>
      <div className="drift">
        <svg viewBox="0 0 400 80">
          <path
            fill="white"
            d="M1 66Q47 62 86 48Q101 41 116 43Q128 31 156 37Q181 17 211 25Q245 4 283 18Q306 9 332 17L388 14Q353 23 325 23Q298 34 253 34Q218 46 183 44Q167 56 132 52L62 65L91 58Z"
          />
        </svg>
      </div>
      </div>
    </>
  );
}
