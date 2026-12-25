import { useEffect, useRef, useState } from 'preact/hooks';
import type { LodgeUnit } from './data.ts';

interface TopoMapProps {
  units: LodgeUnit[];
  selectedId: LodgeUnit['id'];
  onSelect: (id: LodgeUnit['id']) => void;
}

const TREES: Array<[number, number, number]> = [
  [82, 232, 0.9], [104, 246, 0.75], [96, 268, 1], [122, 262, 0.8],
  [144, 294, 0.95], [164, 304, 0.75], [134, 336, 0.85], [116, 396, 1],
  [218, 224, 0.7], [242, 242, 0.9], [228, 326, 0.8], [262, 356, 0.95],
  [332, 366, 0.85], [386, 404, 0.75], [534, 324, 0.8], [674, 306, 0.9],
  [696, 326, 0.75], [648, 128, 0.85], [678, 146, 0.7], [712, 166, 0.9],
  [352, 118, 0.7], [374, 130, 0.85],
];

const CONTOURS: Array<{ d: string; opacity: number; width: number; delayClass: string; dashed?: boolean }> = [
  { d: 'M-20,462 C90,412 190,390 310,362 C430,334 560,336 820,290', opacity: 0.12, width: 1, delayClass: 'topo-d1' },
  { d: 'M-20,414 C110,358 205,334 326,304 C456,272 588,278 820,236', opacity: 0.16, width: 1, delayClass: 'topo-d1' },
  { d: 'M-20,366 C120,302 228,280 346,250 C474,218 612,226 820,182', opacity: 0.22, width: 1.25, delayClass: 'topo-d2' },
  { d: 'M-20,316 C130,250 248,230 372,198 C500,164 634,172 820,130', opacity: 0.16, width: 1, delayClass: 'topo-d2' },
  { d: 'M-20,264 C142,200 268,180 398,148 C522,118 654,126 820,82', opacity: 0.22, width: 1.25, delayClass: 'topo-d3' },
  { d: 'M84,180 C198,138 316,120 446,92 C568,66 686,72 820,36', opacity: 0.13, width: 1, delayClass: 'topo-d3' },
  { d: 'M268,102 C362,70 476,60 592,38 C668,24 740,16 820,6', opacity: 0.1, width: 1, delayClass: 'topo-d4' },
];

const TRAIL_PATH =
  'M 88,426 Q 134,398 182,360 Q 238,318 292,276 Q 368,214 468,160 Q 536,188 606,226';

