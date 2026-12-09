import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bot,
  CalendarCheck,
  FileText,
  Images,
  Mail,
  Plus,
  Save,
  Settings,
  Star,
  Tag,
  Trash2,
  Upload,
  UserCog,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { adminFetch } from '../api';
import { addDaysIso, getTodayIso } from '../../lib/booking';

const fmtMoney = (n: number) => `${Math.round(Number(n || 0)).toLocaleString('fr-FR')} DZD`;

// =========================================================================
// 7. RESTAURANT, SALON DE THÉ & EVENTS MANAGEMENT
// =========================================================================
export function DiningEventsModule() {
  const [dining, setDining] = useState<any[]>([]);
  const [spaces, setSpaces] = useState<any[]>([]);
  const [eventInquiries, setEventInquiries] = useState<any[]>([]);
  const [notice, setNotice] = useState('');
  const [menuDrafts, setMenuDrafts] = useState<Record<string, { cat: string; item: string; price: string }>>({});

  const load = useCallback(async () => {
    const [svc, ev] = await Promise.all([adminFetch('/services'), adminFetch('/events')]);
    setDining(svc.diningVenues || []);
    setSpaces(ev.spaces || []);
    setEventInquiries(ev.inquiries || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveDining = async (d: any, patch: Record<string, any>) => {
    await adminFetch(`/dining/${d.id}`, { method: 'PUT', body: JSON.stringify(patch) });
    setNotice(`${d.name_fr} mis à jour.`);
    void load();
  };

  const addMenuItem = async (d: any) => {
    const draft = menuDrafts[d.id] || { cat: '', item: '', price: '' };
    if (!draft.cat.trim() || !draft.item.trim()) return;
    let cats: any[] = [];
    try {
      cats = JSON.parse(d.menu_categories_json || '[]');
    } catch {
      cats = [];
    }
    const existingCat = cats.find(
      (c) => (c.title?.fr || '').toLowerCase() === draft.cat.trim().toLowerCase()
    );
    const newItem = {
      name: { fr: draft.item.trim(), en: draft.item.trim(), ar: draft.item.trim() },
      priceDzd: draft.price ? Number(draft.price) : null,
    };
    if (existingCat) {
      existingCat.items = [...(existingCat.items || []), newItem];
    } else {
      cats.push({
        id: `cat-${Date.now()}`,
        title: { fr: draft.cat.trim(), en: draft.cat.trim(), ar: draft.cat.trim() },
        description: { fr: '', en: '', ar: '' },
        items: [newItem],
      });
    }
    await saveDining(d, { menu_categories_json: JSON.stringify(cats) });
    setMenuDrafts((prev) => ({ ...prev, [d.id]: { cat: draft.cat, item: '', price: '' } }));
  };

  const removeMenuItem = async (d: any, catId: string, itemIdx: number) => {
    let cats: any[] = [];
    try {
      cats = JSON.parse(d.menu_categories_json || '[]');
    } catch {
      cats = [];
    }
    cats = cats
      .map((c) =>
        c.id === catId ? { ...c, items: (c.items || []).filter((_: any, i: number) => i !== itemIdx) } : c
      )
      .filter((c) => (c.items || []).length > 0);
    await saveDining(d, { menu_categories_json: JSON.stringify(cats) });
  };

  const saveSpace = async (s: any, patch: Record<string, any>) => {
    await adminFetch(`/events/spaces/${s.id}`, { method: 'PUT', body: JSON.stringify(patch) });
    setNotice(`${s.name_fr} mis à jour.`);
    void load();
  };

  const updateEventInquiryStatus = async (id: number, status: string) => {
    await adminFetch(`/events/inquiries/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) });
    void load();
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-serif text-[1.35rem] sm:text-2xl text-[#1F1812] flex items-center gap-2">
          <UtensilsCrossed className="w-5 h-5 text-[#946D26] shrink-0" />
          <span>Restauration, Café &amp; Événements</span>
        </h1>
        {notice && <span className="text-xs text-[#946D26] font-medium">{notice}</span>}
      </div>

      {/* Dining Venues */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4">
        {dining.map((d) => (
          <div key={d.id} className="p-4 sm:p-5 border border-[#1F1812]/[0.08] bg-white space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-base text-[#1F1812]">{d.name_fr}</h2>
              <button
                type="button"
                onClick={() => void saveDining(d, { hours_confirmed: d.hours_confirmed ? 0 : 1 })}
                className={`px-2.5 py-1 border rounded-full whitespace-nowrap shrink-0 font-medium cursor-pointer ${
                  d.hours_confirmed
                    ? 'bg-[#EEF7F3] border-[#C2E2D4] text-[#175940]'
                    : 'bg-[#FEF7E6] border-[#EED397] text-[#8A5A0A]'
                }`}
              >
                {d.hours_confirmed ? 'Horaires validés ✓' : 'Horaires à confirmer'}
              </button>
            </div>
            <div>
              <label className="block text-[11px] text-stone-500 mb-1">Horaires d’ouverture (FR)</label>
              <input
                type="text"
                defaultValue={d.hours_fr}
                onBlur={(e) => void saveDining(d, { hours_fr: e.target.value })}
                className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-stone-500 mb-1">Note carte / menu (FR)</label>
              <textarea
                rows={2}
                defaultValue={d.menu_note_fr}
                onBlur={(e) => void saveDining(d, { menu_note_fr: e.target.value })}
                className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
              />
            </div>

            {/* Visual Menu Builder (Published Live to /dining) */}
            <div className="pt-3 border-t border-[#EFE9DE] space-y-2.5">
              <p className="font-semibold text-[#1F1812]">Carte &amp; Plats publiés (CMS)</p>
              {(() => {
                let cats: any[] = [];
                try {
                  cats = JSON.parse(d.menu_categories_json || '[]');
                } catch {
                  cats = [];
                }
                return cats.length > 0 ? (
                  <div className="space-y-2">
                    {cats.map((c: any) => (
                      <div key={c.id} className="p-2.5 bg-[#FBF7F0] border border-[#1F1812]/[0.08] space-y-1">
                        <p className="font-serif text-xs text-[#946D26]">{c.title?.fr}</p>
                        {(c.items || []).map((it: any, i: number) => (
                          <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
                            <span>
                              {it.name?.fr} {it.priceDzd ? `— ${fmtMoney(it.priceDzd)}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => void removeMenuItem(d, c.id, i)}
                              className="text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-stone-400">Aucun plat publié pour l’instant.</p>
                );
              })()}

              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_104px_auto] gap-2">
                <input
                  type="text"
                  placeholder="Catégorie"
                  value={menuDrafts[d.id]?.cat || ''}
                  onChange={(e) =>
                    setMenuDrafts((p) => ({
                      ...p,
                      [d.id]: { ...(p[d.id] || { cat: '', item: '', price: '' }), cat: e.target.value },
                    }))
                  }
                  className="px-2.5 py-1.5 border border-[#DCD4C6] rounded-[2px] min-w-0"
                />
                <input
                  type="text"
                  placeholder="Plat / Boisson"
                  value={menuDrafts[d.id]?.item || ''}
                  onChange={(e) =>
                    setMenuDrafts((p) => ({
                      ...p,
                      [d.id]: { ...(p[d.id] || { cat: '', item: '', price: '' }), item: e.target.value },
                    }))
                  }
                  className="px-2.5 py-1.5 border border-[#DCD4C6] rounded-[2px] min-w-0"
                />
                <input
                  type="number"
                  placeholder="Prix DZD"
                  value={menuDrafts[d.id]?.price || ''}
                  onChange={(e) =>
                    setMenuDrafts((p) => ({
                      ...p,
                      [d.id]: { ...(p[d.id] || { cat: '', item: '', price: '' }), price: e.target.value },
                    }))
                  }
                  className="px-2.5 py-1.5 border border-[#DCD4C6] rounded-[2px] min-w-0"
                />
                <button
                  type="button"
                  onClick={() => void addMenuItem(d)}
                  className="px-3.5 py-1.5 bg-[#1B140E] text-[#DAB45F] rounded-[2px] whitespace-nowrap cursor-pointer"
                >
                  + Ajouter
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Event Spaces */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 sm:gap-4">
        {spaces.map((sp) => (
          <div key={sp.id} className="p-4 sm:p-5 border border-[#1F1812]/[0.08] bg-white space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-serif text-base text-[#1F1812]">{sp.name_fr}</h2>
              <button
                type="button"
                onClick={() => void saveSpace(sp, { capacity_confirmed: sp.capacity_confirmed ? 0 : 1 })}
                className={`px-2.5 py-1 border rounded-full whitespace-nowrap shrink-0 cursor-pointer ${
                  sp.capacity_confirmed
                    ? 'bg-[#EEF7F3] border-[#C2E2D4] text-[#175940] font-medium'
                    : 'bg-[#FEF7E6] border-[#EED397] text-[#8A5A0A] font-medium'
                }`}
              >
                {sp.capacity_confirmed ? 'Capacité validée ✓' : 'Capacité à confirmer'}
              </button>
            </div>
            <div>
              <label className="block text-[11px] text-stone-500 mb-1">Note de capacité &amp; dispositions (FR)</label>
              <textarea
                rows={2}
                defaultValue={sp.capacity_note_fr}
                onBlur={(e) => void saveSpace(sp, { capacity_note_fr: e.target.value })}
                className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
              />
            </div>
          </div>
        ))}
      </div>

      {/* Event Inquiries Desk */}
      <div className="border border-[#1F1812]/[0.08] bg-white overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-[#1F1812]/[0.08] flex items-center gap-2">
          <CalendarCheck className="w-4 h-4 text-[#946D26] shrink-0" />
          <h2 className="font-serif text-[15px] sm:text-base text-[#1F1812]">
            Demandes d’événements ({eventInquiries.length})
          </h2>
        </div>

        {/* Mobile Event Inquiry Cards */}
        <div className="md:hidden divide-y divide-[#EFE9DE] text-xs">
          {eventInquiries.map((ev) => (
            <div key={ev.id} className="p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-semibold text-[#1F1812] truncate">{ev.contact_name}</p>
                  <p className="text-[11px] text-stone-500 truncate">{ev.reference} · {ev.organization || ev.email}</p>
                </div>
                <select
                  value={ev.status}
                  onChange={(e) => void updateEventInquiryStatus(ev.id, e.target.value)}
                  className="px-2.5 py-1 border border-[#DCD4C6] rounded-xl text-xs shrink-0"
                >
                  <option value="New">Nouveau</option>
                  <option value="In Review">En étude</option>
                  <option value="Quoted">Devis envoyé</option>
                  <option value="Confirmed">Confirmé</option>
                  <option value="Closed">Clôturé</option>
                </select>
              </div>
              <p className="text-[#3E3329] font-medium">
                {ev.event_type} · <span className="tabular-nums text-stone-500 font-normal">{ev.event_date || 'À définir'} (~{ev.estimated_guests} pers.)</span>
              </p>
              {ev.details && <p className="text-[11px] text-stone-500 leading-relaxed">{ev.details}</p>}
            </div>
          ))}
          {eventInquiries.length === 0 && (
            <p className="py-8 px-4 text-center text-stone-400">
              Aucune demande d’événement reçue pour le moment.
            </p>
          )}
        </div>

        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F7F4EE] border-b border-[#1F1812]/[0.08] text-stone-600">
              <tr>
                <th className="py-2.5 px-4 text-start">Réf.</th>
                <th className="py-2.5 px-4 text-start">Contact / Organisation</th>
                <th className="py-2.5 px-4 text-start">Événement</th>
                <th className="py-2.5 px-4 text-start">Date &amp; Invités</th>
                <th className="py-2.5 px-4 text-start">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DE]">
              {eventInquiries.map((ev) => (
                <tr key={ev.id}>
                  <td className="py-2.5 px-4 font-medium tabular-nums">{ev.reference}</td>
                  <td className="py-2.5 px-4">
                    <p className="font-medium">{ev.contact_name}</p>
                    <p className="text-stone-500">{ev.organization || ev.email}</p>
                  </td>
                  <td className="py-2.5 px-4">
                    <p>{ev.event_type}</p>
                    <p className="text-[11px] text-stone-500 line-clamp-1">{ev.details}</p>
                  </td>
                  <td className="py-2.5 px-4 tabular-nums">
                    {ev.event_date || 'À définir'} · ~{ev.estimated_guests} pers.
                  </td>
                  <td className="py-2.5 px-4">
                    <select
                      value={ev.status}
                      onChange={(e) => void updateEventInquiryStatus(ev.id, e.target.value)}
                      className="px-2 py-1 border border-[#DCD4C6] rounded-[2px]"
                    >
                      <option value="New">Nouveau</option>
                      <option value="In Review">En étude</option>
                      <option value="Quoted">Devis envoyé</option>
                      <option value="Confirmed">Confirmé</option>
                      <option value="Closed">Clôturé</option>
                    </select>
                  </td>
                </tr>
              ))}
              {eventInquiries.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-6 text-center text-stone-400">
                    Aucune demande d’événement reçue pour le moment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 8. PROMOTIONS & GUEST REVIEWS MODERATION
// =========================================================================
export function PromosReviewsModule() {
  const [promos, setPromos] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const today = getTodayIso();
  const [form, setForm] = useState({
    code: '',
    title_fr: '',
    discount_value: 10,
    min_nights: 2,
    start_date: today,
    end_date: addDaysIso(today, 180),
  });

  const load = useCallback(async () => {
    const [p, r] = await Promise.all([adminFetch('/promotions'), adminFetch('/reviews')]);
    setPromos(p.promotions || []);
    setReviews(r.reviews || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const addPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminFetch('/promotions', { method: 'POST', body: JSON.stringify(form) });
    setForm((f) => ({ ...f, code: '', title_fr: '' }));
    void load();
  };

  const moderateReview = async (id: number, patch: Record<string, any>) => {
    await adminFetch(`/reviews/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });
    void load();
  };

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl text-[#171614] flex items-center gap-2">
        <Tag className="w-5 h-5 text-[#A68341]" />
        Offres Promotionnelles &amp; Avis Clients
      </h1>

      <div className="p-5 border border-[#1F1812]/[0.08] bg-white space-y-4">
        <h2 className="font-serif text-base text-[#171614]">Codes promotionnels actifs</h2>
        <form onSubmit={addPromo} className="grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
          <input
            type="text"
            required
            placeholder="Code ex. CHERCHELL15"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px] uppercase"
          />
          <input
            type="text"
            required
            placeholder="Intitulé de l’offre"
            value={form.title_fr}
            onChange={(e) => setForm({ ...form, title_fr: e.target.value })}
            className="sm:col-span-2 px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
          />
          <input
            type="number"
            min={1}
            max={60}
            value={form.discount_value}
            onChange={(e) => setForm({ ...form, discount_value: Number(e.target.value) })}
            className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
          />
          <input
            type="number"
            min={1}
            value={form.min_nights}
            onChange={(e) => setForm({ ...form, min_nights: Number(e.target.value) })}
            className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
          />
          <button type="submit" className="px-3 py-2 bg-[#221912] text-[#F7F4EE] rounded-[2px] cursor-pointer">
            Créer offre
          </button>
        </form>

        <div className="divide-y divide-[#EFE9DE] text-xs">
          {promos.map((p) => (
            <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <strong className="text-[#221912]">{p.code}</strong> — {p.title_fr} (−{p.discount_value}
                {p.discount_type === 'percentage' ? '%' : ' DZD'}, min {p.min_nights}n)
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch(`/promotions/${p.id}`, {
                      method: 'PUT',
                      body: JSON.stringify({ is_active: p.is_active ? 0 : 1 }),
                    });
                    void load();
                  }}
                  className="px-2.5 py-1 border border-[#DCD4C6] rounded-[2px] cursor-pointer"
                >
                  {p.is_active ? 'Actif' : 'Inactif'}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch(`/promotions/${p.id}`, { method: 'DELETE' });
                    void load();
                  }}
                  className="text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Reviews */}
      <div className="p-5 border border-[#1F1812]/[0.08] bg-white space-y-4">
        <h2 className="font-serif text-base text-[#171614] flex items-center gap-2">
          <Star className="w-4 h-4 text-[#A68341]" />
          Modération des avis clients ({reviews.length})
        </h2>
        <div className="space-y-3 text-xs">
          {reviews.map((rev) => (
            <div key={rev.id} className="p-4 border border-[#EFE9DE] bg-[#FCFBF8] space-y-2">
              <div className="flex flex-wrap justify-between gap-2">
                <strong>
                  {rev.guest_name} ({rev.rating}★)
                </strong>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => void moderateReview(rev.id, { status: 'Published', is_featured: 1 })}
                    className="px-2.5 py-1 bg-emerald-700 text-white rounded-[2px] cursor-pointer"
                  >
                    Publier
                  </button>
                  <button
                    type="button"
                    onClick={() => void moderateReview(rev.id, { status: 'Hidden', is_featured: 0 })}
                    className="px-2.5 py-1 border border-stone-300 rounded-[2px] cursor-pointer"
                  >
                    Masquer
                  </button>
                </div>
              </div>
              <p className="text-stone-700">{rev.comment}</p>
              <p className="text-[11px] text-stone-400">Statut actuel : {rev.status}</p>
            </div>
          ))}
          {reviews.length === 0 && <p className="text-stone-400">Aucun avis soumis.</p>}
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 9. FINANCE & ANALYTICS
// =========================================================================
export function FinanceModule() {
  const [fin, setFin] = useState<any>(null);
  const [reports, setReports] = useState<any>(null);
  const [payForm, setPayForm] = useState({
    reservation_id: '',
    amount: '',
    method: 'Cash',
    type: 'Payment',
    notes: '',
  });

  const load = useCallback(async () => {
    const [f, r] = await Promise.all([adminFetch('/finance/overview'), adminFetch('/reports')]);
    setFin(f);
    setReports(r);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const recordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminFetch('/payments', {
      method: 'POST',
      body: JSON.stringify({
        ...payForm,
        reservation_id: payForm.reservation_id ? Number(payForm.reservation_id) : null,
        amount: Number(payForm.amount),
      }),
    });
    setPayForm({ reservation_id: '', amount: '', method: 'Cash', type: 'Payment', notes: '' });
    void load();
  };

  if (!fin) return <div className="p-8 text-sm text-stone-500">Chargement de la comptabilité…</div>;

  return (
    <div className="space-y-4 sm:space-y-6">
      <h1 className="font-serif text-[1.35rem] sm:text-2xl text-[#1F1812] flex items-center gap-2">
        <Wallet className="w-5 h-5 text-[#946D26] shrink-0" />
        <span>Finances &amp; Rapports</span>
      </h1>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="p-4 sm:p-5 border border-[#1F1812]/[0.08] bg-white">
          <p className="text-[11px] sm:text-xs text-stone-500">Total encaissé</p>
          <p className="font-serif text-lg sm:text-2xl mt-1 tabular-nums truncate">{fmtMoney(fin.summary.totalReceived)}</p>
        </div>
        <div className="p-4 sm:p-5 border border-[#1F1812]/[0.08] bg-white">
          <p className="text-[11px] sm:text-xs text-stone-500">Remboursements</p>
          <p className="font-serif text-lg sm:text-2xl mt-1 tabular-nums truncate">{fmtMoney(fin.summary.totalRefunded)}</p>
        </div>
        <div className="col-span-2 sm:col-span-1 p-4 sm:p-5 rounded-2xl border border-[#DAB45F]/30 bg-[#16100B] text-[#FAF4E8]">
          <p className="text-[11px] sm:text-xs text-[#CBBCA6]">Recettes nettes</p>
          <p className="font-serif text-2xl text-[#EED492] mt-1 tabular-nums">{fmtMoney(fin.summary.netRevenue)}</p>
        </div>
      </div>

      {/* Record Payment */}
      <form onSubmit={recordPayment} className="p-5 border border-[#1F1812]/[0.08] bg-white grid grid-cols-1 sm:grid-cols-6 gap-2 text-xs">
        <select
          value={payForm.reservation_id}
          onChange={(e) => setPayForm({ ...payForm, reservation_id: e.target.value })}
          className="sm:col-span-2 px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
        >
          <option value="">Encaissement libre (sans dossier)</option>
          {(fin.unpaidReservations || []).map((r: any) => (
            <option key={r.id} value={r.id}>
              {r.reference} — {r.guest_name} (reste {fmtMoney(r.total_amount - r.paid_amount)})
            </option>
          ))}
        </select>
        <input
          type="number"
          required
          min={1}
          placeholder="Montant (DZD)"
          value={payForm.amount}
          onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
          className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
        />
        <select
          value={payForm.method}
          onChange={(e) => setPayForm({ ...payForm, method: e.target.value })}
          className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
        >
          <option value="Cash">Espèces</option>
          <option value="CIB / EDAHABIA">CIB / EDAHABIA</option>
          <option value="Virement">Virement bancaire</option>
        </select>
        <select
          value={payForm.type}
          onChange={(e) => setPayForm({ ...payForm, type: e.target.value })}
          className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
        >
          <option value="Payment">Paiement</option>
          <option value="Deposit">Acompte</option>
          <option value="Refund">Remboursement</option>
        </select>
        <button type="submit" className="px-3 py-2 bg-[#221912] text-[#F7F4EE] rounded-[2px] cursor-pointer">
          Enregistrer
        </button>
      </form>

      {/* Revenue by Room Category */}
      {reports && (
        <div className="p-5 border border-[#1F1812]/[0.08] bg-white space-y-3 text-xs">
          <h2 className="font-serif text-base text-[#171614]">Performance par catégorie</h2>
          <div className="divide-y divide-[#EFE9DE]">
            {(reports.byRoomType || []).map((row: any) => (
              <div key={row.name} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2">
                <span className="font-medium text-[#1F1812]">{row.name}</span>
                <span className="tabular-nums text-stone-600 text-[11.5px] sm:text-xs">
                  {row.bookings} résa · {row.nights} nuits · <strong className="text-[#1F1812]">{fmtMoney(row.revenue)}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 10. CMS CONTENT & MEDIA GALLERY MANAGER
// =========================================================================
export function CmsMediaModule() {
  const [sections, setSections] = useState<Record<string, any>>({});
  const [gallery, setGallery] = useState<any[]>([]);
  const [notice, setNotice] = useState('');
  const [uploading, setUploading] = useState(false);
  const [mobileLang, setMobileLang] = useState<'Fr' | 'En' | 'Ar'>('Fr');

  const load = useCallback(async () => {
    const [c, g] = await Promise.all([adminFetch('/cms'), adminFetch('/gallery')]);
    const map: Record<string, any> = {};
    for (const row of c.sections || []) {
      try {
        map[row.section_key] = JSON.parse(row.draft_json);
      } catch {
        map[row.section_key] = {};
      }
    }
    setSections(map);
    setGallery(g.items || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const saveSection = async (key: string, publish: boolean) => {
    await adminFetch(`/cms/${key}`, {
      method: 'PUT',
      body: JSON.stringify({ content: sections[key] || {}, publish }),
    });
    setNotice(publish ? `Section "${key}" publiée en ligne.` : `Brouillon "${key}" sauvegardé.`);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const uploaded = await adminFetch<{ url: string }>('/media/upload', {
        method: 'POST',
        body: JSON.stringify({ filename: file.name, dataUrl }),
      });
      await adminFetch('/gallery', {
        method: 'POST',
        body: JSON.stringify({
          src: uploaded.url,
          category: 'architecture',
          caption_fr: file.name.replace(/\.[^.]+$/, ''),
        }),
      });
      setNotice('Photographie ajoutée à la galerie.');
      void load();
    } finally {
      setUploading(false);
    }
  };

  const hero = sections.hero || {};
  const heritage = sections.heritage || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-serif text-2xl text-[#171614] flex items-center gap-2">
          <FileText className="w-5 h-5 text-[#A68341]" />
          CMS Multilingue &amp; Galerie Médias
        </h1>
        {notice && <span className="text-xs text-[#A68341] font-medium">{notice}</span>}
      </div>

      {/* Mobile Language Tab Selector for CMS Forms */}
      <div className="md:hidden grid grid-cols-3 p-1 rounded-xl bg-[#EAE1D2] border border-[#1F1812]/[0.06] text-xs">
        {(
          [
            ['Fr', 'Français'],
            ['En', 'English'],
            ['Ar', 'العربية'],
          ] as const
        ).map(([code, label]) => (
          <button
            key={code}
            type="button"
            onClick={() => setMobileLang(code)}
            className={`py-2 rounded-lg font-medium transition-all cursor-pointer ${
              mobileLang === code
                ? 'bg-[#FFFDF9] text-[#1F1812] font-semibold shadow-[0_1px_3px_rgba(27,20,14,0.12)]'
                : 'text-[#6E5F4F]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Hero CMS Editor */}
      <div className="p-4 sm:p-5 border border-[#1F1812]/[0.08] bg-white space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="font-serif text-base text-[#1F1812]">Section Accueil (Hero)</h2>
          <div className="flex flex-wrap gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => void saveSection('hero', false)}
              className="flex-1 sm:flex-none px-3 py-2 sm:py-1.5 border border-[#DCD4C6] rounded-xl sm:rounded-[2px] cursor-pointer"
            >
              Brouillon
            </button>
            <button
              type="button"
              onClick={() => void saveSection('hero', true)}
              className="flex-1 sm:flex-none px-3.5 py-2 sm:py-1.5 bg-[#1B140E] text-[#EED492] font-medium rounded-xl sm:rounded-[2px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Publier
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(['Fr', 'En', 'Ar'] as const).map((lang) => (
            <div key={lang} className={`space-y-2 ${mobileLang !== lang ? 'hidden md:block' : ''}`}>
              <label className="block font-medium text-stone-600">Titre ({lang})</label>
              <input
                type="text"
                dir={lang === 'Ar' ? 'rtl' : 'ltr'}
                value={hero[`headline${lang}`] || ''}
                onChange={(e) =>
                  setSections((s) => ({
                    ...s,
                    hero: { ...hero, [`headline${lang}`]: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
              />
              <textarea
                rows={3}
                dir={lang === 'Ar' ? 'rtl' : 'ltr'}
                value={hero[`subheadline${lang}`] || ''}
                onChange={(e) =>
                  setSections((s) => ({
                    ...s,
                    hero: { ...hero, [`subheadline${lang}`]: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Heritage Story Editor */}
      <div className="p-4 sm:p-5 border border-[#1F1812]/[0.08] bg-white space-y-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <h2 className="font-serif text-base text-[#1F1812]">Histoire &amp; Patrimoine</h2>
          <button
            type="button"
            onClick={() => void saveSection('heritage', true)}
            className="w-full sm:w-auto px-3.5 py-2 sm:py-1.5 bg-[#1B140E] text-[#EED492] font-medium rounded-xl sm:rounded-[2px] cursor-pointer"
          >
            Publier Histoire
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {(['Fr', 'En', 'Ar'] as const).map((lang) => (
            <div key={lang} className={`space-y-2 ${mobileLang !== lang ? 'hidden md:block' : ''}`}>
              <label className="block font-medium text-stone-600">Récit ({lang})</label>
              <textarea
                rows={4}
                dir={lang === 'Ar' ? 'rtl' : 'ltr'}
                value={heritage[`lead${lang}`] || ''}
                onChange={(e) =>
                  setSections((s) => ({
                    ...s,
                    heritage: { ...heritage, [`lead${lang}`]: e.target.value },
                  }))
                }
                className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Media Gallery Manager */}
      <div className="p-5 border border-[#1F1812]/[0.08] bg-white space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-base text-[#171614] flex items-center gap-2">
            <Images className="w-4 h-4 text-[#A68341]" />
            Galerie Photographique ({gallery.length})
          </h2>
          <label className="px-3.5 py-2 text-xs font-medium bg-[#A68341] text-white rounded-[2px] inline-flex items-center gap-1.5 cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Téléversement…' : 'Ajouter une photo'}</span>
            <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2.5 sm:gap-3">
          {gallery.map((item) => (
            <div key={item.id} className="border border-[#1F1812]/[0.08] bg-[#FCFBF8] rounded-xl overflow-hidden text-xs flex flex-col">
              <img src={item.src} alt={item.caption_fr} className="w-full h-24 object-cover" />
              <div className="p-2 flex items-center justify-between gap-1">
                <span className="truncate">{item.category}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await adminFetch(`/gallery/${item.id}`, {
                      method: 'PATCH',
                      body: JSON.stringify({ is_visible: item.is_visible ? 0 : 1 }),
                    });
                    void load();
                  }}
                  className="text-[10px] underline text-[#A68341] cursor-pointer"
                >
                  {item.is_visible ? 'Visible' : 'Masquée'}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 11. AI CONCIERGE ADMIN MODULE
// =========================================================================
export function AiConciergeAdminModule() {
  const [overview, setOverview] = useState<any>(null);
  const [handovers, setHandovers] = useState<any[]>([]);
  const [faqs, setFaqs] = useState<any[]>([]);
  const [newFaq, setNewFaq] = useState({ category: 'Général', question_fr: '', answer_fr: '' });

  const load = useCallback(async () => {
    const [ov, hn, fq] = await Promise.all([
      adminFetch('/ai/overview'),
      adminFetch('/ai/handovers'),
      adminFetch('/ai/faqs'),
    ]);
    setOverview(ov);
    setHandovers(hn.handovers || []);
    setFaqs(fq.faqs || []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleSetting = async (patch: Record<string, any>) => {
    await adminFetch('/ai/settings', { method: 'PUT', body: JSON.stringify(patch) });
    void load();
  };

  const addFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    await adminFetch('/ai/faqs', { method: 'POST', body: JSON.stringify(newFaq) });
    setNewFaq({ category: 'Général', question_fr: '', answer_fr: '' });
    void load();
  };

  if (!overview) return <div className="p-8 text-sm text-stone-500">Chargement de la conciergerie IA…</div>;

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-2xl text-[#171614] flex items-center gap-2">
        <Bot className="w-5 h-5 text-[#A68341]" />
        Conciergerie IA (Écrit &amp; Vocal)
      </h1>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
        <div className="p-4 border border-[#1F1812]/[0.08] bg-white">
          <p className="text-stone-500">Conversations</p>
          <p className="font-serif text-2xl mt-1 tabular-nums">{overview.metrics.totalConversations}</p>
        </div>
        <div className="p-4 border border-[#1F1812]/[0.08] bg-white">
          <p className="text-stone-500">Sessions vocales</p>
          <p className="font-serif text-2xl mt-1 tabular-nums">{overview.metrics.voiceSessions}</p>
        </div>
        <div className="p-4 border border-[#1F1812]/[0.08] bg-white">
          <p className="text-stone-500">Transferts ouverts</p>
          <p className="font-serif text-2xl mt-1 tabular-nums">{overview.metrics.openHandovers}</p>
        </div>
        <div className="p-4 border border-[#1F1812]/[0.08] bg-white">
          <p className="text-stone-500">Moteur texte &amp; vocal</p>
          <p className="font-medium text-xs mt-1.5 text-[#1F1812] truncate">
            Texte : {overview.health.deepseekConfigured ? `DeepSeek (${overview.health.deepseekModel})` : 'Fallback DB'}
          </p>
          <p className="font-medium text-xs mt-0.5 text-[#1F1812] truncate">
            Vocal :{' '}
            {overview.health.geminiLiveConfigured
              ? `Gemini Live (${overview.health.geminiLiveModel} · ${overview.health.geminiLiveApiVersion})`
              : 'Web Speech (clé absente)'}
          </p>
        </div>
      </div>

      <div className="p-4 sm:p-5 border border-[#1F1812]/[0.08] bg-white flex flex-wrap gap-4 items-center text-xs">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={overview.settings.enabled}
            onChange={(e) => void toggleSetting({ enabled: e.target.checked })}
          />
          <span>Conciergerie active sur le site</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={overview.settings.voiceEnabled}
            onChange={(e) => void toggleSetting({ voiceEnabled: e.target.checked })}
          />
          <span>Conciergerie vocale active</span>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-stone-500">Fournisseur vocal :</span>
          <select
            value={overview.settings.voiceProvider || 'auto'}
            onChange={(e) => void toggleSetting({ voiceProvider: e.target.value })}
            className="px-2.5 py-1.5 border border-[#DCD4C6] rounded-xl text-xs"
          >
            <option value="auto">Auto (Gemini Live → Web Speech)</option>
            <option value="gemini_live">Gemini Live uniquement</option>
            <option value="browser_speech">Web Speech navigateur</option>
          </select>
        </label>
        <label className="flex items-center gap-2">
          <span className="text-stone-500">Voix :</span>
          <select
            value={overview.settings.voiceName || 'Aoede'}
            onChange={(e) => void toggleSetting({ voiceName: e.target.value })}
            className="px-2.5 py-1.5 border border-[#DCD4C6] rounded-xl text-xs"
          >
            {['Aoede', 'Kore', 'Puck', 'Charon', 'Fenrir', 'Zephyr'].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* FAQs */}
      <div className="p-5 border border-[#1F1812]/[0.08] bg-white space-y-4 text-xs">
        <h2 className="font-serif text-base text-[#171614]">Base de connaissances &amp; FAQ ({faqs.length})</h2>
        <form onSubmit={addFaq} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
          <input
            type="text"
            required
            placeholder="Question (FR)"
            value={newFaq.question_fr}
            onChange={(e) => setNewFaq({ ...newFaq, question_fr: e.target.value })}
            className="sm:col-span-4 px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
          />
          <input
            type="text"
            required
            placeholder="Réponse vérifiée (FR)"
            value={newFaq.answer_fr}
            onChange={(e) => setNewFaq({ ...newFaq, answer_fr: e.target.value })}
            className="sm:col-span-6 px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
          />
          <button type="submit" className="sm:col-span-2 px-3 py-2 bg-[#221912] text-[#F7F4EE] rounded-[2px] cursor-pointer">
            Ajouter FAQ
          </button>
        </form>
        <div className="divide-y divide-[#EFE9DE]">
          {faqs.map((f) => (
            <div key={f.id} className="py-2.5 flex justify-between items-start gap-3">
              <div className="min-w-0">
                <p className="font-medium break-words">{f.question_fr}</p>
                <p className="text-stone-500 break-words">{f.answer_fr}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(`/ai/faqs/${f.id}`, { method: 'DELETE' });
                  void load();
                }}
                className="p-1.5 text-red-700 shrink-0 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Handover Tickets */}
      <div className="p-4 sm:p-5 border border-[#1F1812]/[0.08] bg-white space-y-3 text-xs">
        <h2 className="font-serif text-base text-[#1F1812]">Demandes transférées ({handovers.length})</h2>
        {handovers.map((h) => (
          <div key={h.id} className="p-3 rounded-xl border border-[#EFE9DE] flex flex-wrap justify-between items-start gap-2.5">
            <div className="min-w-0 flex-1">
              <p className="font-semibold break-words">
                {h.ticket_id} · {h.guest_name} ({h.email || h.phone})
              </p>
              <p className="text-stone-600 mt-0.5 break-words">{h.details}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                await adminFetch(`/ai/handovers/${h.id}`, {
                  method: 'PATCH',
                  body: JSON.stringify({ status: h.status === 'Open' ? 'Resolved' : 'Open' }),
                });
                void load();
              }}
              className="px-2.5 py-1 border border-[#DCD4C6] rounded-[2px] cursor-pointer"
            >
              {h.status}
            </button>
          </div>
        ))}
        {handovers.length === 0 && <p className="text-stone-400">Aucun ticket en attente.</p>}
      </div>
    </div>
  );
}

// =========================================================================
// 12. STAFF RBAC, INQUIRIES, AUDIT LOGS & GENERAL SETTINGS
// =========================================================================
export function AdminSystemModule({
  subModule,
}: {
  subModule: 'inquiries' | 'staff' | 'logs' | 'settings';
}) {
  const [inquiries, setInquiries] = useState<any[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [logs, setLogs] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [notice, setNotice] = useState('');
  const [newStaff, setNewStaff] = useState({ full_name: '', email: '', password: '', role: 'receptionist' });

  const load = useCallback(async () => {
    setNotice('');
    if (subModule === 'inquiries') {
      const res = await adminFetch('/notifications');
      setInquiries(res.inquiries || []);
    } else if (subModule === 'staff') {
      const res = await adminFetch('/staff');
      setStaff(res.users || []);
    } else if (subModule === 'logs') {
      const res = await adminFetch('/activity-logs');
      setLogs(res.logs || []);
    } else if (subModule === 'settings') {
      const res = await adminFetch('/settings');
      setSettings(res.settings);
    }
  }, [subModule]);

  useEffect(() => {
    void load();
  }, [load]);

  if (subModule === 'inquiries') {
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-2xl text-[#171614] flex items-center gap-2">
          <Mail className="w-5 h-5 text-[#A68341]" />
          Messages &amp; Demandes Clients ({inquiries.length})
        </h1>
        <div className="border border-[#1F1812]/[0.08] bg-white divide-y divide-[#EFE9DE] text-xs">
          {inquiries.map((inq) => (
            <div key={inq.id} className="p-4 flex flex-wrap justify-between gap-4">
              <div className="space-y-1 max-w-2xl min-w-0 flex-1">
                <p className="font-semibold break-words">
                  {inq.reference} · {inq.full_name} ({inq.email})
                </p>
                <p className="text-stone-500 break-words">{inq.subject || inq.category}</p>
                <p className="text-stone-700 break-words">{inq.message}</p>
              </div>
              <select
                value={inq.status}
                onChange={async (e) => {
                  await adminFetch(`/inquiries/${inq.id}`, {
                    method: 'PATCH',
                    body: JSON.stringify({ status: e.target.value }),
                  });
                  void load();
                }}
                className="px-2.5 py-1.5 border border-[#DCD4C6] rounded-[2px] self-start"
              >
                <option value="New">Nouveau</option>
                <option value="In Progress">En cours</option>
                <option value="Replied">Répondu</option>
                <option value="Closed">Clôturé</option>
              </select>
            </div>
          ))}
          {inquiries.length === 0 && <p className="p-6 text-stone-400">Aucun message reçu.</p>}
        </div>
      </div>
    );
  }

  if (subModule === 'staff') {
    return (
      <div className="space-y-6">
        <h1 className="font-serif text-2xl text-[#171614] flex items-center gap-2">
          <UserCog className="w-5 h-5 text-[#A68341]" />
          Utilisateurs &amp; Contrôle d’Accès (RBAC)
        </h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            await adminFetch('/staff', { method: 'POST', body: JSON.stringify(newStaff) });
            setNewStaff({ full_name: '', email: '', password: '', role: 'receptionist' });
            void load();
          }}
          className="p-5 border border-[#1F1812]/[0.08] bg-white grid grid-cols-1 sm:grid-cols-5 gap-2 text-xs"
        >
          <input
            type="text"
            required
            placeholder="Nom complet"
            value={newStaff.full_name}
            onChange={(e) => setNewStaff({ ...newStaff, full_name: e.target.value })}
            className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
          />
          <input
            type="email"
            required
            placeholder="E-mail staff"
            value={newStaff.email}
            onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
            className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
          />
          <input
            type="password"
            required
            minLength={8}
            placeholder="Mot de passe (8+ car.)"
            value={newStaff.password}
            onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
            className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
          />
          <select
            value={newStaff.role}
            onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
            className="px-2.5 py-2 border border-[#DCD4C6] rounded-[2px]"
          >
            <option value="hotel_manager">Directeur Adjoint</option>
            <option value="receptionist">Réceptionniste</option>
            <option value="reservation_manager">Resp. Réservations</option>
            <option value="housekeeping_staff">Gouvernante</option>
            <option value="accountant">Comptable</option>
          </select>
          <button type="submit" className="px-3 py-2 bg-[#221912] text-[#F7F4EE] rounded-[2px] inline-flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-3.5 h-3.5" />
            Ajouter
          </button>
        </form>

        <div className="border border-[#1F1812]/[0.08] bg-white divide-y divide-[#EFE9DE] text-xs">
          {staff.map((u) => (
            <div key={u.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold truncate">{u.full_name}</p>
                <p className="text-stone-500 break-words">
                  {u.email} · Rôle : <strong>{u.role}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await adminFetch(`/staff/${u.id}`, {
                    method: 'PUT',
                    body: JSON.stringify({ is_active: u.is_active ? 0 : 1 }),
                  });
                  void load();
                }}
                className="px-3 py-1 border border-[#DCD4C6] rounded-[2px] cursor-pointer"
              >
                {u.is_active ? 'Actif' : 'Désactivé'}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (subModule === 'logs') {
    return (
      <div className="space-y-4">
        <h1 className="font-serif text-[1.35rem] sm:text-2xl text-[#1F1812] flex items-center gap-2">
          <Activity className="w-5 h-5 text-[#946D26] shrink-0" />
          <span>Journal d’Audit ({logs.length})</span>
        </h1>

        {/* Mobile Audit Timeline Feed */}
        <div className="md:hidden border border-[#1F1812]/[0.08] bg-white divide-y divide-[#EFE9DE] text-xs overflow-hidden">
          {logs.map((l) => (
            <div key={l.id} className="p-3.5 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[#1F1812] truncate">{l.user_name}</span>
                <span className="text-[10.5px] tabular-nums text-stone-400 shrink-0">{l.created_at}</span>
              </div>
              <span className="inline-block px-2 py-0.5 rounded-full bg-[#F4EDE2] text-[#6E5F4F] font-mono text-[10px]">
                {l.action}
              </span>
              {l.details && <p className="text-[11.5px] text-stone-600 break-words leading-relaxed">{l.details}</p>}
            </div>
          ))}
        </div>

        <div className="hidden md:block border border-[#1F1812]/[0.08] bg-white overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F7F4EE] border-b border-[#1F1812]/[0.08] text-stone-600">
              <tr>
                <th className="py-2 px-3 text-start">Horodatage</th>
                <th className="py-2 px-3 text-start">Acteur</th>
                <th className="py-2 px-3 text-start">Action</th>
                <th className="py-2 px-3 text-start">Détails</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFE9DE]">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 px-3 tabular-nums text-stone-500">{l.created_at}</td>
                  <td className="py-2 px-3 font-medium">{l.user_name}</td>
                  <td className="py-2 px-3 font-mono text-[11px]">{l.action}</td>
                  <td className="py-2 px-3 text-stone-600">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (!settings) return <div className="p-8 text-sm text-stone-500">Chargement des paramètres…</div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-serif text-[1.35rem] sm:text-2xl text-[#1F1812] flex items-center gap-2">
          <Settings className="w-5 h-5 text-[#946D26] shrink-0" />
          <span>Paramètres Généraux</span>
        </h1>
        {notice && <span className="text-xs text-[#946D26] font-medium">{notice}</span>}
      </div>

      <form
        onSubmit={async (e) => {
          e.preventDefault();
          await adminFetch('/settings', { method: 'PUT', body: JSON.stringify({ settings }) });
          setNotice('Paramètres enregistrés avec succès.');
        }}
        className="p-4 sm:p-6 border border-[#1F1812]/[0.08] bg-white space-y-4 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-stone-500 mb-1">Téléphone vérifié</label>
            <input
              type="text"
              value={settings.phone || ''}
              onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Adresse e-mail officielle</label>
            <input
              type="email"
              value={settings.email || ''}
              onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              placeholder="contact@hotel-cesaree.dz"
              className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Page Facebook (URL)</label>
            <input
              type="url"
              value={settings.facebookUrl || ''}
              onChange={(e) => setSettings({ ...settings, facebookUrl: e.target.value })}
              className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">Compte Instagram (URL)</label>
            <input
              type="url"
              value={settings.instagramUrl || ''}
              onChange={(e) => setSettings({ ...settings, instagramUrl: e.target.value })}
              className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
            />
          </div>
          <div>
            <label className="block text-stone-500 mb-1">TVA (%)</label>
            <input
              type="number"
              value={settings.taxRatePercent ?? 9}
              onChange={(e) => setSettings({ ...settings, taxRatePercent: Number(e.target.value) })}
              className="w-full px-3 py-2 border border-[#DCD4C6] rounded-[2px]"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-[#EFE9DE] space-y-2">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.websiteIntegration.onlineBookingEnabled}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  websiteIntegration: {
                    ...settings.websiteIntegration,
                    onlineBookingEnabled: e.target.checked,
                  },
                })
              }
            />
            <span>Réservations en ligne activées</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.websiteIntegration.showPublicRates}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  websiteIntegration: {
                    ...settings.websiteIntegration,
                    showPublicRates: e.target.checked,
                  },
                })
              }
            />
            <span>Afficher les tarifs sur le site public (décocher pour « Tarif sur confirmation »)</span>
          </label>
        </div>

        <button type="submit" className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-5 py-2.5 bg-[#1B140E] text-[#EED492] font-semibold rounded-xl cursor-pointer">
          Enregistrer les paramètres
        </button>
      </form>
    </div>
  );
}
