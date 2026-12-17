import { cleanTone, neutral, type Tone } from "./tone";
export type Look = { name: string; tone: Tone; strength: number };
function look(
  name: string,
  brightness: number,
  contrast: number,
  saturation: number,
  warmth: number,
): Look {
  return {
    name,
    tone: { brightness, contrast, saturation, warmth },
    strength: 100,
  };
}
export const looks = [
  { name: "원본", tone: neutral, strength: 100 },
  look("맑음", 6, 12, 20, -5),
  look("노을", 5, 7, 12, 58),
  look("새벽", -7, 12, -20, -46),
  look("필름", 2, -18, -28, 22),
  look("흑백", 0, 16, -100, 0),
];
export function mixTone(tone: Tone, strength: number) {
  const result = { ...neutral };
  for (const k of Object.keys(result) as (keyof Tone)[])
    result[k] = Math.round((tone[k] * strength) / 100);
  return result;
}
const key = "minopack:tools:filters:1";
export function readLooks(): Look[] {
  try {
    const values = JSON.parse(localStorage.getItem(key) || "[]");
    return values
      .filter(
        (v: Look) =>
          v &&
          typeof v.name === "string" &&
          v.name.trim() &&
          v.name.length <= 24 &&
          Number.isInteger(v.strength) &&
          v.strength >= 0 &&
          v.strength <= 100 &&
          v.tone,
      )
      .slice(0, 12)
      .map((v: Look) => ({
        name: v.name,
        strength: v.strength,
        tone: cleanTone(v.tone),
      }));
  } catch {
    return [];
  }
}
export function writeLooks(items: Look[]) {
  localStorage.setItem(key, JSON.stringify(items));
}
