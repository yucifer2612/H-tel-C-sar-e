import React, { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck } from 'lucide-react';
import { BrandCrest } from '../components/BrandCrest';
import { adminFetch, type AdminStaffUser } from './api';

export function AdminLogin({
  onLoggedIn,
  onBackToSite,
}: {
  onLoggedIn: (user: AdminStaffUser) => void;
  onBackToSite: () => void;
}) {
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
    <div dir="ltr" className="min-h-screen bg-[#0F1914] text-[#F6F2EA] grid grid-cols-1 lg:grid-cols-12">
      {/* Left Architectural Showcase Panel */}
      <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden flex-col justify-between p-12 border-e border-[#D9B66B]/20">
        <img
          src="/images/facade-night.jpg"
          alt="Hôtel Césarée Cherchell"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#0C1510]/94 via-[#14221B]/72 to-[#0F1914]/40" />

        <div className="relative z-10 flex items-center justify-between">
          <BrandCrest size="md" showWordmark tone="light" />
          <span className="px-3 py-1 text-[11px] border border-[#D9B66B]/35 bg-[#0F1914]/65 backdrop-blur-sm text-[#D9B66B]">
            Cherchell · 36.6064° N, 2.1876° E
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-5">
          <p className="text-xs font-medium text-[#D9B66B]">Suite de Gestion Hôtelière &amp; PMS</p>
          <h1 className="font-display text-4xl xl:text-5xl leading-[1.12] text-[#F6F2EA]">
            L’excellence opérationnelle au service d’une demeure historique.
          </h1>
          <p className="text-sm text-[#D4CEC2] leading-relaxed">
            Pilotage en temps réel de l’occupation, des arrivées et départs, du planning physique des chambres, de la gouvernante, de la table, des événements et du CMS multilingue.
          </p>
          <div className="pt-3 flex items-center gap-6 text-xs text-[#C9C1B3]">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#D9B66B]" />
              Sessions signées &amp; RBAC
            </span>
            <span>Journal d’audit immuable</span>
            <span>Base persistante</span>
          </div>
        </div>
      </div>

      {/* Right Executive Sign-in Panel */}
      <div className="lg:col-span-5 flex flex-col justify-center items-center p-6 sm:p-12 bg-[#14211A]">
        <div className="w-full max-w-md space-y-8">
          <div className="space-y-3 text-center lg:text-start">
            <div className="lg:hidden flex justify-center mb-4">
              <BrandCrest size="lg" showWordmark={false} />
            </div>
            <p className="text-xs font-medium text-[#D9B66B]">Accès Collaborateurs &amp; Direction</p>
            <h2 className="font-display text-3xl text-[#F6F2EA]">Connexion PMS</h2>
            <p className="text-xs text-[#B8B0A3]">
              Veuillez vous authentifier avec votre compte personnel Hôtel Césarée.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="adm-email" className="block text-xs font-medium text-[#D4CEC2] mb-1.5">
                Adresse e-mail professionnelle
              </label>
              <input
                id="adm-email"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-4 py-3 text-sm bg-[#0D1611] text-[#F6F2EA] border border-[#F6F2EA]/18 focus:border-[#D9B66B] rounded-[2px]"
              />
            </div>

            <div>
              <label htmlFor="adm-pwd" className="block text-xs font-medium text-[#D4CEC2] mb-1.5">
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
                  placeholder="Saisissez votre mot de passe…"
                  className="w-full ps-4 pe-11 py-3 text-sm bg-[#0D1611] text-[#F6F2EA] border border-[#F6F2EA]/18 focus:border-[#D9B66B] rounded-[2px]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Masquer' : 'Afficher'}
                  className="absolute end-3 top-1/2 -translate-y-1/2 text-[#C9C1B3] hover:text-[#D9B66B] cursor-pointer"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="p-3.5 text-xs bg-[#7A2B29]/35 border border-[#BA5350] text-[#F6F2EA]">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              data-testid="admin-login-submit"
              className="w-full cs-btn-brass py-3.5"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
              <span>Ouvrir le poste de direction</span>
            </button>
          </form>

          <div className="pt-6 border-t border-[#F6F2EA]/12 flex items-center justify-between text-xs text-[#B8B0A3]">
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 hover:text-[#D9B66B] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour au site public</span>
            </button>
            <span>Hôtel Césarée · PMS v2</span>
          </div>
        </div>
      </div>
    </div>
  );
}
