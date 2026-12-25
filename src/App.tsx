import { useEffect, useRef, useState } from 'preact/hooks';
import { BookingDrawer } from './BookingDrawer.tsx';
import { CookieConsent } from './components/CookieConsent.tsx';
import { ResponsivePicture } from './components/ResponsivePicture.tsx';
import {
  DIRECT_PERKS_LINE,
  LODGE_UNITS,
  formatRub,
  getDefaultCheckIn,
  type LodgeUnit,
} from './data.ts';
import { TopoRidgeMap } from './TopoRidgeMap.tsx';

export function App() {
  const [selectedId, setSelectedId] = useState<LodgeUnit['id']>('dom-01');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [checkIn, setCheckIn] = useState<string>(getDefaultCheckIn);
  const [nights, setNights] = useState(3);
  const [guests, setGuests] = useState(2);
  const [addons, setAddons] = useState<string[]>(['tub']);
  const [chromeVisible, setChromeVisible] = useState(false);
  const [lookbookDeveloped, setLookbookDeveloped] = useState(false);

  const runwayRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const midRef = useRef<HTMLDivElement>(null);
  const nearRef = useRef<HTMLDivElement>(null);
  const lookbookRef = useRef<HTMLElement>(null);

  const selectedUnit = LODGE_UNITS.find((u) => u.id === selectedId) ?? LODGE_UNITS[0];

  const toggleAddon = (id: string) => {
    setAddons((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const openBookingFor = (id: LodgeUnit['id']) => {
    setSelectedId(id);
    setDrawerOpen(true);
  };

  // Reversible 2.5D parallax engine + deterministic QA hooks (?p=, ?screenshot=1, ?reducedMotion=1)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const forcedP = params.has('p')
      ? Math.max(0, Math.min(1, Number.parseFloat(params.get('p') || '0') || 0))
      : null;
    const isScreenshot = params.get('screenshot') === '1';
    const urlReduced = params.get('reducedMotion') === '1';
    const mediaReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reduced = urlReduced || mediaReduced;

    if (reduced) {
      document.documentElement.setAttribute('data-reduced-motion', 'true');
      setLookbookDeveloped(true);
    }

    const finePointer = !reduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    let pointerX = 0;
    let rafId = 0;

    const applyTransforms = (p: number) => {
      setChromeVisible(p > 0.08);
      if (reduced) {
        if (sceneRef.current) sceneRef.current.style.transform = 'none';
        if (titleRef.current) titleRef.current.style.transform = 'none';
        if (midRef.current) midRef.current.style.transform = 'none';
        if (nearRef.current) nearRef.current.style.transform = 'none';
        return;
      }

      const px = pointerX;
      if (sceneRef.current) {
        sceneRef.current.style.transform = `translate3d(${(px * 4).toFixed(2)}px, ${(p * 4.5).toFixed(2)}%, 0) scale(1.08)`;
      }
      if (titleRef.current) {
        // Giant wordmark drifts gently behind distant ridge / roof peak
        titleRef.current.style.transform = `translate3d(${(px * -3).toFixed(2)}px, ${(p * 26).toFixed(2)}%, 0)`;
      }
      // Lock z-mid and z-near together so the right A-frame deck never shears diagonally
      if (midRef.current) {
        midRef.current.style.transform = `translate3d(${(px * -9).toFixed(2)}px, ${(-p * 6).toFixed(2)}%, 0) scale(1.08)`;
      }
      if (nearRef.current) {
        nearRef.current.style.transform = `translate3d(${(px * -9).toFixed(2)}px, ${(-p * 6).toFixed(2)}%, 0) scale(1.08)`;
      }
    };

    const readProgress = (): number => {
      if (forcedP !== null) return forcedP;
      const runway = runwayRef.current;
      if (!runway) return 0;
      const rect = runway.getBoundingClientRect();
      const travel = Math.max(1, rect.height - window.innerHeight);
      if (rect.height <= window.innerHeight + 2) {
        return Math.max(0, Math.min(1, window.scrollY / Math.max(1, window.innerHeight)));
      }
      return Math.max(0, Math.min(1, -rect.top / travel));
    };

    const schedule = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        applyTransforms(readProgress());
      });
    };

    applyTransforms(readProgress());

    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule, { passive: true });

    const onPointerMove = (e: PointerEvent) => {
      if (!finePointer) return;
      pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
      schedule();
    };
    if (finePointer) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    if (isScreenshot) {
      const waitImages = async () => {
        const imgs = Array.from(document.querySelectorAll('.parallax-stage img')) as HTMLImageElement[];
        await Promise.all(
          imgs.map((img) =>
            img.complete && img.naturalWidth > 0
              ? Promise.resolve()
              : new Promise<void>((resolve) => {
                  img.addEventListener('load', () => resolve(), { once: true });
                  img.addEventListener('error', () => resolve(), { once: true });
                }),
          ),
        );
        if (document.fonts?.ready) {
          await document.fonts.ready;
        }
        applyTransforms(readProgress());
        await new Promise((r) => window.requestAnimationFrame(() => window.requestAnimationFrame(r)));
        document.body.id = 'screenshot-ready';
      };
      waitImages();
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (finePointer) {
        window.removeEventListener('pointermove', onPointerMove);
      }
    };
  }, []);

  // Darkroom picture-develops reveal on viewport entry
  useEffect(() => {
    const el = lookbookRef.current;
    if (!el || lookbookDeveloped) return;

    const reduced =
      document.documentElement.getAttribute('data-reduced-motion') === 'true' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      setLookbookDeveloped(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setLookbookDeveloped(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.16 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [lookbookDeveloped]);

  return (
    <div className="min-h-[100svh] flex flex-col bg-[var(--bg-slate)] text-[var(--ink-1)] pb-[72px] md:pb-0">
      {/* Stealth top header: hidden and inert at p = 0 */}
      <header
        className="chrome-header"
        data-visible={chromeVisible ? 'true' : 'false'}
        {...(!chromeVisible ? ({ inert: '' } as Record<string, string>) : {})}
      >
        <div className="max-w-[1320px] mx-auto px-5 md:px-8 h-16 flex items-center justify-between gap-4">
          <a
            href="#top"
            className="inline-flex items-center min-h-[44px] font-display text-[26px] leading-none text-[var(--ink-1)] no-underline whitespace-nowrap"
          >
            Хребет
          </a>

          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="press-btn min-h-[44px] px-5 bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)] text-[15px] font-medium border-0 rounded-[2px] cursor-pointer whitespace-nowrap hover:bg-[var(--accent-cedar-hover)]"
          >
            Забронировать
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Moment 1: Cinema 3-Plane Z-Sandwiched Mountain Cover */}
        <section ref={runwayRef} className="parallax-runway" aria-label="Хребет · Дома на 1 420 м">
          <div className="parallax-stage">
            {/* Plane 1: z-scene (slow misty mountain backdrop) */}
            <div
              ref={sceneRef}
              className="parallax-layer"
              style={{ zIndex: 10, transform: 'scale(1.08)' }}
            >
              <picture>
                <source media="(max-width: 767px)" srcSet="./images/z-scene-768.avif" type="image/avif" />
                <source media="(max-width: 767px)" srcSet="./images/z-scene-768.webp" type="image/webp" />
                <source srcSet="./images/z-scene-1344.avif" type="image/avif" />
                <source srcSet="./images/z-scene-1344.webp" type="image/webp" />
                <img
                  src="./images/z-scene-1344.webp"
                  alt="Кавказский хребет и хвойное ущелье в сумерках"
                  width={1344}
                  height={756}
                  loading="eager"
                  decoding="sync"
                  {...({ fetchpriority: 'high' } as Record<string, string>)}
                />
              </picture>
            </div>

            {/* Subtle top sky veil for crisp contrast across all 6 letters */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[44%] pointer-events-none"
              style={{
                zIndex: 15,
                background:
                  'linear-gradient(180deg, rgba(14,20,18,0.46) 0%, rgba(14,20,18,0.16) 65%, rgba(14,20,18,0) 100%)',
              }}
            />

            {/* Plane 2: Giant Z-sandwiched Display Title */}
            <h1 ref={titleRef} className="cover-wordmark" data-cover-title="">
              Хребет
            </h1>

            {/* Plane 3: z-mid (RGBA ridge + charred-larch cabins locked with z-near) */}
            <div
              ref={midRef}
              className="parallax-layer"
              style={{ zIndex: 25, transform: 'scale(1.08)' }}
            >
              <picture>
                <source media="(max-width: 767px)" srcSet="./images/z-mid-768.avif" type="image/avif" />
                <source media="(max-width: 767px)" srcSet="./images/z-mid-768.webp" type="image/webp" />
                <source srcSet="./images/z-mid-1344.avif" type="image/avif" />
                <source srcSet="./images/z-mid-1344.webp" type="image/webp" />
                <img
                  src="./images/z-mid-1344.webp"
                  alt=""
                  width={1344}
                  height={756}
                  loading="eager"
                  decoding="sync"
                  aria-hidden="true"
                />
              </picture>
            </div>

            {/* Plane 4: z-near (locked identically to z-mid for zero wooden-deck shear) */}
            <div
              ref={nearRef}
              className="parallax-layer"
              style={{ zIndex: 30, transform: 'scale(1.08)' }}
            >
              <picture>
                <source media="(max-width: 767px)" srcSet="./images/z-near-768.avif" type="image/avif" />
                <source media="(max-width: 767px)" srcSet="./images/z-near-768.webp" type="image/webp" />
                <source srcSet="./images/z-near-1344.avif" type="image/avif" />
                <source srcSet="./images/z-near-1344.webp" type="image/webp" />
                <img
                  src="./images/z-near-1344.webp"
                  alt=""
                  width={1344}
                  height={756}
                  loading="eager"
                  decoding="sync"
                  aria-hidden="true"
                />
              </picture>
            </div>

            {/* Bottom contrast veil protecting foreground copy & primary CTA */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[66%] md:h-[58%] pointer-events-none"
              style={{
                zIndex: 32,
                background:
                  'linear-gradient(180deg, rgba(14,20,18,0) 0%, rgba(14,20,18,0.56) 48%, rgba(14,20,18,0.92) 100%)',
              }}
            />

            {/* Single foreground copy block + 1 primary CTA, clear of CookieConsent */}
            <div className="absolute left-5 right-5 md:left-12 md:right-auto bottom-[268px] md:bottom-12 max-w-[460px] z-[35]">
              <p className="text-[15px] md:text-[16px] leading-[1.52] text-[#EDF0EA] m-0 mb-5 tabular-nums">
                Три дома из лиственницы и травертина над ущельем на 1&nbsp;420&nbsp;м. Прямая бронь
                с предоплатой&nbsp;20%.
              </p>
              <a
                href="#map"
                data-primary-cta=""
                className="press-btn inline-flex items-center justify-center min-h-[48px] px-6 bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)] text-[15px] font-medium rounded-[2px] no-underline whitespace-nowrap hover:bg-[var(--accent-cedar-hover)]"
              >
                Выбрать дом на карте
              </a>
            </div>
          </div>
        </section>

        {/* Moment 2A: Scroll-Drawn Topographic Ridge Map */}
        <section id="map" className="border-t border-[var(--line)] bg-[var(--bg-slate)]">
          <div className="max-w-[1320px] mx-auto px-5 md:px-8 py-16 md:py-24">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.08] m-0 mb-2">
                  Карта хребта и расположение домов
                </h2>
                <p className="text-[15px] text-[var(--ink-2)] m-0 max-w-[56ch]">
                  Выберите метку на схеме или кнопку ниже, чтобы сверить высоту, сторону света,
                  вместимость и ставку.
                </p>
              </div>
              <div className="text-[13px] text-[var(--ink-3)] tabular-nums">
                Высоты 1&nbsp;380–1&nbsp;420&nbsp;м
              </div>
            </div>

            {/* Connected segmented object switcher */}
            <div
              role="group"
              aria-label="Выбор объекта на карте"
              className="grid grid-cols-2 sm:grid-cols-4 border border-[var(--line-strong)] bg-[var(--bg-card)] rounded-[2px] overflow-hidden mb-6"
            >
              {LODGE_UNITS.map((unit, idx) => {
                const active = unit.id === selectedId;
                return (
                  <button
                    key={unit.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(unit.id)}
                    className={`press-btn min-h-[52px] px-3.5 py-2 text-left cursor-pointer border-b sm:border-b-0 border-r border-[var(--line)] ${
                      idx === 1 ? 'border-r-0 sm:border-r' : ''
                    } ${idx >= 2 ? 'border-b-0' : ''} last:border-r-0 ${
                      active
                        ? 'bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)]'
                        : 'bg-transparent text-[var(--ink-1)] hover:bg-[var(--bg-raised)]'
                    }`}
                  >
                    <span className="block text-[15px] font-medium whitespace-nowrap overflow-hidden text-ellipsis">
                      {unit.shortLabel}
                    </span>
                    <span
                      className={`block text-[13px] tabular-nums ${
                        active ? 'text-[#1E1610]' : 'text-[var(--ink-3)]'
                      }`}
                    >
                      {unit.elevationM} м · {formatRub(unit.rateRub)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-8 min-w-0">
                <TopoRidgeMap
                  units={LODGE_UNITS}
                  selectedId={selectedId}
                  onSelect={setSelectedId}
                />
              </div>

              <div
                key={selectedUnit.id}
                className="unit-card-swap lg:col-span-4 min-w-0 border border-[var(--line-strong)] bg-[var(--bg-card)] rounded-[2px] p-5 md:p-6"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--line)] text-[13px] text-[var(--ink-3)] tabular-nums">
                  <span>Объект {selectedUnit.code}</span>
                  <span>{selectedUnit.elevationM}&nbsp;м&nbsp;н.&nbsp;у.&nbsp;м.</span>
                </div>

                <h3 className="font-display text-[30px] leading-[1.1] m-0 mt-4 mb-2">
                  {selectedUnit.name}
                </h3>
                <p className="text-[15px] leading-[1.52] text-[var(--ink-2)] m-0 mb-5">
                  {selectedUnit.summary}
                </p>

                <div className="grid grid-cols-2 gap-3 py-4 border-y border-[var(--line)] mb-5 text-[13px] tabular-nums">
                  <div>
                    <div className="text-[var(--ink-3)] mb-0.5">Ориентация</div>
                    <div className="text-[var(--ink-1)] whitespace-nowrap flex items-center gap-2">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" fill="none" stroke="rgba(241,243,239,0.28)" />
                        <g transform={`rotate(${selectedUnit.azimuthDeg} 12 12)`}>
                          <line x1="12" y1="12" x2="12" y2="3" stroke="#C98A5B" strokeWidth="2" />
                        </g>
                      </svg>
                      <span>{selectedUnit.azimuthLabel}</span>
                    </div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-3)] mb-0.5">Площадь</div>
                    <div className="text-[var(--ink-1)]">{selectedUnit.areaM2} м²</div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-3)] mb-0.5">Вместимость</div>
                    <div className="text-[var(--ink-1)]">до {selectedUnit.maxGuests} гостей</div>
                  </div>
                  <div>
                    <div className="text-[var(--ink-3)] mb-0.5">Предоплата 20%</div>
                    <div className="text-[var(--accent-cedar)]">
                      от {formatRub(selectedUnit.rateRub * 0.2)}
                    </div>
                  </div>
                </div>

                <ul className="m-0 mb-6 pl-4 text-[13px] leading-[1.58] text-[var(--ink-2)] flex flex-col gap-1.5">
                  {selectedUnit.amenities.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>

                <div className="flex items-baseline justify-between gap-3 mb-4">
                  <span className="text-[13px] text-[var(--ink-3)]">Ставка</span>
                  <span className="text-[20px] font-medium tabular-nums">
                    {selectedUnit.rateLabel}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openBookingFor(selectedUnit.id)}
                  className="press-btn w-full min-h-[48px] bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)] text-[15px] font-medium rounded-[2px] border-0 cursor-pointer whitespace-nowrap hover:bg-[var(--accent-cedar-hover)]"
                >
                  Забронировать этот объект
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Moment 2B: Darkroom Architectural Lookbook (picture-develops) */}
        <section
          id="cabins"
          ref={lookbookRef}
          className="border-t border-[var(--line)] bg-[var(--bg-card)]"
        >
          <div className="max-w-[1320px] mx-auto px-5 md:px-8 py-16 md:py-28">
            <div className="max-w-[54ch] mb-10 md:mb-14">
              <h2 className="font-display text-[clamp(2rem,3.4vw,2.9rem)] leading-[1.08] m-0 mb-2">
                Материалы и вид на склон
              </h2>
              <p className="text-[15px] text-[var(--ink-2)] m-0">
                Обожжённая лиственница, дубовая доска, травертин и базальтовые террасы без лишнего
                декора.
              </p>
            </div>

            <div className="grid md:grid-cols-12 gap-8 md:gap-10 items-start">
              <figure
                className={`lookbook-frame md:col-span-7 m-0 ${
                  lookbookDeveloped ? 'is-developed' : ''
                }`}
                data-developed={lookbookDeveloped ? 'true' : 'false'}
              >
                <div className="aspect-[4/3] w-full overflow-hidden border border-[var(--line)] rounded-[2px] bg-[#0E1412]">
                  <ResponsivePicture
                    desktopAvif="./images/cabin-interior.avif"
                    desktopWebp="./images/cabin-interior.webp"
                    mobileAvif="./images/cabin-interior-640.avif"
                    mobileWebp="./images/cabin-interior-640.webp"
                    alt="Гостиная внутри дома с панорамными окнами на хвойный склон, дубовым полом и печью"
                    width={1152}
                    height={864}
                    sizes="(max-width: 767px) 100vw, 58vw"
                    className="picture-develops w-full h-full object-cover block"
                  />
                </div>
                <figcaption className="mt-3 pt-2 border-t border-[var(--line)] flex flex-wrap justify-between gap-2 text-[13px] text-[var(--ink-2)] tabular-nums">
                  <span>Интерьер Дома 01: обожжённая лиственница, дуб, травертин</span>
                  <span className="text-[var(--ink-3)]">64 м² · печь-камин</span>
                </figcaption>
              </figure>

              <figure
                className={`lookbook-frame md:col-span-5 m-0 md:mt-16 ${
                  lookbookDeveloped ? 'is-developed' : ''
                }`}
                data-developed={lookbookDeveloped ? 'true' : 'false'}
              >
                <div className="aspect-[4/3] w-full overflow-hidden border border-[var(--line)] rounded-[2px] bg-[#0E1412]">
                  <ResponsivePicture
                    desktopAvif="./images/thermal-tub.avif"
                    desktopWebp="./images/thermal-tub.webp"
                    mobileAvif="./images/thermal-tub-640.avif"
                    mobileWebp="./images/thermal-tub-640.webp"
                    alt="Кедровый горячий чан с паром на базальтовой террасе с видом на горный лес"
                    width={1152}
                    height={864}
                    sizes="(max-width: 767px) 100vw, 40vw"
                    className="picture-develops w-full h-full object-cover block"
                  />
                </div>
                <figcaption className="mt-3 pt-2 border-t border-[var(--line)] flex flex-wrap justify-between gap-2 text-[13px] text-[var(--ink-2)] tabular-nums">
                  <span>Базальтовая терраса с кедровым чаном</span>
                  <span className="text-[var(--ink-3)]">38–40 °C · +4 500 ₽</span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* Asymmetric Alpine Rates Ledger */}
        <section id="rates" className="border-t border-[var(--line)] bg-[var(--bg-slate)]">
          <div className="max-w-[1320px] mx-auto px-5 md:px-8 py-16 md:py-24">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div>
                <h2 className="font-display text-[clamp(2rem,3.2vw,2.75rem)] leading-[1.08] m-0 mb-2">
                  Сравнение объектов и ставок
                </h2>
                <p className="text-[15px] text-[var(--ink-2)] m-0 max-w-[58ch]">
                  Прямая бронь включает: {DIRECT_PERKS_LINE.toLowerCase()}.
                </p>
              </div>
              <div className="text-[13px] text-[var(--ink-3)] tabular-nums">
                Предоплата 20%, остаток при заезде
              </div>
            </div>

            <div className="overflow-x-auto border border-[var(--line-strong)] bg-[var(--bg-card)] rounded-[2px]">
              <table className="w-full border-collapse min-w-[660px] text-[15px] tabular-nums">
                <thead>
                  <tr className="border-b border-[var(--line-strong)] bg-[var(--bg-raised)] text-[var(--ink-2)] text-[13px]">
                    <th className="text-left font-medium py-3 px-4">Объект</th>
                    <th className="text-right font-medium py-3 px-4">Высота</th>
                    <th className="text-right font-medium py-3 px-4">Площадь</th>
                    <th className="text-right font-medium py-3 px-4">Гости</th>
                    <th className="text-right font-medium py-3 px-4">Ставка</th>
                    <th className="text-right font-medium py-3 px-4">Депозит 20%</th>
                    <th className="text-right font-medium py-3 px-4">Выбор</th>
                  </tr>
                </thead>
                <tbody>
                  {LODGE_UNITS.map((unit) => (
                    <tr
                      key={unit.id}
                      className={`border-b border-[var(--line)] last:border-b-0 ${
                        unit.id === selectedId ? 'bg-[var(--bg-raised)]' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-medium">{unit.name}</td>
                      <td className="py-3.5 px-4 text-right">{unit.elevationM} м</td>
                      <td className="py-3.5 px-4 text-right">{unit.areaM2} м²</td>
                      <td className="py-3.5 px-4 text-right">до {unit.maxGuests}</td>
                      <td className="py-3.5 px-4 text-right">{unit.rateLabel}</td>
                      <td className="py-3.5 px-4 text-right text-[var(--accent-cedar)]">
                        {formatRub(unit.rateRub * 0.2)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => openBookingFor(unit.id)}
                          className="press-btn min-h-[44px] px-4 border border-[var(--line-strong)] bg-[var(--bg-slate)] text-[var(--ink-1)] text-[13px] font-medium rounded-[2px] cursor-pointer whitespace-nowrap hover:bg-[var(--accent-cedar)] hover:text-[var(--accent-cedar-ink)] hover:border-[var(--accent-cedar)]"
                        >
                          Выбрать
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[var(--line)] bg-[var(--bg-card)]">
        <div className="max-w-[1320px] mx-auto px-5 md:px-8 py-10 flex flex-col md:flex-row justify-between gap-6 text-[13px] text-[var(--ink-2)]">
          <div>
            <div className="font-display text-[24px] text-[var(--ink-1)] mb-1">Хребет</div>
            <p className="m-0 mb-1">Концепт · живой прототип · разработка @turs1</p>
            <p className="m-0 text-[var(--ink-3)]">
              ООО «Хребет Концепт» · ОГРН 0000000000000 · демо-данные
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="#map"
              className="inline-flex items-center min-h-[44px] px-1 text-[var(--ink-2)] no-underline hover:text-[var(--ink-1)] hover:underline underline-offset-4"
            >
              Карта хребта
            </a>
            <a
              href="https://t.me/turs1"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center min-h-[44px] px-1 text-[var(--ink-1)] no-underline hover:underline underline-offset-4"
            >
              @turs1
            </a>
          </div>
        </div>
      </footer>

      {/* Persistent mobile thumb-zone booking bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-[var(--bg-card)] border-t border-[var(--line-strong)] px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[13px] font-medium truncate">{selectedUnit.shortLabel}</div>
          <div className="text-[13px] text-[var(--ink-3)] tabular-nums">
            {selectedUnit.rateLabel}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="press-btn min-h-[44px] px-5 bg-[var(--accent-cedar)] text-[var(--accent-cedar-ink)] text-[15px] font-medium rounded-[2px] border-0 cursor-pointer whitespace-nowrap shrink-0"
        >
          Забронировать
        </button>
      </div>

      <BookingDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        units={LODGE_UNITS}
        selectedUnitId={selectedId}
        onChangeUnit={setSelectedId}
        checkIn={checkIn}
        onChangeCheckIn={setCheckIn}
        nights={nights}
        onChangeNights={setNights}
        guests={guests}
        onChangeGuests={setGuests}
        selectedAddons={addons}
        onToggleAddon={toggleAddon}
      />

      <CookieConsent />
    </div>
  );
}
