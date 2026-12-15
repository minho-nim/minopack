// Open-Meteo WMO codes. Precipitation is in mm per current reporting interval.
export function atmosphere(current) {
  const code = current?.weather_code;
  let kind = "";
  if (code === 0) kind = "맑음";
  else if (code === 1) kind = "구름 조금";
  else if (code === 2) kind = "구름 많음";
  else if (code === 3) kind = "흐림";
  else if ([45, 48].includes(code)) kind = "안개";
  else if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code))
    kind = "비";
  else if ([71, 73, 75, 77, 85, 86].includes(code)) kind = "눈";
  else if ([95, 96, 99].includes(code)) kind = "뇌우";
  const clamp = (n) => Math.max(0, Math.min(1, n));
  const wet = ["눈", "비", "뇌우"].includes(kind);
  const minimum =
    wet || kind === "안개" ? 0.75 : ([0, 0.1, 0.42, 0.8][code] ?? 0);
  const cover = Number.isFinite(current?.cloud_cover)
    ? clamp(current.cloud_cover / 100)
    : minimum;
  const cloud = kind ? Math.max(minimum, cover) : 0;
  const wind = Number.isFinite(current?.wind_speed_10m)
    ? clamp(current.wind_speed_10m / 40)
    : 0.2;
  const rate = Number.isFinite(current?.precipitation)
    ? (current.precipitation * 3600) / (current.interval || 900)
    : 0;
  const intensity = [55, 57, 65, 67, 75, 82, 86, 95, 96, 99].includes(code)
    ? 0.85
    : [53, 63, 73, 81].includes(code)
      ? 0.5
      : 0.15;
  const strength = wet
    ? clamp(Math.max(intensity, Math.sqrt(Math.max(0, rate) / 10)))
    : 0;
  // Looking north. Wind bearings describe the direction air comes from.
  const bearing = current?.wind_direction_10m;
  const east = Number.isFinite(bearing) ? -Math.sin(bearing * Math.PI/180) : 1;
  const crosswind = Math.abs(east) < .001 ? 0 : east * wind * 3;
  return { kind, cloud, wind, strength, crosswind };
}

// Use the same distribution on narrow screens, with fewer animated layers.
export function sceneDensity(strength, compact) {
  return {
    ripples: compact ? 18 : 36,
    drops: strength > 0
      ? Math.round((compact ? 12 : 24) + (compact ? 36 : 76) * strength)
      : 0,
  };
}

// Playback multipliers, not measured traffic speeds. Positive crosswind
// travels right on screen, opposite the direction of the repeating tiles.
export function motionRates({wind,crosswind,strength,kind}) {
  const gust = Math.min(1,Math.abs(crosswind)/3);
  const drift = gust ? -Math.sign(crosswind)*Math.sqrt(gust) : 0;
  const visibility = kind==="안개" ? .18 : 0;
  const drag = kind==="눈" ? .34 : .24;
  return {
    clouds: drift*1.65,
    surface: drift*1.8,
    current: .92 + .26*strength,
    shimmer: .85 + .65*wind,
    ferry: kind==="뇌우" ? 0 : 1-visibility-.22*strength-.08*wind,
    road: 1-visibility-drag*strength,
    train: 1-.08*strength
  };
}

// Travel in viewport heights so streaks follow the same angle in both layouts.
// The portrait painting extends to 115vh. The extra travel clears both edges.
export function precipitationMotion({kind, crosswind}) {
  const drift = (kind === "눈" ? 11 : 7) * crosswind;
  return { drift, angle: -Math.atan(drift / 120) * 180 / Math.PI };
}

// A remembered shower affects the pavement only, never the current forecast.
export function dryingRoad(now,lastRain,wind,cloud){
  if(!lastRain || now<lastRain) return 0;
  const minutes=30+25*cloud-15*wind;
  return .65*Math.max(0,1-(now-lastRain)/(minutes*60000));
}