export function TopoRidgeMap({ units, selectedId, onSelect }: TopoMapProps) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [drawn, setDrawn] = useState(false);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const reduced =
      document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDrawn(true);
      return;
    }

    if (!('IntersectionObserver' in window)) {
      setDrawn(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setDrawn(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.18 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={wrapRef}
      data-topo-drawn={drawn ? 'true' : 'false'}
      className={`topo-map border border-[var(--line-strong)] bg-[#121A17] overflow-hidden rounded-[2px] ${
        drawn ? 'is-drawn' : ''
      }`}
    >
      <div className="px-4 py-3 border-b border-[var(--line)] flex flex-wrap items-center justify-between gap-3 text-[13px] text-[var(--ink-3)] tabular-nums">
        <span>Топосхема участка · 1 : 2 000</span>
        <span>42°53′ с. ш. · 44°38′ в. д. · 1 420 м</span>
      </div>

      <svg
        viewBox="0 0 800 490"
        className="w-full h-auto block select-none"
        role="img"
        aria-label="Интерактивная топографическая карта участка Хребет с четырьмя объектами"
      >
        <defs>
          <pattern id="topoDarkGrid" width="80" height="80" patternUnits="userSpaceOnUse">
            <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#F1F3EF" strokeOpacity="0.035" strokeWidth="1" />
          </pattern>
          <mask id="topoTrailMask">
            <path
              d={TRAIL_PATH}
              pathLength={1}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="6"
              strokeLinecap="round"
              className="topo-trail-mask"
            />
          </mask>
        </defs>

        <rect width="800" height="490" fill="#121A17" />
        <rect width="800" height="490" fill="url(#topoDarkGrid)" />

        <path
          d="M0,450 C140,390 220,250 380,190 C500,145 640,95 800,70 L800,0 L0,0 Z"
          fill="#C98A5B"
          fillOpacity="0.025"
        />

        {/* Scroll-drawn elevation isolines */}
        <g fill="none" stroke="#F1F3EF">
          {CONTOURS.map((c, idx) => (
            <path
              key={idx}
              d={c.d}
              pathLength={1}
              strokeOpacity={c.opacity}
              strokeWidth={c.width}
              strokeLinecap="round"
              className={`topo-contour ${c.delayClass}`}
            />
          ))}
          <path
            d="M416,140 C456,108 526,100 568,126 C596,144 594,182 544,196 C490,210 430,200 408,176 C396,162 400,152 416,140 Z"
            pathLength={1}
            strokeOpacity="0.24"
            strokeWidth="1"
            strokeLinecap="round"
            className="topo-contour topo-d4"
          />
        </g>

        {/* Elevation labels */}
        <g
          fontFamily="Golos Text, sans-serif"
          fontSize="11"
          fill="#8F9C95"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          <text x="26" y="440">1 360 м</text>
          <text x="26" y="342">1 380 м</text>
          <text x="26" y="246">1 400 м</text>
          <text x="488" y="122" fill="#E4B792">▲ 1 440 м</text>
          <text x="720" y="170">1 420 м</text>
          <text x="720" y="268">1 390 м</text>
        </g>

        {/* Spruce clusters */}
        <g fill="#F1F3EF" fillOpacity="0.12">
          {TREES.map(([x, y, s], i) => (
            <polygon
              key={i}
              points={`${x},${y - 12 * s} ${x - 6 * s},${y + 3 * s} ${x + 6 * s},${y + 3 * s}`}
            />
          ))}
        </g>

        {/* Scroll-drawn dashed gravel trail */}
        <path
          d={TRAIL_PATH}
          fill="none"
          stroke="#C98A5B"
          strokeWidth="1.75"
          strokeDasharray="5 5"
          strokeOpacity="0.78"
          mask="url(#topoTrailMask)"
        />

        {/* Parking */}
        <g transform="translate(76, 416)">
          <rect width="22" height="22" fill="#F1F3EF" rx="1" />
          <text
            x="11"
            y="15"
            textAnchor="middle"
            fontFamily="Golos Text, sans-serif"
            fontSize="11"
            fontWeight="500"
            fill="#0E1412"
          >
            P
          </text>
          <text x="28" y="15" fontFamily="Golos Text, sans-serif" fontSize="11.5" fill="#A8B3AD">
            Стоянка
          </text>
        </g>

        {/* Compass rose */}
        <g transform="translate(736, 62)" aria-hidden="true">
          <circle r="24" fill="#151E1B" stroke="rgba(241,243,239,0.22)" />
          <polygon points="0,-16 -4,0 0,-3 4,0" fill="#C98A5B" />
          <polygon points="0,16 -4,0 0,3 4,0" fill="#F1F3EF" fillOpacity="0.28" />
          <text y="-28" textAnchor="middle" fontFamily="Golos Text, sans-serif" fontSize="10.5" fill="#F1F3EF">
            С
          </text>
        </g>

        {/* Interactive Pins with >=44x44px hit areas even at 390px mobile viewport */}
        {units.map((unit) => {
          const active = unit.id === selectedId;
          const labelOffsetX = unit.labelAlign === 'right' ? 22 : -22;
          const anchor = unit.labelAlign === 'right' ? 'start' : 'end';
          const plateW = 114;
          const plateX = unit.labelAlign === 'right' ? 18 : -18 - plateW;

          return (
            <g
              key={unit.id}
              transform={`translate(${unit.pinX}, ${unit.pinY - 6})`}
              role="button"
              tabIndex={0}
              aria-pressed={active}
              aria-label={`${unit.name}, ${unit.elevationM} м, ${unit.rateLabel}`}
              className="topo-pin"
              onClick={() => onSelect(unit.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelect(unit.id);
                }
              }}
            >
              {/* Generous transparent hit area (>=44x44px scaled on 390px width) */}
              <rect
                x={unit.labelAlign === 'right' ? -14 : -14 - plateW}
                y="-54"
                width={plateW + 28}
                height="108"
                fill="transparent"
              />

              <circle
                className="pin-focus"
                r="22"
                fill="none"
                stroke="#C98A5B"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                opacity={active ? 0.85 : 0}
              />

              <circle
                className="pin-ring"
                r={active ? 15 : 13}
                fill={active ? '#C98A5B' : '#F1F3EF'}
                fillOpacity={active ? 0.22 : 0.12}
              />

              <circle
                r={active ? 10.5 : 9}
                fill={active ? '#C98A5B' : '#1B2622'}
                stroke="#F1F3EF"
                strokeWidth="1.6"
              />
              <text
                y="3.5"
                textAnchor="middle"
                fontFamily="Golos Text, sans-serif"
                fontSize="9.5"
                fontWeight="500"
                fill={active ? '#0E1412' : '#F1F3EF'}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {unit.code}
              </text>

              <rect
                x={plateX}
                y="-19"
                width={plateW}
                height="38"
                rx="1"
                fill={active ? '#C98A5B' : '#151E1B'}
                stroke={active ? '#C98A5B' : 'rgba(241,243,239,0.2)'}
              />
              <text
                x={labelOffsetX + (unit.labelAlign === 'right' ? 4 : -4)}
                y="-2.5"
                textAnchor={anchor}
                fontFamily="Golos Text, sans-serif"
                fontSize="11.5"
                fontWeight="500"
                fill={active ? '#0E1412' : '#F1F3EF'}
              >
                {unit.shortLabel}
              </text>
              <text
                x={labelOffsetX + (unit.labelAlign === 'right' ? 4 : -4)}
                y="12.5"
                textAnchor={anchor}
                fontFamily="Golos Text, sans-serif"
                fontSize="10.5"
                fill={active ? '#1E1610' : '#A8B3AD'}
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {unit.elevationM} м
              </text>
            </g>
          );
        })}

        {/* Scale bar */}
        <g
          transform="translate(616, 456)"
          fontFamily="Golos Text, sans-serif"
          fontSize="10.5"
          fill="#8F9C95"
          style={{ fontVariantNumeric: 'tabular-nums' }}
        >
          <line x1="0" y1="0" x2="120" y2="0" stroke="#F1F3EF" strokeOpacity="0.6" strokeWidth="1.2" />
          <line x1="0" y1="-4" x2="0" y2="4" stroke="#F1F3EF" strokeOpacity="0.6" strokeWidth="1.2" />
          <line x1="60" y1="-3" x2="60" y2="3" stroke="#F1F3EF" strokeOpacity="0.4" strokeWidth="1" />
          <line x1="120" y1="-4" x2="120" y2="4" stroke="#F1F3EF" strokeOpacity="0.6" strokeWidth="1.2" />
          <text x="0" y="16">0</text>
          <text x="50" y="16">50 м</text>
          <text x="105" y="16">100 м</text>
        </g>
      </svg>
    </div>
  );
}
