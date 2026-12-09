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
    const place = () => {
      const node = root.current;
      if (!node) return;
      const w = node.clientWidth, h = node.clientHeight;
      const hero = document.querySelector(".hero")?.getBoundingClientRect();
      const stage = document.querySelector(".hero-visual")?.getBoundingClientRect();
      const inHero = hero && hero.bottom > h * 0.36 && hero.top < h * 0.4;
      const mobile = w <= 700;
      const sunX = mobile ? 62 : Math.max(64, (inHero ? hero.left : w * 0.12) + 44);
      const sunY = Math.min(h * 0.29, mobile ? 118 : 146);
      const x = mobile ? w * 0.41 : inHero && stage ? Math.min(w * 0.49, stage.left - 104) : w * 0.48;
      const y = mobile ? h * 0.72 : inHero ? Math.max(h * 0.43, Math.min(hero.bottom - 30, h * 0.73)) : h * 0.6;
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
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, []);

  useEffect(() => {
    if (!started) return;
    const impact = window.setTimeout(onWarm, reboundMs);
    const end = window.setTimeout(onComplete, 3440);
    return () => { clearTimeout(impact); clearTimeout(end); };
  }, [started, onWarm, onComplete]);

  return (
    <div ref={root} className="solar-cinematic" data-started={started} aria-hidden="true">
      <div className="solar-warmth" />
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
