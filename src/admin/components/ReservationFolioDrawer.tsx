import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { BedDouble, CalendarDays, Check, CreditCard, Loader2, Plus, Receipt, X } from 'lucide-react';
import { adminFetch } from '../api';

const fmtMoney = (n: number) => `${Math.round(Number(n || 0)).toLocaleString('fr-FR')} DZD`;

const STATUS_LABEL: Record<string, { label: string; dot: string; cls: string }> = {
  Pending: { label: 'En attente', dot: 'bg-amber-500', cls: 'bg-amber-500/15 text-amber-200 border-amber-400/30' },
  Confirmed: { label: 'Confirmée', dot: 'bg-emerald-400', cls: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/30' },
  'Checked In': { label: 'En séjour', dot: 'bg-[#DAB45F]', cls: 'bg-[#DAB45F]/20 text-[#EED492] border-[#DAB45F]/40' },
  'Checked Out': { label: 'Terminée', dot: 'bg-stone-300', cls: 'bg-white/10 text-stone-200 border-white/15' },
  Cancelled: { label: 'Annulée', dot: 'bg-rose-400', cls: 'bg-rose-500/15 text-rose-200 border-rose-400/30' },
};

function initialsOf(name?: string) {
  const parts = String(name || 'CL').trim().split(/\s+/).filter(Boolean);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : (parts[0] || 'CL').slice(0, 2).toUpperCase();
}

export function ReservationFolioDrawer({
  reservationId,
  onClose,
  onUpdated,
}: {
  reservationId: number | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const prefersReduced = useReducedMotion();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [chargeDesc, setChargeDesc] = useState('');
  const [chargeAmt, setChargeAmt] = useState('');
  const [payAmt, setPayAmt] = useState('');
  const [payMethod, setPayMethod] = useState('Cash');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)');
    const sync = () => setIsMobile(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const load = useCallback(async () => {
    if (!reservationId) return;
    setLoading(true);
    try {
      const res = await adminFetch(`/reservations/${reservationId}`);
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [reservationId]);

  useEffect(() => {
    setFeedback('');
    if (reservationId) void load();
    else setData(null);
  }, [reservationId, load]);

  useEffect(() => {
    if (!reservationId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reservationId, onClose]);

  const flash = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(''), 2600);
  };

  const r = data?.reservation;
  const charges: any[] = data?.charges || [];
  const balance = r ? Math.max(0, Number(r.total_amount || 0) - Number(r.paid_amount || 0)) : 0;
  const st = r
    ? STATUS_LABEL[r.status] || {
        label: r.status,
        dot: 'bg-stone-300',
        cls: 'bg-white/10 text-stone-200 border-white/15',
      }
    : null;

  const updateStatus = async (status: string) => {
    if (!r) return;
    setBusy(true);
    try {
      await adminFetch(`/reservations/${r.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await load();
      onUpdated();
      flash('Statut mis à jour');
    } finally {
      setBusy(false);
    }
  };

  const assignRoom = async (roomId: string) => {
    if (!r) return;
    setBusy(true);
    try {
      await adminFetch(`/reservations/${r.id}/room`, {
        method: 'PATCH',
        body: JSON.stringify({ room_id: roomId ? Number(roomId) : null }),
      });
      await load();
      onUpdated();
      flash('Chambre mise à jour');
    } finally {
      setBusy(false);
    }
  };

  const addCharge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!r || !chargeDesc || !chargeAmt) return;
    setBusy(true);
    try {
      await adminFetch(`/reservations/${r.id}/charges`, {
        method: 'POST',
        body: JSON.stringify({ description: chargeDesc, amount: Number(chargeAmt), category: 'Extra' }),
      });
      setChargeDesc('');
      setChargeAmt('');
      await load();
      onUpdated();
      flash('Extra ajouté au folio');
    } finally {
      setBusy(false);
    }
  };

  const addPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!r || !payAmt) return;
    setBusy(true);
    try {
      await adminFetch('/payments', {
        method: 'POST',
        body: JSON.stringify({
          reservation_id: r.id,
          amount: Number(payAmt),
          method: payMethod,
          type: 'Payment',
        }),
      });
      setPayAmt('');
      await load();
      onUpdated();
      flash('Paiement enregistré');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {reservationId && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-[90] flex items-end sm:items-stretch justify-end bg-[#0B0805]/52 backdrop-blur-sm sm:p-3"
          onClick={onClose}
        >
          <motion.aside
            role="dialog"
            aria-modal="true"
            aria-label="Folio Réservation"
            initial={prefersReduced ? { opacity: 1 } : isMobile ? { y: '100%' } : { x: '100%' }}
            animate={isMobile ? { y: 0 } : { x: 0 }}
            exit={prefersReduced ? { opacity: 0 } : isMobile ? { y: '100%' } : { x: '100%' }}
            transition={{ type: 'spring', stiffness: 390, damping: 36 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg bg-[#F5EFE6] border-t sm:border border-[#1F1812]/14 shadow-[0_32px_90px_-20px_rgba(11,8,5,0.52)] h-[92dvh] sm:h-full rounded-t-[28px] sm:rounded-2xl overflow-hidden flex flex-col"
          >
            {/* Obsidian Espresso Sheet Header */}
            <div className="px-4 sm:px-6 pt-2.5 pb-3.5 sm:py-4 bg-[#16100B] text-[#FAF4E8] border-b border-[#DAB45F]/20 space-y-2 sm:space-y-0 shrink-0">
              <div className="sm:hidden flex justify-center">
                <span className="w-10 h-1 rounded-full bg-[#FAF4E8]/28" aria-hidden="true" />
              </div>
              <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[10.5px] tracking-[0.14em] uppercase text-[#DAB45F]">
                  Dossier &amp; Folio
                </p>
                <div className="flex flex-wrap items-center gap-2 mt-0.5">
                  <h2 className="font-serif text-base sm:text-lg tabular-nums text-[#FCF8F0] truncate">
                    {r ? r.reference : 'Chargement…'}
                  </h2>
                  {st && (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10.5px] font-medium rounded-full border shrink-0 ${st.cls}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                      {st.label}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fermer"
                className="w-9 h-9 sm:w-auto sm:h-auto sm:p-1.5 flex items-center justify-center rounded-xl sm:rounded-lg bg-[#FAF4E8]/[0.06] sm:bg-transparent text-[#C2B39E] hover:text-white hover:bg-[#FAF4E8]/[0.08] transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-4 text-xs">
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    className="px-3.5 py-2 rounded-xl bg-[#1B140E] text-[#EED492] inline-flex items-center gap-2 text-[11.5px] font-medium shadow-md"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {feedback}
                  </motion.div>
                )}
              </AnimatePresence>

              {loading || !r ? (
                <div className="py-20 flex flex-col items-center justify-center gap-2.5 text-[#7A6B5C]">
                  <Loader2 className="w-5 h-5 animate-spin text-[#946D26]" />
                  <span>Chargement du folio…</span>
                </div>
              ) : (
                <>
                  {/* Guest & Room Card */}
                  <div className="cs-adm-card p-5 space-y-4">
                    <div className="flex items-center gap-3">
                      <div className="w-11 h-11 rounded-full bg-[#1B140E] text-[#EED492] border border-[#DAB45F]/40 flex items-center justify-center font-semibold text-xs shrink-0">
                        {initialsOf(r.guest_name)}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-[15px] text-[#1F1812] truncate">
                          {r.guest_name}
                        </p>
                        <p className="text-[#726354] truncate mt-0.5">
                          {r.guest_email || '—'}
                          {r.guest_phone ? ` · ${r.guest_phone}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#F6F0E6]/80 border border-[#1F1812]/[0.06]">
                      <div>
                        <p className="text-[10.5px] text-[#857666]">Catégorie</p>
                        <p className="font-medium text-[#1F1812] mt-0.5">{r.room_type_name}</p>
                      </div>
                      <div>
                        <p className="text-[10.5px] text-[#857666] inline-flex items-center gap-1">
                          <CalendarDays className="w-3 h-3 text-[#946D26]" />
                          Séjour
                        </p>
                        <p className="font-medium tabular-nums text-[#1F1812] mt-0.5">
                          {r.check_in} → {r.check_out} ({r.nights}n)
                        </p>
                      </div>
                    </div>

                    {r.special_requests && (
                      <p className="px-3.5 py-2.5 rounded-xl bg-[#FBF5E8] text-[#4E4134] border border-[#DAB45F]/35 leading-relaxed">
                        <span className="font-semibold text-[#946D26]">Note client :</span>{' '}
                        {r.special_requests}
                      </p>
                    )}

                    {/* Room Assignment */}
                    <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
                      <span className="inline-flex items-center gap-2 font-medium text-[#4E4134]">
                        <BedDouble className="w-4 h-4 text-[#946D26]" />
                        Chambre assignée
                      </span>
                      <select
                        disabled={busy}
                        value={r.room_id || ''}
                        onChange={(e) => void assignRoom(e.target.value)}
                        className="w-full sm:w-auto px-3 py-2.5 sm:py-2 text-[16px] sm:text-xs rounded-xl border border-[#1F1812]/14 bg-[#FFFDF9] text-[#1F1812] focus:border-[#946D26] outline-none"
                      >
                        <option value="">Non assignée</option>
                        {r.room_id && r.room_number && (
                          <option value={r.room_id}>Ch. {r.room_number} (actuelle)</option>
                        )}
                        {(data.availableRooms || [])
                          .filter((rm: any) => rm.id !== r.room_id)
                          .map((rm: any) => (
                            <option key={rm.id} value={rm.id}>
                              Ch. {rm.room_number} · Étage {rm.floor}
                            </option>
                          ))}
                      </select>
                    </div>
                  </div>

                  {/* Financial Folio Card */}
                  <div className="cs-adm-card p-5 space-y-4">
                    <p className="font-serif text-[15px] text-[#1F1812] flex items-center gap-2">
                      <Receipt className="w-4 h-4 text-[#946D26]" />
                      Détail financier
                    </p>
                    <dl className="divide-y divide-[#1F1812]/[0.06] tabular-nums">
                      <div className="py-2 flex justify-between">
                        <dt className="text-[#6E5F4F]">Hébergement</dt>
                        <dd className="font-medium text-[#1F1812]">{fmtMoney(r.room_subtotal)}</dd>
                      </div>
                      {r.discount_amount > 0 && (
                        <div className="py-2 flex justify-between text-[#946D26]">
                          <dt>Remise ({r.promo_code})</dt>
                          <dd>−{fmtMoney(r.discount_amount)}</dd>
                        </div>
                      )}
                      {r.extra_charges > 0 && (
                        <div className="py-2 flex justify-between">
                          <dt className="text-[#6E5F4F]">Extras &amp; consommations</dt>
                          <dd className="font-medium">{fmtMoney(r.extra_charges)}</dd>
                        </div>
                      )}
                      <div className="py-2 flex justify-between">
                        <dt className="text-[#6E5F4F]">TVA</dt>
                        <dd className="text-[#1F1812]">{fmtMoney(r.tax_amount)}</dd>
                      </div>
                      <div className="py-2.5 flex justify-between font-semibold text-sm text-[#1F1812]">
                        <dt>Total TTC</dt>
                        <dd>{fmtMoney(r.total_amount)}</dd>
                      </div>
                      <div className="py-2 flex justify-between text-[#1E6F50]">
                        <dt>Encaissé</dt>
                        <dd className="font-medium">{fmtMoney(r.paid_amount)}</dd>
                      </div>
                      <div className="py-2.5 flex justify-between items-baseline">
                        <dt className="font-semibold text-[#1F1812]">Solde restant</dt>
                        <dd
                          className={`font-serif text-lg ${
                            balance > 0 ? 'text-[#883024]' : 'text-[#1E6F50]'
                          }`}
                        >
                          {fmtMoney(balance)}
                        </dd>
                      </div>
                    </dl>

                    {charges.length > 0 && (
                      <div className="p-3 rounded-xl bg-[#F6F0E6]/70 space-y-1.5">
                        <p className="text-[10.5px] font-semibold uppercase tracking-wider text-[#857666]">
                          Extras ajoutés
                        </p>
                        {charges.map((c: any) => (
                          <div key={c.id} className="flex justify-between text-[11.5px] tabular-nums">
                            <span className="text-[#3E3329]">{c.description}</span>
                            <span className="font-medium text-[#1F1812]">{fmtMoney(c.amount)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Add Extra Folio Charge */}
                    <form onSubmit={addCharge} className="pt-2.5 border-t border-[#1F1812]/[0.07] grid grid-cols-2 sm:flex gap-2">
                      <input
                        type="text"
                        required
                        value={chargeDesc}
                        onChange={(e) => setChargeDesc(e.target.value)}
                        placeholder="Ajouter un extra (café, pressing…)"
                        className="col-span-2 sm:flex-1 min-w-0 px-3 py-2.5 sm:py-2 text-[16px] sm:text-xs rounded-xl border border-[#1F1812]/12 bg-[#FFFDF9]"
                      />
                      <input
                        type="number"
                        required
                        min={1}
                        value={chargeAmt}
                        onChange={(e) => setChargeAmt(e.target.value)}
                        placeholder="DZD"
                        className="w-full sm:w-22 px-3 sm:px-2.5 py-2.5 sm:py-2 text-[16px] sm:text-xs rounded-xl border border-[#1F1812]/12 bg-[#FFFDF9] tabular-nums"
                      />
                      <button
                        type="submit"
                        disabled={busy}
                        className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 rounded-xl bg-[#1B140E] hover:bg-[#2A2017] text-[#FAF4E8] font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5 text-[#DAB45F]" />
                        Extra
                      </button>
                    </form>

                    {/* Quick Payment Entry */}
                    {balance > 0 && (
                      <form onSubmit={addPayment} className="grid grid-cols-2 sm:flex gap-2">
                        <input
                          type="number"
                          required
                          min={1}
                          value={payAmt}
                          onChange={(e) => setPayAmt(e.target.value)}
                          placeholder={`Encaisser (ex. ${Math.round(balance)})`}
                          className="col-span-2 sm:flex-1 min-w-0 px-3 py-2.5 sm:py-2 text-[16px] sm:text-xs rounded-xl border border-[#1F1812]/12 bg-[#FFFDF9] tabular-nums"
                        />
                        <select
                          value={payMethod}
                          onChange={(e) => setPayMethod(e.target.value)}
                          className="w-full sm:w-auto px-2.5 py-2.5 sm:py-2 text-[16px] sm:text-xs rounded-xl border border-[#1F1812]/12 bg-[#FFFDF9]"
                        >
                          <option value="Cash">Espèces</option>
                          <option value="CIB / EDAHABIA">CIB</option>
                          <option value="Virement">Virement</option>
                        </select>
                        <button
                          type="submit"
                          disabled={busy}
                          className="w-full sm:w-auto px-3.5 py-2.5 sm:py-2 rounded-xl bg-gradient-to-b from-[#E8C779] to-[#CEA347] text-[#130D08] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:brightness-105 transition-all"
                        >
                          <CreditCard className="w-3.5 h-3.5" />
                          Payer
                        </button>
                      </form>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Sticky Bottom Action Bar */}
            {!loading && r && (
              <div
                className="px-4 sm:px-6 py-3.5 sm:py-4 bg-[#FFFDF9] border-t border-[#1F1812]/[0.08] flex flex-wrap gap-2.5 text-xs shrink-0"
                style={{ paddingBottom: 'max(0.95rem, env(safe-area-inset-bottom))' }}
              >
                {r.status === 'Pending' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('Confirmed')}
                    className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1E6F50] hover:bg-[#175940] text-white font-semibold transition-colors cursor-pointer"
                  >
                    Confirmer la réservation
                  </button>
                )}
                {r.status === 'Confirmed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('Checked In')}
                    className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#1B140E] hover:bg-[#2A2017] text-[#EED492] font-semibold transition-colors cursor-pointer"
                  >
                    Effectuer le Check-In
                  </button>
                )}
                {r.status === 'Checked In' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('Checked Out')}
                    className="flex-1 min-h-[44px] py-2.5 px-4 rounded-xl bg-gradient-to-b from-[#E8C779] to-[#CEA347] text-[#130D08] font-semibold transition-all cursor-pointer"
                  >
                    Effectuer le Check-Out
                  </button>
                )}
                {r.status !== 'Cancelled' && r.status !== 'Checked Out' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('Cancelled')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-[#883024]/30 text-[#883024] hover:bg-[#FDF3F1] font-medium transition-colors cursor-pointer"
                  >
                    Annuler
                  </button>
                )}
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
