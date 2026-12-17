import { useEffect, useState } from "react";
import { KEY } from "../state.mjs";
const base = "minopack:tools:v1:";
type Option = string | number | boolean;

// UI options only. The file list, cell/page ranges and user text never enter this store.
const choices: Record<string, Option[]> = {
  format: ["jpeg", "webp", "png"],
  quality: Array.from({ length: 91 }, (_, i) => i + 10),
  targetKB: [0, 100, 300, 500, 1000, 2000],
  margin: [10, 5, 15, 20],
  direction: ["auto", "portrait", "landscape"],
  separate: [false, true],
  repeat: [false, true],
  pixels: [1024, 512, 2048],
  level: ["M", "L", "Q", "H"],
  spaces: [true, false],
  unique: [false, true],
  skipBlank: [false, true],
  theme: ["system", "light", "dark"],
};

function clean(data: Record<string, Option>) {
  return Object.fromEntries(
    Object.entries(choices)
      .filter(([k, values]) => values.includes(data[k]))
      .map(([k]) => [k, data[k]]),
  );
}
export function useDefaults(mode: string) {
  return useState(() => {
    try {
      return clean(JSON.parse(localStorage.getItem(base + mode) || "{}"));
    } catch {
      return {};
    }
  })[0];
}
export function useRemember(mode: string, options: Record<string, Option>) {
  const value = JSON.stringify(clean(options));
  useEffect(() => {
    try {
      localStorage.setItem(base + mode, value);
    } catch {}
  }, [mode, value]);
}
export function useToolTheme() {
  const [theme, set] = useState(() => {
    try {
      const chosen =
        localStorage.getItem(base + "appearance") ??
        JSON.parse(localStorage.getItem(KEY) || "{}").theme;
      return choices.theme.includes(chosen) ? String(chosen) : "system";
    } catch {
      return "system";
    }
  });
  const [night, change] = useState(
    () => matchMedia("(prefers-color-scheme: dark)").matches,
  );
  useEffect(() => {
    const query = matchMedia("(prefers-color-scheme: dark)");
    const listener = () => change(query.matches);
    query.addEventListener("change", listener);
    return () => query.removeEventListener("change", listener);
  }, []);
  return {
    theme,
    dark: theme === "dark" || (theme === "system" && night),
    chooseTheme(value: string) {
      set(value);
      try {
        localStorage.setItem(base + "appearance", value);
      } catch {}
    },
  };
}
