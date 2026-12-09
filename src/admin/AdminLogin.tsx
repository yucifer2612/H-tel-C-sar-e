import React, { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { BrandCrest } from '../components/BrandCrest';
import { adminFetch, type AdminStaffUser } from './api';

const EASE_APPLE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function AdminLogin({
  onLoggedIn,
  onBackToSite,
}: {
  onLoggedIn: (user: AdminStaffUser) => void;
  onBackToSite: () => void;
}) {
  const prefersReduced = useReducedMotion();
  const [email, setEmail] = useState('direction@hotel-cesaree.dz');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await adminFetch<{ ok: boolean; user: AdminStaffUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      onLoggedIn(res.user);
    } catch (err: any) {
      setError(err?.message || 'Identifiants invalides.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      dir="ltr"
      className="min-h-[100dvh] bg-[#0F0A07] text-[#FAF4E8] grid grid-cols-1 lg:grid-cols-12 overflow-hidden"
    >
      {/* Left — Illuminated Hôtel Césarée Architectural Monograph */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden flex-col justify-between p-12 xl:p-16 border-e border-[#DAB45F]/16">
        <motion.picture
          initial={prefersReduced ? false : { scale: 1.06, opacity: 0.7 }}
          animate={{ scale: 1.01, opacity: 1 }}
          transition={{ duration: 1.3, ease: EASE_APPLE }}
          className="absolute inset-0 block w-full h-full will-change-transform"
        >
          <source type="image/webp" srcSet="/images/facade-night.webp" />
          <img
            src="/images/facade-night.jpg"
            alt="Façade illuminée de l’Hôtel Césarée à Cherchell"
            className="w-full h-full object-cover object-[56%_36%]"
          />
        </motion.picture>

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-tr from-[#0C0805]/95 via-[#140E0A]/62 to-[#0D0906]/36"
        />
        <div
          aria-hidden="true"
          className="absolute inset-x-8 top-8 bottom-8 border border-[#DAB45F]/16 rounded-2xl pointer-events-none"
        />

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE_APPLE }}
          className="relative z-10 flex items-center justify-between px-4 pt-2"
        >
          <BrandCrest size="md" showWordmark tone="light" />
          <span
            dir="ltr"
            className="px-3.5 py-1.5 text-[11px] font-medium rounded-full border border-[#DAB45F]/30 bg-[#120C08]/68 backdrop-blur-xl text-[#EBD08A] tabular-nums"
          >
            Cherchell · 36.6064° N, 2.1876° E
          </span>
        </motion.div>

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, delay: 0.1, ease: EASE_APPLE }}
          className="relative z-10 max-w-lg space-y-5 px-4 pb-2"
        >
          <div className="inline-flex items-center gap-2.5 text-[11px] font-medium tracking-[0.2em] uppercase text-[#E6C577]">
            <span className="w-7 h-[1px] bg-[#DAB45F]" aria-hidden="true" />
            <span>Direction &amp; Réception</span>
          </div>

          <h1 className="font-display text-4xl xl:text-[3.25rem] leading-[1.04] text-[#FCF8F0]">
            <span className="block">La maison Césarée,</span>
            <span className="block italic text-[#EED492] mt-1">pilotée en toute clarté.</span>
          </h1>

          <p className="text-[13.5px] text-[#E6DAC7]/84 leading-relaxed max-w-[44ch]">
            Suivez l’occupation, les arrivées, le planning des 31 chambres, la gouvernante, la
            table et le contenu du site depuis une interface sereine et instantanée.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-2.5 text-[11px] text-[#DFD3BF]">
            {['Accès protégé RBAC', 'Temps réel', 'Journal d’audit'].map((item, idx) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#150F0B]/70 border border-[#FAF4E8]/12 backdrop-blur-md"
              >
                {idx === 0 ? (
                  <ShieldCheck className="w-3.5 h-3.5 text-[#DAB45F]" />
                ) : (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#DAB45F]" />
                )}
                {item}
              </span>
            ))}
          </div>
        </motion.div>
      </div>

      {/* Right — Serene Frosted Obsidian Sign-In Panel (with atmospheric night façade on mobile) */}
      <div
        className="lg:col-span-5 relative flex flex-col justify-end sm:justify-center items-center px-4 pb-6 pt-12 sm:p-12 bg-[#110B07] overflow-hidden"
        style={{
          paddingTop: 'max(1.25rem, env(safe-area-inset-top))',
          paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))',
        }}
      >
        {/* Mobile Candlelit Cherchell Facade Backdrop */}
        <div
          aria-hidden="true"
          className="lg:hidden absolute inset-x-0 top-0 h-[50svh] overflow-hidden pointer-events-none select-none"
        >
          <motion.picture
            initial={prefersReduced ? false : { scale: 1.08, opacity: 0.6 }}
            animate={{ scale: 1.01, opacity: 1 }}
            transition={{ duration: 1.15, ease: EASE_APPLE }}
            className="block w-full h-full will-change-transform"
          >
            <source type="image/webp" srcSet="/images/facade-night-720.webp" />
            <img
              src="/images/facade-night.jpg"
              alt=""
              className="w-full h-full object-cover object-[56%_30%]"
            />
          </motion.picture>
          <div className="absolute inset-0 bg-gradient-to-b from-[#0E0906]/58 via-[#110B07]/45 to-[#110B07]" />
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#110B07] via-[#110B07]/90 to-transparent" />
        </div>

        {/* Mobile Architectural Hero Crest above Sign-In Sheet */}
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: EASE_APPLE }}
          className="lg:hidden relative z-10 w-full max-w-[410px] flex flex-col items-center text-center mb-6 pt-4 sm:pt-0 space-y-2.5"
        >
          <span
            dir="ltr"
            className="px-3 py-1 text-[10px] font-medium tracking-[0.06em] rounded-full border border-[#DAB45F]/35 bg-[#120C08]/72 backdrop-blur-xl text-[#EBD08A] tabular-nums"
          >
            Cherchell · 36.6064° N, 2.1876° E
          </span>
          <div className="pt-1">
            <BrandCrest size="lg" showWordmark={false} tone="light" />
          </div>
          <p className="font-display text-[1.4rem] leading-tight text-[#FCF8F0] drop-shadow-sm">
            La maison Césarée,{' '}
            <span className="italic text-[#EED492]">en toute clarté.</span>
          </p>
        </motion.div>

        {/* Ambient golden warmth behind card */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(218, 180, 95, 0.095) 0%, rgba(27, 20, 14, 0) 70%)',
          }}
        />

        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 16, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.65, ease: EASE_APPLE }}
          className="relative z-10 w-full max-w-[410px] p-6 sm:p-9 rounded-[26px] sm:rounded-2xl bg-[#1A130D]/92 border border-[#FAF4E8]/12 backdrop-blur-2xl shadow-[0_32px_90px_-24px_rgba(0,0,0,0.78),inset_0_1px_0_rgba(255,255,255,0.07)] space-y-6 sm:space-y-7"
        >
          <div className="space-y-1.5 sm:space-y-2.5 text-center lg:text-start">
            <p className="text-[10.5px] sm:text-[11px] font-medium tracking-[0.16em] uppercase text-[#DAB45F]">
              Espace privé
            </p>
            <h2 className="font-display text-[1.7rem] sm:text-[1.95rem] leading-tight text-[#FCF8F0]">
              Connexion PMS
            </h2>
            <p className="text-xs text-[#BEB09B] leading-relaxed">
              Identifiez-vous avec votre compte collaborateur Hôtel Césarée.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="adm-email"
                className="block text-[11.5px] font-medium text-[#DFD3BF]"
              >
                Adresse e-mail professionnelle
              </label>
              <input
                id="adm-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-3 sm:py-2.5 text-[16px] sm:text-sm bg-[#0F0A07]/90 text-[#FCF8F0] placeholder:text-[#7E7060] border border-[#FAF4E8]/14 focus:border-[#DAB45F] focus:ring-3 focus:ring-[#DAB45F]/20 rounded-xl outline-none transition-all"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="adm-pwd"
                className="block text-[11.5px] font-medium text-[#DFD3BF]"
              >
                Mot de passe
              </label>
              <div className="relative">
                <input
                  id="adm-pwd"
                  type={showPwd ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Saisissez votre mot de passe"
                  className="w-full ps-3.5 pe-12 py-3 sm:py-2.5 text-[16px] sm:text-sm bg-[#0F0A07]/90 text-[#FCF8F0] placeholder:text-[#7E7060] border border-[#FAF4E8]/14 focus:border-[#DAB45F] focus:ring-3 focus:ring-[#DAB45F]/20 rounded-xl outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Masquer' : 'Afficher'}
                  className="absolute end-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-lg text-[#BEB09B] hover:text-[#DAB45F] transition-colors cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {error && (
                <motion.div
                  initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -4, x: -4 }}
                  animate={{ opacity: 1, y: 0, x: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 24 }}
                  className="px-3.5 py-2.5 text-xs rounded-xl bg-[#883024]/30 border border-[#D47366]/45 text-[#FDECE9]"
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={loading}
              data-testid="admin-login-submit"
              className="w-full min-h-[48px] mt-1 py-3 px-5 rounded-xl text-sm font-semibold bg-gradient-to-b from-[#E8C779] to-[#CEA347] text-[#130D08] shadow-[0_12px_30px_-10px_rgba(218,180,95,0.52)] hover:brightness-105 active:scale-[0.985] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-55 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>Ouvrir le poste de direction</span>
            </button>
          </form>

          <div className="pt-4 sm:pt-5 border-t border-[#FAF4E8]/10 flex items-center justify-between text-[11.5px] text-[#B3A48F]">
            <button
              type="button"
              onClick={onBackToSite}
              className="py-1 inline-flex items-center gap-1.5 hover:text-[#EBD08A] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour au site</span>
            </button>
            <span className="text-[#8E806D]">Hôtel Césarée · PMS</span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
