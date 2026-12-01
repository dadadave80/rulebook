"use client";

import { useLayoutEffect, useRef, useState } from "react";

const initial = { width: 320, height: 200, inlet: 100, confirmed: 34, refused: 140, startX: -370, startY: 94, endX: -36, endY: 106, phone: false };

export function Engraving() {
  const drawing = useRef<SVGSVGElement>(null);
  const [layout, setLayout] = useState(initial);
  useLayoutEffect(() => {
    const svg = drawing.current!;
    const hero = svg.closest(".hero-grid")!;
    const phrase = hero.querySelector(".claim-end")!;
    const titles = hero.querySelectorAll(".outcome h3");
    const range = document.createRange();
    range.selectNodeContents(phrase);
    const textMetrics = document.createElement("canvas").getContext("2d");
    function measure() {
      const rect = svg.getBoundingClientRect();
      const claim = range.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const [confirmed, refused] = Array.from(titles, title => {
        const box = title.getBoundingClientRect();
        return box.top - rect.top + box.height * .55;
      });
      const phone = window.matchMedia("(max-width: 700px)").matches;
      const type = getComputedStyle(phrase);
      if (textMetrics) textMetrics.font = `${type.fontWeight} ${type.fontSize} ${type.fontFamily}`;
      const metrics = textMetrics?.measureText(phrase.textContent ?? "");
      const baseline = claim.bottom - (metrics?.fontBoundingBoxDescent ?? 0) - rect.top;
      const startY = baseline + 10;
      const endY = startY + (metrics?.actualBoundingBoxDescent ?? 0);
      setLayout({
        width: rect.width, height: rect.height, confirmed, refused, phone, startY, endX: claim.right - rect.left, endY,
        startX: claim.left + claim.width * .64 - rect.left,
        inlet: phone ? 0 : Math.min(refused - 16, Math.max(confirmed + 16, endY)),
      });
    }
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    observer.observe(svg);
    observer.observe(hero.querySelector("h1")!);
    observer.observe(hero.querySelector(".exhibit-head")!);
    let active = true;
    document.fonts.ready.then(() => { if (active) measure(); });
    return () => { active = false; observer.disconnect(); };
  }, []);
  const {width, height, inlet, confirmed, refused, phone, startX, startY, endX, endY} = layout;
  const tip = width - (phone ? 6.5 : 9);
  const ring = phone ? 5 : 7;
  return <svg ref={drawing} className="engraving" aria-hidden="true" focusable="false" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
    <defs>
      <linearGradient id="freeze-line"><stop stopColor="var(--inlet)"/><stop offset=".74" stopColor="var(--ice)"/></linearGradient>
      <linearGradient id="burn-line"><stop stopColor="var(--inlet)"/><stop offset=".78" stopColor="var(--buff)"/></linearGradient>
    </defs>
    {phone ? <g fill="none" strokeWidth="2">
      <path stroke="var(--inlet)" d="M5 0 V16"/>
      <path stroke="url(#freeze-line)" d={`M5 16 C5 ${confirmed}, ${tip*.5} ${confirmed}, ${tip-ring} ${confirmed}`}/>
      <path stroke="url(#burn-line)" d={`M5 16 V${refused-24} Q5 ${refused}, ${tip} ${refused}`}/>
    </g> : [-3,-2,-1,0,1,2,3].map(n => <g key={n} fill="none">
      <path className="inlet-line" d={`M ${startX} ${startY} C ${startX+(endX-startX)*.30} ${startY}, ${startX+(endX-startX)*.6} ${endY+n*.75}, ${endX} ${endY+n*.75} S ${endX*.4} ${inlet+n*.65}, 0 ${inlet+n*.65}`}/>
      <path stroke="url(#freeze-line)" d={`M 0 ${inlet+n*.65} C ${width*.31} ${inlet}, ${width*.48} ${confirmed-22+n*8}, ${width*.71} ${confirmed-12+n*3.2} S ${width*.9} ${confirmed}, ${tip-ring} ${confirmed}`}/>
      <path stroke="url(#burn-line)" d={`M 0 ${inlet+n*.65} C ${width*.36} ${inlet+n*.5}, ${width*.46} ${refused-38+n*5}, ${width*.66} ${refused-25+n*3.5} S ${width*.86} ${refused}, ${tip} ${refused}`}/>
    </g>)}
    <circle className="ring" cx={tip} cy={confirmed} r={ring}/><path className="stop" d={`M${tip} ${refused-ring-2}v${2*ring+4}`}/>
  </svg>;
}
