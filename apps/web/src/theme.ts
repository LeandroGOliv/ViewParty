import { forget, remember } from "./storage.ts";

// The dark theme is the default, so it needs no name. index.html applies the saved one
// before the page is drawn, with the same key and attribute.
const root = document.documentElement;

export function isLight(): boolean {
  return root.dataset.theme === "light";
}

export function setLight(light: boolean): void {
  if (light) {
    root.dataset.theme = "light";
    remember("theme", "light");
  } else {
    delete root.dataset.theme;
    forget("theme");
  }
}
