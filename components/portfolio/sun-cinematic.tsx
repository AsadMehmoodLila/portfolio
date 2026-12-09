"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

const impactMs = 1040;
const reboundMs = impactMs + 340;
const sparks = [-155, -118, -71, -40, -15, 24, 58, 116, 158];
const fan = [-34, -18, -8, 11, 26, 45];

export function SunCinematic({ onWarm, onComplete }: {
  onWarm: () => void;
  onComplete: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    let active = true;
    const finish = () => {
      if (!active) return;
      active = false;
      onWarm();
      onComplete();
    };
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const visibility = () => { if (document.hidden) finish(); };
    const preference = () => { if (motion.matches) finish(); };
    motion.addEventListener("change", preference);
    document.addEventListener("visibilitychange", visibility);
    const watchdog = window.setTimeout(finish, 6500);
    const images = Array.from(root.current?.querySelectorAll("img") ?? []);
    Promise.all(images.map(image => image.decode())).then(() => {
      if (motion.matches || document.hidden) finish();
      else if (active) setStarted(true);
    }, finish);
    return () => {
      active = false;
      clearTimeout(watchdog);
      motion.removeEventListener("change", preference);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [onWarm, onComplete]);

  useLayoutEffect(() => {
    const node = root.current;
    const header = node?.closest("header");
    const row = header?.querySelector(".header-inner");
    const brand = row?.querySelector(".wordmark");
    const nav = row?.querySelector(".desktop-nav");
    const actions = row?.querySelector(".header-actions");
    if (!node || !header || !row || !brand || !nav || !actions) return;

    const place = () => {
      // Fit the scene into the space between the logo and navigation controls.
      const rowBox = row.getBoundingClientRect();
      const rightGroup = nav.clientWidth ? nav : actions;
      const left = brand.getBoundingClientRect().right + 5;
      const right = rightGroup.getBoundingClientRect().left - 5;
      const width = Math.max(0, right - left);
      const span = Math.min(520, width);
      const start = (width - span) / 2;
      const sunX = start + span * .23;
      const sunY = rowBox.height * .5;
      const x = start + span * .77;
      const y = rowBox.height * .53;
      const html = document.documentElement;
      const cx = left + x, cy = rowBox.top + y;
      html.style.setProperty("--well-x", cx + "px");
      html.style.setProperty("--well-y", cy + "px");
      const radius = Math.hypot(
        Math.max(cx, innerWidth - cx),
        Math.max(cy, innerHeight - cy),
      );
      html.style.setProperty("--well-radius", Math.ceil(radius) + "px");
      node.dataset.compact = String(width < 250);
      node.dataset.narrow = String(width < 116);
      node.style.left = left - header.getBoundingClientRect().left + "px";
      node.style.width = width + "px";
      node.style.height = rowBox.height + "px";
      const dx = x - sunX, dy = y - sunY;
      for (const [key, value] of Object.entries({
        "--sun-x": sunX + "px", "--sun-y": sunY + "px",
        "--impact-x": x + "px", "--impact-y": y + "px",
        "--bearing": Math.atan2(dy, dx) + "rad",
        "--distance": Math.hypot(dx, dy) + "px",
        "--impact-time": impactMs + "ms",
      })) node.style.setProperty(key, value);
    };
    place();
    const observer = new ResizeObserver(place);
    for (const anchor of [row, brand, nav, actions]) observer.observe(anchor);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place);
      for (const key of ["--well-x", "--well-y", "--well-radius"])
        document.documentElement.style.removeProperty(key);
    };
  }, []);

  useEffect(() => {
    if (!started) return;
    const impact = window.setTimeout(() => {
      document.documentElement.dataset.solarDrain = "active";
      onWarm();
    }, reboundMs);
    const end = window.setTimeout(onComplete, 3440);
    return () => {
      clearTimeout(impact);
      clearTimeout(end);
      delete document.documentElement.dataset.solarDrain;
    };
  }, [started, onWarm, onComplete]);

  return (
    <div ref={root} className="solar-cinematic" data-started={started} aria-hidden="true">
      <div className="solar-emitter">
        <div className="solar-charge" />
        <div className="sun-actor">
          <div className="sun-rays" />
          <div className="sun-face"><i className="sun-eyes" /><i className="sun-mouth" /></div>
          <div className="sun-shades"><i /><i /></div>
        </div>
        <div className="sun-dialogue">I meant to do that.</div>
      </div>
      {fan.map((angle, i) => (
        <div key={angle} className="solar-ray" style={{ "--spread": angle + "deg", "--lag": (i % 3) * 32 + "ms" } as CSSProperties}><i /></div>
      ))}
      <div className="solar-beam"><i /><b className="solar-return" /></div>
      <div className="solar-target">
        <img className="solar-portal" src="/media/vfx/screen-tear.webp" alt="" width={640} height={640} />
        <div className="solar-disc">
          <svg viewBox="0 0 100 100" fill="none">
            <circle cx="50" cy="50" r="18" fill="#100e16" />
            <g strokeLinecap="round">
              <path d="M5 50C8 16 61 4 79 27C94 49 66 68 50 57" stroke="#fef9e8" strokeWidth="3"/>
              <path d="M95 50C92 84 39 96 21 73C6 51 34 32 50 43" stroke="#afc4da" strokeWidth="3"/>
              <path d="M10 64C9 90 70 102 87 69" stroke="#ffcc79" strokeWidth="2"/>
            </g>
          </svg>
        </div>
        <div className="solar-shock" />
        {sparks.map((angle, i) => (
          <div key={angle} className="solar-spark" style={{ "--angle": angle + "deg", "--reach": 55 + (i % 4) * 17 + "px" } as CSSProperties}><i /></div>
        ))}
        <div className="solar-duelist">
          <div className="duelist-window"><img src="/media/fighters/martial-hero-attack1.webp" width={672} height={112} alt="" /></div>
        </div>
        <div className="solar-projectile">
          <div className="solar-quote"><strong>Bonk!</strong></div>
        </div>
      </div>
    </div>
  );
}
