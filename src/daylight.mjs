// NOAA fractional-year approximation for Seoul, standard refraction at the horizon.
export function solarTimes(now) {
  const date = new Date(now + 9 * 3600000);
  const day =
    (date.getTime() - Date.UTC(date.getUTCFullYear(), 0, 1)) / 86400000;
  const rad = Math.PI / 180,
    g = (2 * Math.PI * Math.floor(day)) / 365;
  const { cos, sin, acos, tan } = Math;
  const equation =
    229.18 *
    (0.000075 +
      0.001868 * cos(g) -
      0.032077 * sin(g) -
      0.014615 * cos(2 * g) -
      0.040849 * sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g);
  const lat = 37.5665 * rad;
  const half =
    (4 *
      acos(cos(90.833 * rad) / (cos(lat) * cos(decl)) - tan(lat) * tan(decl))) /
    rad;
  const noon = 720 + 4 * (135 - 126.978) - equation;
  return { rise: noon - half, set: noon + half };
}
export function sunlight(minute, rise, set) {
  const distance = Math.min(minute - rise, set - minute);
  const smooth = (x) => {
    const t = Math.max(0, Math.min(x, 1));
    return t * t * (3 - 2 * t);
  };
  // Separate the cool pre-sunrise band from the longer evening afterglow.
  const dawn = smooth((minute - rise + 65) / 42) * (1 - smooth((minute - rise + 23) / 60));
  const morning = smooth((minute - rise + 30) / 55) * (1 - smooth((minute - rise - 25) / 135));
  const sunset = smooth((minute - set + 120) / 120) * (1 - smooth((minute - set) / 65));
  return {
    dawn, morning, sunset,
    night: 1 - smooth((distance + 55) / 115),
    gold: smooth((distance + 55) / 55) * (1 - smooth(distance / 135)),
  };
}
