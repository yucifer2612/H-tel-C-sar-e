import React, { useCallback, useEffect, useState } from 'react';
import { BedDouble, CreditCard, Loader2, Plus, Receipt, User, X } from 'lucide-react';
import { adminFetch } from '../api';

const fmtMoney = (n: number) => `${Math.round(Number(n || 0)).toLocaleString('fr-FR')} DZD`;

export function ReservationFolioDrawer({
  reservationId,
  onClose,
  onUpdated,
}: {
  reservationId: number | null;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [chargeDesc, setChargeDesc] = useState('');
  const [chargeAmt, setChargeAmt] = useState('');
  const [payAmt, setPayAmt] = useState('');
  const [payMethod, setPayMethod] = useState('Cash');
  const [busy, setBusy] = useState(false);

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
    if (reservationId) void load();
    else setData(null);
  }, [reservationId, load]);

  if (!reservationId) return null;

  const r = data?.reservation;
  const balance = r ? Math.max(0, Number(r.total_amount || 0) - Number(r.paid_amount || 0)) : 0;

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
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex justify-end bg-[#0C1410]/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-label="Folio Réservation"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#FCFBF7] border-s border-[#DCD3C2] shadow-2xl h-full flex flex-col"
      >
        <div className="px-6 py-4 bg-[#18271F] text-[#F6F2EA] border-b border-[#D9B66B]/25 flex items-center justify-between">
          <div>
            <p className="text-[11px] text-[#D9B66B]">Dossier &amp; Folio Client</p>
            <h2 className="font-serif text-lg tabular-nums">{r ? r.reference : 'Chargement…'}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 text-[#C9C1B3] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs">
          {loading || !r ? (
            <div className="py-16 flex items-center justify-center gap-2 text-stone-500">
              <Loader2 className="w-4 h-4 animate-spin text-[#9F7C38]" />
              Chargement du folio…
            </div>
          ) : (
            <>
              {/* Guest & Stay Summary */}
              <div className="p-4 bg-white border border-[#E5DED0] space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 bg-[#18271F] text-[#D9B66B] flex items-center justify-center rounded-[2px]">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="font-semibold text-sm text-[#161513]">{r.guest_name}</p>
                      <p className="text-stone-500">
                        {r.guest_email} {r.guest_phone ? `· ${r.guest_phone}` : ''}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 text-[11px] font-semibold bg-[#18271F] text-[#D9B66B]">
                    {r.status}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-3 border-t border-[#F0E9DC]">
                  <div>
                    <p className="text-stone-400">Catégorie</p>
                    <p className="font-medium text-[#161513]">{r.room_type_name}</p>
                  </div>
                  <div>
                    <p className="text-stone-400">Séjour</p>
                    <p className="font-medium tabular-nums">
                      {r.check_in} → {r.check_out} ({r.nights}n)
                    </p>
                  </div>
                </div>

                {r.special_requests && (
                  <p className="p-2.5 bg-[#F6F2EA] text-stone-700 border-s-2 border-[#9F7C38]">
                    Note client : {r.special_requests}
                  </p>
                )}

                {/* Room Assignment */}
                <div className="pt-3 border-t border-[#F0E9DC] flex items-center justify-between gap-3">
                  <span className="inline-flex items-center gap-1.5 font-medium text-stone-600">
                    <BedDouble className="w-3.5 h-3.5 text-[#9F7C38]" />
                    Chambre assignée
                  </span>
                  <select
                    disabled={busy}
                    value={r.room_id || ''}
                    onChange={(e) => void assignRoom(e.target.value)}
                    className="px-2.5 py-1.5 border border-[#DCD3C2] bg-[#FCFBF7] rounded-[2px]"
                  >
                    <option value="">Non assignée</option>
                    {r.room_id && r.room_number && (
                      <option value={r.room_id}>Ch. {r.room_number} (actuelle)</option>
                    )}
                    {(data.availableRooms || [])
                      .filter((rm: any) => rm.id !== r.room_id)
                      .map((rm: any) => (
                        <option key={rm.id} value={rm.id}>
                          Ch. {rm.room_number} (Étage {rm.floor})
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              {/* Financial Folio */}
              <div className="p-4 bg-white border border-[#E5DED0] space-y-3">
                <p className="font-serif text-sm text-[#161513] flex items-center gap-2">
                  <Receipt className="w-4 h-4 text-[#9F7C38]" />
                  Détail financier
                </p>
                <dl className="divide-y divide-[#F0E9DC] tabular-nums">
                  <div className="py-1.5 flex justify-between">
                    <dt className="text-stone-500">Hébergement</dt>
                    <dd>{fmtMoney(r.room_subtotal)}</dd>
                  </div>
                  {r.discount_amount > 0 && (
                    <div className="py-1.5 flex justify-between text-[#9F7C38]">
                      <dt>Remise ({r.promo_code})</dt>
                      <dd>−{fmtMoney(r.discount_amount)}</dd>
                    </div>
                  )}
                  {r.extra_charges > 0 && (
                    <div className="py-1.5 flex justify-between">
                      <dt className="text-stone-500">Extras &amp; consommations</dt>
                      <dd>{fmtMoney(r.extra_charges)}</dd>
                    </div>
                  )}
                  <div className="py-1.5 flex justify-between">
                    <dt className="text-stone-500">TVA</dt>
                    <dd>{fmtMoney(r.tax_amount)}</dd>
                  </div>
                  <div className="py-2 flex justify-between font-semibold text-sm">
                    <dt>Total TTC</dt>
                    <dd>{fmtMoney(r.total_amount)}</dd>
                  </div>
                  <div className="py-1.5 flex justify-between text-emerald-800">
                    <dt>Encaissé ({r.payment_status})</dt>
                    <dd>{fmtMoney(r.paid_amount)}</dd>
                  </div>
                  <div className="py-2 flex justify-between font-bold text-[#7A2B29]">
                    <dt>Solde restant</dt>
                    <dd>{fmtMoney(balance)}</dd>
                  </div>
                </dl>

                {/* Add Extra Folio Charge */}
                <form onSubmit={addCharge} className="pt-3 border-t border-[#F0E9DC] flex gap-2">
                  <input
                    type="text"
                    required
                    value={chargeDesc}
                    onChange={(e) => setChargeDesc(e.target.value)}
                    placeholder="Extra (Restaurant, café, pressing…)"
                    className="flex-1 px-2.5 py-1.5 border border-[#DCD3C2] rounded-[2px]"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    value={chargeAmt}
                    onChange={(e) => setChargeAmt(e.target.value)}
                    placeholder="DZD"
                    className="w-24 px-2.5 py-1.5 border border-[#DCD3C2] rounded-[2px] tabular-nums"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-3 py-1.5 bg-[#18271F] text-[#F6F2EA] rounded-[2px] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Extra
                  </button>
                </form>

                {/* Quick Payment Entry */}
                {balance > 0 && (
                  <form onSubmit={addPayment} className="pt-2 flex gap-2">
                    <input
                      type="number"
                      required
                      min={1}
                      value={payAmt}
                      onChange={(e) => setPayAmt(e.target.value)}
                      placeholder={`Encaisser (ex. ${Math.round(balance)})`}
                      className="flex-1 px-2.5 py-1.5 border border-[#DCD3C2] rounded-[2px] tabular-nums"
                    />
                    <select
                      value={payMethod}
                      onChange={(e) => setPayMethod(e.target.value)}
                      className="px-2 py-1.5 border border-[#DCD3C2] rounded-[2px]"
                    >
                      <option value="Cash">Espèces</option>
                      <option value="CIB / EDAHABIA">CIB</option>
                      <option value="Virement">Virement</option>
                    </select>
                    <button
                      type="submit"
                      disabled={busy}
                      className="px-3 py-1.5 bg-[#9F7C38] text-white rounded-[2px] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CreditCard className="w-3 h-3" />
                      Payer
                    </button>
                  </form>
                )}
              </div>

              {/* Quick Lifecycle Actions */}
              <div className="flex flex-wrap gap-2">
                {r.status === 'Pending' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('Confirmed')}
                    className="flex-1 py-2.5 bg-emerald-800 text-white font-medium rounded-[2px] cursor-pointer"
                  >
                    Confirmer la réservation
                  </button>
                )}
                {r.status === 'Confirmed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('Checked In')}
                    className="flex-1 py-2.5 bg-[#18271F] text-[#D9B66B] font-medium rounded-[2px] cursor-pointer"
                  >
                    Effectuer le Check-In
                  </button>
                )}
                {r.status === 'Checked In' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('Checked Out')}
                    className="flex-1 py-2.5 bg-[#7A2B29] text-white font-medium rounded-[2px] cursor-pointer"
                  >
                    Effectuer le Check-Out
                  </button>
                )}
                {r.status !== 'Cancelled' && r.status !== 'Checked Out' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void updateStatus('Cancelled')}
                    className="px-4 py-2.5 border border-red-300 text-red-700 rounded-[2px] cursor-pointer"
                  >
                    Annuler
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
