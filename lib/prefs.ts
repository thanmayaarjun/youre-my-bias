"use client";
import { useSyncExternalStore } from "react";

// sound + calm motion, remembered on this device only
type Prefs = { sound: boolean; calm: boolean };
const KEY = "ymb-prefs";
const SERVER: Prefs = { sound: true, calm: false };
let state: Prefs | null = null;
const subs = new Set<() => void>();

function read(): Prefs {
  if (state) return state;
  let saved: Partial<Prefs> = {};
  try { saved = JSON.parse(localStorage.getItem(KEY) || "{}"); } catch {}
  state = { sound: saved.sound ?? true, calm: saved.calm ?? matchMedia("(prefers-reduced-motion: reduce)").matches };
  return state;
}
export const getPrefs = () => (typeof window === "undefined" ? SERVER : read());
export function setPrefs(p: Partial<Prefs>) {
  state = { ...read(), ...p };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch {}
  subs.forEach((f) => f());
}
export const usePrefs = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read, () => SERVER);

export const inApp = () => /Instagram|FBAN|FBAV|FB_IAB|TikTok|musical_ly|BytedanceWebview|Bytedance|Snapchat|Line\//i.test(navigator.userAgent);
