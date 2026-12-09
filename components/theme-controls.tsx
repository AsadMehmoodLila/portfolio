"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Moon, Sun } from "@phosphor-icons/react";
import { SunCinematic } from "@/components/portfolio/sun-cinematic";

const ThemeContext = createContext({
  night: true,
  toggle: (_animate = true) => {},
});

export function ThemeProvider({ children }: { children: ReactNode }) {
  const path = usePathname();
  const previousPath = useRef(path);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const [night, setNight] = useState(true);
  const [strike, setStrike] = useState(0);
  const [dayPhase, setDayPhase] = useState<"cool" | "warm">("warm");
  const [sequence, setSequence] = useState(0);
  useEffect(() => {
    // Retire the old decorative-sequence state; enquiry drafts are untouched.
    try {
      for (const key of [
        "scriptlilla-hero-session-v1",
        "scriptlilla-hero-session-v2",
        "scriptlilla-effects-choice",
      ])
        sessionStorage.removeItem(key);
    } catch {}
  }, []);
  useEffect(() => {
    setSlot(document.getElementById("day-scene-slot"));
    if (previousPath.current !== path) {
      setSequence(0);
      setStrike(0);
      setDayPhase("warm");
      previousPath.current = path;
    }
  }, [path]);
  const warmPage = useCallback(() => setDayPhase("warm"), []);
  const finishStrike = useCallback(() => setStrike(0), []);
  useEffect(() => {
    if (night || !sequence || !slot) return;
    // Fetch the artwork during the white interval, before its first visible frame.
    for (const src of [
      "/media/fighters/martial-hero-attack1.webp",
      "/media/vfx/screen-tear.webp",
    ]) {
      const asset = new Image();
      asset.src = src;
    }
    const arrival = setTimeout(() => setStrike(sequence), 3000);
    return () => {
      clearTimeout(arrival);
    };
  }, [sequence, night, slot]);
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = night ? "night" : "day";
    document.documentElement.dataset.dayPhase = night ? "warm" : dayPhase;
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute(
        "content",
        night ? "#0c1018" : dayPhase === "cool" ? "#eef2f8" : "#eee2c9",
      );
  }, [night, dayPhase]);
  // Kept in memory: this preference adds no cookies or browser storage.
  return (
    <ThemeContext.Provider
      value={{
        night,
        toggle: (animate = true) => {
          if (night) {
            const quiet =
              !animate ||
              !slot ||
              matchMedia("(prefers-reduced-motion: reduce)").matches;
            setDayPhase(quiet ? "warm" : "cool");
            setStrike(0);
            setSequence((value) => quiet ? 0 : value + 1);
          } else {
            setSequence(0);
            setStrike(0);
            setDayPhase("warm");
          }
          setNight((value) => !value);
        },
      }}
    >
      {children}
      {strike > 0 && !night && slot && createPortal(
        <SunCinematic
          key={strike}
          onWarm={warmPage}
          onComplete={finishStrike}
        />, slot
      )}
    </ThemeContext.Provider>
  );
}

export const useTheme = () => useContext(ThemeContext);

export function ThemeToggle() {
  const { night, toggle } = useTheme();
  return (
    <button
      className="theme-toggle"
      type="button"
      onClick={(event) => toggle(event.detail !== 0)}
      aria-pressed={night}
      aria-label={night ? "Switch to day mode" : "Switch to night mode"}
    >
      {night ? <Sun aria-hidden /> : <Moon aria-hidden />}
      <span>{night ? "Day" : "Night"}</span>
    </button>
  );
}
