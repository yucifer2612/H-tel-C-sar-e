import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import { useSiteControl } from '../context/SiteControlContext';
import { BRAND_LOGO_PATH, BRAND_LOGO_SOLID_PATH } from '../data/hotelData';

const INTRO_STORAGE_KEY = 'cesaree_intro_seen_v1';

// Total ceremonial pacing (ms) — unhurried yet respectful
const AUTO_OPEN_DELAY_MS = 2350;
const DOOR_OPEN_DURATION_MS = 880;
const SKIP_OPEN_DURATION_MS = 620;
const REDUCED_HOLD_MS = 650;
const REDUCED_FADE_MS = 380;

const EASE_ARCHITECTURAL: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_PALACE_DOOR: [number, number, number, number] = [0.76, 0, 0.24, 1];

type IntroPhase = 'hidden' | 'enter' | 'opening' | 'done';

function shouldPlayOnInitialLoad(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    const override = params.get('intro');
    if (override === '0' || override === 'skip' || override === 'false') return false;
    if (override === '1' || override === 'replay' || override === 'true') return true;
    return window.sessionStorage.getItem(INTRO_STORAGE_KEY) !== '1';
  } catch {
    return true;
  }
}

function markIntroSeen(): void {
  try {
    window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
  } catch {
    // Ignore private-mode storage limits
  }
}

// 5 delicate radial fanlight ticks inside the classical arch crown (radius 122 -> 144 around center 180,180)
const FANLIGHT_ANGLES_DEG = [-60, -30, 0, 30, 60];
const FANLIGHT_RAYS = FANLIGHT_ANGLES_DEG.map((deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return {
    deg,
    x1: (180 + Math.cos(rad) * 124).toFixed(2),
    y1: (180 + Math.sin(rad) * 124).toFixed(2),
    x2: (180 + Math.cos(rad) * 145).toFixed(2),
    y2: (180 + Math.sin(rad) * 145).toFixed(2),
  };
});

