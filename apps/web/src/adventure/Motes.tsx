import React, { useEffect, useRef } from "react";

/** Slow specks of light in the air. Still when the device asks for less motion. */
export function Motes({ color }: { color: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!, pen = canvas.getContext("2d");
    if (!pen || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const specks = Array.from({ length: 34 }, () => ({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 2.4, v: .006 + Math.random() * .016, f: Math.random() * 7 }));
    let raf = 0, before = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(.05, (now - before) / 1000); before = now;
      if (canvas.width !== canvas.clientWidth || canvas.height !== canvas.clientHeight) { canvas.width = canvas.clientWidth; canvas.height = canvas.clientHeight; }
      pen.clearRect(0, 0, canvas.width, canvas.height); pen.fillStyle = color;
      for (const m of specks) {
        m.y -= m.v * dt; m.f += dt; if (m.y < 0) m.y = 1;
        pen.globalAlpha = .25 + .45 * Math.sin(m.f) ** 2;
        pen.beginPath(); pen.arc((m.x + Math.sin(m.f * .4) * .012) * canvas.width, m.y * canvas.height, m.r, 0, 7); pen.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [color]);
  return <canvas ref={ref} className="torre-motes" aria-hidden="true" />;
}