export function HeritageEntranceIntro() {
  const { locale, isRtl } = useLocale();
  const { introReplayKey } = useSiteControl();
  const prefersReduced = useReducedMotion();

  const [phase, setPhase] = useState<IntroPhase>(() =>
    shouldPlayOnInitialLoad() ? 'enter' : 'hidden'
  );
  const [runId, setRunId] = useState(0);
  const [skipped, setSkipped] = useState(false);
  const [logoFallback, setLogoFallback] = useState<0 | 1 | 2>(0);

  const lastReplayRef = useRef(introReplayKey);
  const phaseRef = useRef<IntroPhase>(phase);
  phaseRef.current = phase;

  const beginOpening = useCallback((isSkip = false) => {
    const cur = phaseRef.current;
    if (cur === 'opening' || cur === 'done' || cur === 'hidden') return;
    markIntroSeen();
    phaseRef.current = 'opening';
    setSkipped(isSkip);
    setPhase('opening');
  }, []);

  // Trigger replay cleanly when invoked from the Footer
  useEffect(() => {
    if (introReplayKey !== lastReplayRef.current) {
      lastReplayRef.current = introReplayKey;
      setSkipped(false);
      setRunId((n) => n + 1);
      setPhase('enter');
    }
  }, [introReplayKey]);

  // Timer 1: ceremonial hold before automatically parting the doors
  useEffect(() => {
    if (phase !== 'enter') return;
    const holdMs = prefersReduced ? REDUCED_HOLD_MS : AUTO_OPEN_DELAY_MS;
    const id = window.setTimeout(() => {
      beginOpening(false);
    }, holdMs);
    return () => window.clearTimeout(id);
  }, [phase, runId, prefersReduced, beginOpening]);

  // Timer 2: unmount overlay cleanly once twin doors finish parting
  useEffect(() => {
    if (phase !== 'opening') return;
    const exitMs = prefersReduced
      ? REDUCED_FADE_MS
      : (skipped ? SKIP_OPEN_DURATION_MS : DOOR_OPEN_DURATION_MS) + 120;
    const id = window.setTimeout(() => {
      setPhase('done');
    }, exitMs);
    return () => window.clearTimeout(id);
  }, [phase, runId, skipped, prefersReduced]);

  // Lock html + body scroll strictly while active so no white scrollbar stripe shows
  useEffect(() => {
    if (phase !== 'enter' && phase !== 'opening') return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, [phase]);

  // Keyboard accessibility: Escape / Enter / Space smoothly opens the doors
  useEffect(() => {
    if (phase !== 'enter') return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        beginOpening(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, beginOpening]);

  if (phase === 'hidden' || phase === 'done') return null;

  const isOpening = phase === 'opening';
  const doorSec = (skipped ? SKIP_OPEN_DURATION_MS : DOOR_OPEN_DURATION_MS) / 1000;

  const copy =
    locale === 'ar'
      ? {
          place: 'شرشال · الجزائر',
          title: 'فندق سيزاري',
          motto: 'تاريخ وثقافة',
          legacy: 'إرث معماري قرابة 1910 · أُعيد تأهيله 2024',
          skip: 'الدخول',
          ariaLabel: 'مقدمة استقبال فندق سيزاري شرشال',
        }
      : locale === 'en'
        ? {
            place: 'CHERCHELL · ALGERIA',
            title: 'Hôtel Césarée',
            motto: 'History & Culture',
            legacy: 'Architectural legacy ca. 1910 · Restored 2024',
            skip: 'Enter',
            ariaLabel: 'Welcome entrance to Hôtel Césarée Cherchell',
          }
        : {
            place: 'CHERCHELL · ALGÉRIE',
            title: 'Hôtel Césarée',
            motto: 'Histoire et Culture',
            legacy: 'Mémoire architecturale ca. 1910 · Réhabilité 2024',
            skip: 'Entrer',
            ariaLabel: 'Accueil d’entrée de l’Hôtel Césarée Cherchell',
          };

  const logoSrc =
    logoFallback === 0
      ? '/brand/hotel-cesaree-logo-320.png'
      : logoFallback === 1
        ? BRAND_LOGO_PATH
        : BRAND_LOGO_SOLID_PATH;

  // Accessible calm version for prefers-reduced-motion
  if (prefersReduced) {
    return (
      <div
        key={runId}
        data-testid="heritage-entrance-intro"
        role="presentation"
        aria-label={copy.ariaLabel}
        style={{
          opacity: isOpening ? 0 : 1,
          transition: `opacity ${REDUCED_FADE_MS}ms ease`,
        }}
        className={`fixed inset-0 z-[150] h-[100dvh] w-full bg-[#0F1B15] text-[#FAF6EE] flex flex-col items-center justify-center px-6 select-none no-print ${
          isOpening ? 'pointer-events-none' : ''
        }`}
      >
        <picture>
          {logoFallback === 0 && (
            <source type="image/webp" srcSet="/brand/hotel-cesaree-logo-320.webp" />
          )}
          <img
            src={logoSrc}
            alt="Hôtel Césarée — Histoire et Culture"
            width={320}
            height={306}
            onError={() => {
              if (logoFallback < 2) setLogoFallback((l) => (l + 1) as 0 | 1 | 2);
            }}
            className="w-28 h-28 object-contain"
          />
        </picture>
        <p className="mt-5 font-serif text-3xl text-[#FAF6EE]">{copy.title}</p>
        <p className="mt-1.5 font-serif italic text-sm text-[#D9B66B]">{copy.motto}</p>
        <button
          type="button"
          data-testid="intro-skip-btn"
          onClick={() => beginOpening(true)}
          className="mt-8 px-4 py-1.5 text-xs text-[#D9B66B] border border-[#D9B66B]/40 rounded-[2px] cursor-pointer"
        >
          {copy.skip}
        </button>
      </div>
    );
  }

  return (
    <div
      key={runId}
      data-testid="heritage-entrance-intro"
      aria-label={copy.ariaLabel}
      aria-modal="true"
      role="dialog"
      className={`fixed inset-0 z-[150] h-[100dvh] w-full overflow-hidden select-none no-print ${
        isOpening ? 'pointer-events-none' : ''
      }`}
    >
      {/* =================================================================
          LAYER 1 — MONUMENTAL TWIN PALACE DOORS (forced LTR track direction
          so left shutter always glides left & right shutter glides right)
          ================================================================= */}
      <div dir="ltr" className="absolute inset-0 flex">
        {/* LEFT DOOR */}
        <motion.div
          initial={{ x: '0%' }}
          animate={{ x: isOpening ? '-101%' : '0%' }}
          transition={{
            duration: doorSec,
            delay: isOpening ? (skipped ? 0.02 : 0.1) : 0,
            ease: EASE_PALACE_DOOR,
          }}
          className="relative w-1/2 h-full overflow-hidden bg-[#0D1812] will-change-transform shadow-[inset_-1px_0_0_rgba(217,182,107,0.22)]"
        >
          {/* Ambient radial cypress warmth centered on the portal */}
          <div
            className="absolute inset-y-0 left-0 w-[200%] pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 68% 62% at 50% 46%, rgba(30, 52, 40, 0.92) 0%, rgba(16, 29, 22, 0.97) 52%, rgba(9, 17, 13, 1) 100%)',
            }}
          />

          {/* Seamless left half of illuminated night facade whisper */}
          <motion.div
            initial={{ opacity: 0, scale: 1.07 }}
            animate={{ opacity: isOpening ? 0.08 : 0.16, scale: 1.01 }}
            transition={{ duration: 2.2, ease: EASE_ARCHITECTURAL }}
            className="absolute inset-y-0 left-0 w-[200%] pointer-events-none will-change-transform"
          >
            <picture className="block w-full h-full">
              <source
                type="image/webp"
                srcSet="/images/facade-night-720.webp 720w, /images/facade-night.webp 1024w"
                sizes="100vw"
              />
              <img
                src="/images/facade-night.jpg"
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover object-center mix-blend-luminosity brightness-75 contrast-110"
              />
            </picture>
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 48%, rgba(217,182,107,0.08) 0%, rgba(11,21,16,0.72) 60%, rgba(9,17,13,0.96) 100%)',
              }}
            />
          </motion.div>

          {/* Subtle mineral stone texture */}
          <div className="absolute inset-0 cs-intro-grain pointer-events-none" />

          {/* Architectural lacquered-door inset brass molding */}
          <div className="hidden sm:block absolute top-6 bottom-6 left-6 right-3 border border-[#D9B66B]/14 pointer-events-none">
            <div className="absolute inset-2 border border-[#D9B66B]/8" />
            <span className="absolute -top-px -left-px w-3 h-3 border-t border-l border-[#D9B66B]/50" />
            <span className="absolute -bottom-px -left-px w-3 h-3 border-b border-l border-[#D9B66B]/50" />
          </div>

          {/* Right edge gilded vertical seam (half) */}
          <div className="absolute inset-y-0 right-0 w-[1px] bg-gradient-to-b from-transparent via-[#D9B66B]/45 to-transparent" />
        </motion.div>

        {/* RIGHT DOOR */}
        <motion.div
          initial={{ x: '0%' }}
          animate={{ x: isOpening ? '101%' : '0%' }}
          transition={{
            duration: doorSec,
            delay: isOpening ? (skipped ? 0.02 : 0.1) : 0,
            ease: EASE_PALACE_DOOR,
          }}
          className="relative w-1/2 h-full overflow-hidden bg-[#0D1812] will-change-transform shadow-[inset_1px_0_0_rgba(217,182,107,0.22)]"
        >
          {/* Ambient radial cypress warmth centered on the portal */}
          <div
            className="absolute inset-y-0 right-0 w-[200%] pointer-events-none"
            style={{
              background:
                'radial-gradient(ellipse 68% 62% at 50% 46%, rgba(30, 52, 40, 0.92) 0%, rgba(16, 29, 22, 0.97) 52%, rgba(9, 17, 13, 1) 100%)',
            }}
          />

          {/* Seamless right half of illuminated night facade whisper */}
          <motion.div
            initial={{ opacity: 0, scale: 1.07 }}
            animate={{ opacity: isOpening ? 0.08 : 0.16, scale: 1.01 }}
            transition={{ duration: 2.2, ease: EASE_ARCHITECTURAL }}
            className="absolute inset-y-0 right-0 w-[200%] pointer-events-none will-change-transform"
          >
            <picture className="block w-full h-full">
              <source
                type="image/webp"
                srcSet="/images/facade-night-720.webp 720w, /images/facade-night.webp 1024w"
                sizes="100vw"
              />
              <img
                src="/images/facade-night.jpg"
                alt=""
                aria-hidden="true"
                className="w-full h-full object-cover object-center mix-blend-luminosity brightness-75 contrast-110"
              />
            </picture>
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 48%, rgba(217,182,107,0.08) 0%, rgba(11,21,16,0.72) 60%, rgba(9,17,13,0.96) 100%)',
              }}
            />
          </motion.div>

          {/* Subtle mineral stone texture */}
          <div className="absolute inset-0 cs-intro-grain pointer-events-none" />

          {/* Architectural lacquered-door inset brass molding */}
          <div className="hidden sm:block absolute top-6 bottom-6 left-3 right-6 border border-[#D9B66B]/14 pointer-events-none">
            <div className="absolute inset-2 border border-[#D9B66B]/8" />
            <span className="absolute -top-px -right-px w-3 h-3 border-t border-r border-[#D9B66B]/50" />
            <span className="absolute -bottom-px -right-px w-3 h-3 border-b border-r border-[#D9B66B]/50" />
          </div>

          {/* Left edge gilded vertical seam (half) */}
          <div className="absolute inset-y-0 left-0 w-[1px] bg-gradient-to-b from-transparent via-[#D9B66B]/45 to-transparent" />
        </motion.div>
      </div>

      {/* Luminous champagne light thread appearing briefly as the palace doors unlock */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scaleY: 0 }}
        animate={
          isOpening
            ? { opacity: [0, 0.85, 0], scaleY: [0.25, 1, 1] }
            : { opacity: 0, scaleY: 0 }
        }
        transition={{ duration: skipped ? 0.28 : 0.42, ease: EASE_ARCHITECTURAL }}
        className="pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] bg-gradient-to-b from-transparent via-[#F0D693] to-transparent shadow-[0_0_26px_4px_rgba(217,182,107,0.55)]"
      />

      {/* =================================================================
          LAYER 2 — TOP AMBIENT BAR (Subtle corner marks & Skip/Enter CTA)
          ================================================================= */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: isOpening ? 0 : 1, y: isOpening ? -10 : 0 }}
        transition={{
          duration: isOpening ? 0.22 : 0.6,
          delay: isOpening ? 0 : 0.35,
          ease: EASE_ARCHITECTURAL,
        }}
        className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-5 sm:px-12 pt-[max(1.25rem,env(safe-area-inset-top,0px))] sm:pt-11"
      >
        <span
          dir="ltr"
          className="text-[10px] sm:text-[11px] font-medium tracking-[0.22em] uppercase text-[#D9B66B]/75 tabular-nums"
        >
          CA. 1910 — 2024
        </span>

        <button
          type="button"
          data-testid="intro-skip-btn"
          onClick={() => beginOpening(true)}
          className="group inline-flex items-center gap-2 px-3.5 py-1.5 text-[11px] sm:text-xs font-medium tracking-[0.14em] uppercase text-[#EAE2D2]/85 hover:text-[#FAF6EE] border border-[#D9B66B]/30 hover:border-[#D9B66B]/75 bg-[#0F1B15]/55 backdrop-blur-sm rounded-[2px] transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D9B66B]"
        >
          <span className={isRtl ? 'tracking-normal text-xs' : ''}>{copy.skip}</span>
          {isRtl ? (
            <ArrowLeft className="w-3.5 h-3.5 text-[#D9B66B] transition-transform duration-200 group-hover:-translate-x-0.5" />
          ) : (
            <ArrowRight className="w-3.5 h-3.5 text-[#D9B66B] transition-transform duration-200 group-hover:translate-x-0.5" />
          )}
        </button>
      </motion.div>

      {/* =================================================================
          LAYER 3 — CENTERPIECE: THE ROMAN ARCH PORTAL OF CÉSARÉE
          ================================================================= */}
      <motion.div
        initial={{ opacity: 1, scale: 1, y: 0 }}
        animate={
          isOpening
            ? { opacity: 0, scale: 1.045, y: -14 }
            : { opacity: 1, scale: 1, y: 0 }
        }
        transition={{
          duration: skipped ? 0.24 : 0.4,
          ease: EASE_ARCHITECTURAL,
        }}
        className="relative z-10 h-full w-full flex flex-col items-center justify-center px-5 py-14 will-change-transform"
      >
        {/* Monumental Arched Architectural Frame */}
        <div className="relative flex flex-col items-center justify-center w-[min(90vw,360px)] sm:w-[440px] min-h-[420px] sm:min-h-[505px] pt-10 pb-9 sm:pt-12 sm:pb-11 px-6 sm:px-11">
          {/* Warm atmospheric arched vignette (cleanly softens vertical door seam behind crest & title) */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.85, delay: 0.1, ease: EASE_ARCHITECTURAL }}
            className="absolute inset-x-[24px] sm:inset-x-[30px] top-[24px] sm:top-[28px] bottom-[14px] cs-arch-frame overflow-hidden pointer-events-none backdrop-blur-[1px]"
          >
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 34%, rgba(30, 50, 39, 0.92) 0%, rgba(16, 29, 22, 0.92) 55%, rgba(10, 20, 15, 0.94) 100%)',
              }}
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(circle at 50% 31%, rgba(217, 182, 107, 0.14) 0%, transparent 58%)',
              }}
            />
            {/* Delicate specular champagne sweep gliding once across the portal */}
            <div className="cs-intro-sheen absolute inset-0 pointer-events-none" />
          </motion.div>

          {/* Precision SVG Classical Roman Arch — symmetrical twin stroke draw */}
          <svg
            viewBox="0 0 360 440"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="absolute inset-0 w-full h-full pointer-events-none overflow-visible"
          >
            <defs>
              <linearGradient id="cs-arch-gold" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#F0D693" stopOpacity="0.88" />
                <stop offset="52%" stopColor="#D9B66B" stopOpacity="0.52" />
                <stop offset="100%" stopColor="#9F7C38" stopOpacity="0.22" />
              </linearGradient>
              <linearGradient id="cs-arch-inner" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#D9B66B" stopOpacity="0.46" />
                <stop offset="100%" stopColor="#9F7C38" stopOpacity="0.12" />
              </linearGradient>
            </defs>

            {/* Outer arch — left & right pillars rising symmetrically to keystone */}
            <motion.path
              d="M 24 426 L 24 180 A 156 156 0 0 1 180 24"
              fill="none"
              stroke="url(#cs-arch-gold)"
              strokeWidth="1.15"
              initial={{ pathLength: 0, opacity: 0.25 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.95, ease: EASE_ARCHITECTURAL }}
            />
            <motion.path
              d="M 336 426 L 336 180 A 156 156 0 0 0 180 24"
              fill="none"
              stroke="url(#cs-arch-gold)"
              strokeWidth="1.15"
              initial={{ pathLength: 0, opacity: 0.25 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 0.95, ease: EASE_ARCHITECTURAL }}
            />

            {/* Inner engraved hairline arch */}
            <motion.path
              d="M 34 416 L 34 180 A 146 146 0 0 1 180 34"
              fill="none"
              stroke="url(#cs-arch-inner)"
              strokeWidth="0.75"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.0, delay: 0.14, ease: EASE_ARCHITECTURAL }}
            />
            <motion.path
              d="M 326 416 L 326 180 A 146 146 0 0 0 180 34"
              fill="none"
              stroke="url(#cs-arch-inner)"
              strokeWidth="0.75"
              initial={{ pathLength: 0, opacity: 0 }}
              animate={{ pathLength: 1, opacity: 1 }}
              transition={{ duration: 1.0, delay: 0.14, ease: EASE_ARCHITECTURAL }}
            />

            {/* Delicate fanlight transom rays echoing Hôtel Césarée's ground-floor arches */}
            {FANLIGHT_RAYS.map((ray, idx) => (
              <motion.line
                key={ray.deg}
                x1={ray.x1}
                y1={ray.y1}
                x2={ray.x2}
                y2={ray.y2}
                stroke="#D9B66B"
                strokeWidth="0.8"
                strokeLinecap="round"
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.34 }}
                transition={{ duration: 0.45, delay: 0.58 + idx * 0.04, ease: 'easeOut' }}
              />
            ))}

            {/* Classical springline impost ticks */}
            <motion.line
              x1="15"
              y1="180"
              x2="41"
              y2="180"
              stroke="#D9B66B"
              strokeWidth="0.9"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.48 }}
              transition={{ duration: 0.4, delay: 0.45 }}
            />
            <motion.line
              x1="319"
              y1="180"
              x2="345"
              y2="180"
              stroke="#D9B66B"
              strokeWidth="0.9"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.48 }}
              transition={{ duration: 0.4, delay: 0.45 }}
            />

            {/* Base architectural threshold rule */}
            <motion.line
              x1="14"
              y1="426"
              x2="346"
              y2="426"
              stroke="#D9B66B"
              strokeWidth="0.9"
              initial={{ opacity: 0, pathLength: 0 }}
              animate={{ opacity: 0.42, pathLength: 1 }}
              transition={{ duration: 0.75, delay: 0.25, ease: EASE_ARCHITECTURAL }}
            />

            {/* Keystone diamond crown spark */}
            <motion.polygon
              points="180,17 186,24 180,31 174,24"
              fill="#F0D693"
              initial={{ opacity: 0, scale: 0.3 }}
              animate={{ opacity: 0.95, scale: 1 }}
              transition={{ duration: 0.45, delay: 0.72, ease: EASE_ARCHITECTURAL }}
              style={{ transformOrigin: '180px 24px' }}
            />
          </svg>

          {/* Official Hôtel Césarée Transparent Gold Crest (Preserved Verbatim) */}
          <div className="relative z-10 mt-6 sm:mt-8 flex items-center justify-center">
            {/* Soft warm candlelight halo behind the emblem */}
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1.15, delay: 0.22, ease: EASE_ARCHITECTURAL }}
              className="absolute w-44 h-44 sm:w-52 sm:h-52 rounded-full pointer-events-none"
              style={{
                background:
                  'radial-gradient(circle, rgba(217, 182, 107, 0.24) 0%, rgba(217, 182, 107, 0.07) 44%, transparent 72%)',
              }}
            />

            <motion.div
              initial={{ opacity: 0, scale: 0.88, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.88, delay: 0.28, ease: EASE_ARCHITECTURAL }}
              className="relative will-change-transform"
            >
              <picture className="block">
                {logoFallback === 0 && (
                  <source type="image/webp" srcSet="/brand/hotel-cesaree-logo-320.webp" />
                )}
                <img
                  src={logoSrc}
                  alt="Hôtel Césarée — Histoire et Culture"
                  width={320}
                  height={306}
                  fetchPriority="high"
                  onError={() => {
                    if (logoFallback < 2) setLogoFallback((l) => (l + 1) as 0 | 1 | 2);
                  }}
                  className="w-28 h-28 sm:w-36 sm:h-36 object-contain drop-shadow-[0_12px_32px_rgba(0,0,0,0.55)]"
                />
              </picture>
            </motion.div>
          </div>

          {/* Editorial Typographic Hierarchy */}
          <div className="relative z-10 mt-5 sm:mt-6 text-center flex flex-col items-center">
            {/* Location Eyebrow */}
            <div className="overflow-hidden">
              <motion.p
                initial={{ y: '110%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                transition={{ duration: 0.62, delay: 0.62, ease: EASE_ARCHITECTURAL }}
                className={`text-[10px] sm:text-[11px] font-medium text-[#D9B66B] ${
                  isRtl ? 'tracking-normal text-xs' : 'tracking-[0.28em] uppercase'
                }`}
              >
                {copy.place}
              </motion.p>
            </div>

            {/* Grand Display Title */}
            <div className="overflow-hidden mt-2 pb-1">
              <motion.p
                translate={isRtl ? undefined : 'no'}
                initial={{
                  y: '105%',
                  opacity: 0,
                  letterSpacing: isRtl ? '0em' : '0.11em',
                }}
                animate={{
                  y: '0%',
                  opacity: 1,
                  letterSpacing: isRtl ? '0em' : '0.035em',
                }}
                transition={{ duration: 0.85, delay: 0.74, ease: EASE_ARCHITECTURAL }}
                className={`font-serif font-normal text-[#FAF6EE] leading-[1.08] drop-shadow-[0_4px_20px_rgba(0,0,0,0.4)] ${
                  isRtl
                    ? 'text-[2.25rem] sm:text-[2.85rem]'
                    : 'text-[2.0rem] sm:text-[2.7rem] whitespace-nowrap'
                }`}
              >
                {copy.title}
              </motion.p>
            </div>

            {/* Gilded Diamond Ornament Rule */}
            <div className="mt-3.5 flex items-center justify-center gap-3 w-44 sm:w-52">
              <motion.span
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.65, delay: 0.96, ease: EASE_ARCHITECTURAL }}
                style={{ transformOrigin: 'right center' }}
                className="h-[1px] flex-1 bg-gradient-to-l from-[#D9B66B]/80 to-transparent"
              />
              <motion.span
                initial={{ scale: 0, rotate: 45, opacity: 0 }}
                animate={{ scale: 1, rotate: 45, opacity: 1 }}
                transition={{ duration: 0.4, delay: 0.92, ease: EASE_ARCHITECTURAL }}
                className="w-1.5 h-1.5 bg-[#E6C77C] shrink-0"
              />
              <motion.span
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.65, delay: 0.96, ease: EASE_ARCHITECTURAL }}
                style={{ transformOrigin: 'left center' }}
                className="h-[1px] flex-1 bg-gradient-to-r from-[#D9B66B]/80 to-transparent"
              />
            </div>

            {/* Official Motto */}
            <div className="overflow-hidden mt-3">
              <motion.p
                initial={{ y: '100%', opacity: 0 }}
                animate={{ y: '0%', opacity: 1 }}
                transition={{ duration: 0.65, delay: 1.06, ease: EASE_ARCHITECTURAL }}
                className={`font-serif text-[#E8CF8E] ${
                  isRtl ? 'text-base sm:text-lg' : 'italic text-base sm:text-[1.12rem] tracking-[0.06em]'
                }`}
              >
                {copy.motto}
              </motion.p>
            </div>

            {/* Restrained Architectural Heritage Line (verified facts only) */}
            <motion.p
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 0.88, y: 0 }}
              transition={{ duration: 0.55, delay: 1.16, ease: EASE_ARCHITECTURAL }}
              className="mt-4 text-[10.5px] sm:text-[11.5px] text-[#DED6C7] leading-relaxed text-balance sm:whitespace-nowrap"
            >
              {copy.legacy}
            </motion.p>
          </div>
        </div>
      </motion.div>

      {/* =================================================================
          LAYER 4 — BOTTOM PACING THREAD & GEOGRAPHIC COORDINATES
          ================================================================= */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: isOpening ? 0 : 1, y: isOpening ? 8 : 0 }}
        transition={{
          duration: isOpening ? 0.2 : 0.6,
          delay: isOpening ? 0 : 0.45,
          ease: EASE_ARCHITECTURAL,
        }}
        className="absolute bottom-0 inset-x-0 z-20 flex flex-col items-center gap-2.5 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] sm:pb-11 px-5 pointer-events-none"
      >
        <div
          dir="ltr"
          className="relative w-36 sm:w-48 h-[1px] bg-[#D9B66B]/20 overflow-hidden"
        >
          <motion.div
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{
              duration: AUTO_OPEN_DELAY_MS / 1000,
              ease: [0.25, 0.1, 0.25, 1],
            }}
            style={{ transformOrigin: 'left center' }}
            className="absolute inset-0 bg-gradient-to-r from-[#9F7C38] via-[#E8CA85] to-[#D9B66B]"
          />
        </div>
        <span
          dir="ltr"
          className="text-[10px] tracking-[0.2em] text-[#C8C0B0]/60 tabular-nums"
        >
          36.6064° N · 2.1876° E
        </span>
      </motion.div>
    </div>
  );
}
