import { getDb } from './db.ts';
import { hashPassword, ROLE_DEFAULT_PERMISSIONS } from './auth.ts';
import { DEFAULT_CESAREE_SETTINGS, addDays, getAlgiersToday } from './helpers.ts';
import { DEFAULT_AI_CONCIERGE_SETTINGS } from './aiSettings.ts';
import {
  HOTEL_PHOTOS,
  INITIAL_DINING_VENUES,
  INITIAL_EVENT_SPACES,
  INITIAL_ROOM_CATEGORIES,
} from '../src/data/hotelData.ts';

// Configurable initial room inventory (31 rooms across 3 floors — fully editable in Admin / PMS)
const PHYSICAL_ROOMS_SEED: Array<{
  roomNumber: string;
  floor: number;
  slug: string;
  wing: string;
}> = [
  // 1er Étage — Chambres Doubles & Twin
  { roomNumber: '101', floor: 1, slug: 'chambre-double-classique', wing: 'Aile Centre Historique' },
  { roomNumber: '102', floor: 1, slug: 'chambre-double-classique', wing: 'Aile Centre Historique' },
  { roomNumber: '103', floor: 1, slug: 'chambre-double-classique', wing: 'Aile Centre Historique' },
  { roomNumber: '104', floor: 1, slug: 'chambre-double-classique', wing: 'Aile Cour Intérieure' },
  { roomNumber: '105', floor: 1, slug: 'chambre-double-classique', wing: 'Aile Cour Intérieure' },
  { roomNumber: '106', floor: 1, slug: 'chambre-twin-confort', wing: 'Aile Centre Historique' },
  { roomNumber: '107', floor: 1, slug: 'chambre-twin-confort', wing: 'Aile Centre Historique' },
  { roomNumber: '108', floor: 1, slug: 'chambre-twin-confort', wing: 'Aile Cour Intérieure' },
  { roomNumber: '109', floor: 1, slug: 'chambre-familiale-triple', wing: 'Aile Familiale' },
  { roomNumber: '110', floor: 1, slug: 'chambre-familiale-triple', wing: 'Aile Familiale' },
  // 2e Étage — Façades Balcons, Doubles, Twin & Familiales
  { roomNumber: '201', floor: 2, slug: 'chambre-balcon-vue-mer', wing: 'Façade Place Romaine' },
  { roomNumber: '202', floor: 2, slug: 'chambre-balcon-vue-mer', wing: 'Façade Place Romaine' },
  { roomNumber: '203', floor: 2, slug: 'chambre-balcon-vue-mer', wing: 'Façade Place Romaine' },
  { roomNumber: '204', floor: 2, slug: 'chambre-double-classique', wing: 'Aile Centre Historique' },
  { roomNumber: '205', floor: 2, slug: 'chambre-double-classique', wing: 'Aile Centre Historique' },
  { roomNumber: '206', floor: 2, slug: 'chambre-double-classique', wing: 'Aile Cour Intérieure' },
  { roomNumber: '207', floor: 2, slug: 'chambre-twin-confort', wing: 'Aile Centre Historique' },
  { roomNumber: '208', floor: 2, slug: 'chambre-twin-confort', wing: 'Aile Centre Historique' },
  { roomNumber: '209', floor: 2, slug: 'chambre-twin-confort', wing: 'Aile Cour Intérieure' },
  { roomNumber: '210', floor: 2, slug: 'chambre-familiale-triple', wing: 'Aile Familiale' },
  { roomNumber: '211', floor: 2, slug: 'chambre-familiale-triple', wing: 'Aile Familiale' },
  // 3e Étage — Balcons Supérieurs Vue Phare & Mer, Doubles, Twin & Familiales
  { roomNumber: '301', floor: 3, slug: 'chambre-balcon-vue-mer', wing: 'Façade Phare & Mer' },
  { roomNumber: '302', floor: 3, slug: 'chambre-balcon-vue-mer', wing: 'Façade Phare & Mer' },
  { roomNumber: '303', floor: 3, slug: 'chambre-balcon-vue-mer', wing: 'Façade Phare & Mer' },
  { roomNumber: '304', floor: 3, slug: 'chambre-double-classique', wing: 'Aile Centre Historique' },
  { roomNumber: '305', floor: 3, slug: 'chambre-double-classique', wing: 'Aile Centre Historique' },
  { roomNumber: '306', floor: 3, slug: 'chambre-twin-confort', wing: 'Aile Centre Historique' },
  { roomNumber: '307', floor: 3, slug: 'chambre-twin-confort', wing: 'Aile Cour Intérieure' },
  { roomNumber: '308', floor: 3, slug: 'chambre-familiale-triple', wing: 'Aile Familiale' },
  { roomNumber: '309', floor: 3, slug: 'chambre-familiale-triple', wing: 'Aile Familiale' },
  { roomNumber: '310', floor: 3, slug: 'chambre-familiale-triple', wing: 'Aile Familiale' },
];

const DEFAULT_CMS_SECTIONS: Record<string, any> = {
  hero: {
    headlineFr: 'L’Héritage de Césarée',
    headlineEn: 'The Heritage of Césarée',
    headlineAr: 'إرث سيزاري العريق',
    subheadlineFr:
      'Un séjour intemporel au cœur de Cherchell. Demeure historique réhabilitée en 2024 face à la place arborée, au phare et à la Méditerranée.',
    subheadlineEn:
      'A timeless stay in the heart of Cherchell. Historic landmark restored in 2024 overlooking the square, the lighthouse, and the Mediterranean.',
    subheadlineAr:
      'إقامة خالدة في قلب شرشال. صرح تاريخي أُعيد تأهيله في عام 2024 بإطلالة على الساحة الخضراء والمنارة والبحر المتوسط.',
  },
  heritage: {
    titleFr: 'Un héritage ancré dans le temps',
    titleEn: 'A heritage rooted in time',
    titleAr: 'إرث متجذر في الذاكرة والزمن',
    leadFr:
      'Érigé au cœur de Cherchell — l’antique Césarée de Maurétanie — l’Hôtel Césarée porte une mémoire architecturale remontant au début du XXe siècle (vers 1910), aujourd’hui réinventée pour le voyageur contemporain.',
    leadEn:
      'Standing at the heart of Cherchell — ancient Caesarea of Mauretania — Hôtel Césarée carries an early twentieth-century architectural legacy (circa 1910), thoughtfully renewed for contemporary hospitality.',
    leadAr:
      'في قلب مدينة شرشال — قيصرية الموريطانية العريقة — يحمل فندق سيزاري إرثاً معمارياً يعود إلى مطلع القرن العشرين (حوالي عام 1910)، أُعيد إحياؤه ليلبي تطلعات الضيافة المعاصرة.',
    bodyFr:
      'Rouvert en septembre 2024 après une réhabilitation d’envergure respectueuse de sa façade à arcades et de ses ferronneries, l’établissement conjugue caractère historique, chambres lumineuses et accueil attentif.',
    bodyEn:
      'Reopened in September 2024 following an extensive restoration faithful to its arched facade and wrought-iron balconies, the hotel brings together architectural heritage, sunlit modern rooms, and attentive hospitality.',
    bodyAr:
      'أُعيد افتتاح الفندق في سبتمبر 2024 بعد عملية ترميم شاملة حافظت على واجهته ذات الأقواس وشرفاته الحديدية، ليجمع بين عراقة المكان وراحة الغرف العصرية وحفاوة الاستقبال.',
    noteVerificationFr:
      'Chronologie patrimoniale éditable depuis l’espace d’administration pour validation finale par la direction.',
  },
  announcement: {
    enabled: false,
    textFr: '',
    textEn: '',
    textAr: '',
    ctaLink: '/booking',
  },
};

export async function seedInitialData(): Promise<void> {
  const db = getDb();

  const counts = (await db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM users) as users_c,
        (SELECT COUNT(*) FROM room_types) as rt_c,
        (SELECT COUNT(*) FROM rooms) as rooms_c,
        (SELECT COUNT(*) FROM gallery_items) as gal_c,
        (SELECT COUNT(*) FROM dining_venues) as dining_c,
        (SELECT COUNT(*) FROM event_spaces) as ev_c,
        (SELECT COUNT(*) FROM hotel_services) as svc_c,
        (SELECT COUNT(*) FROM hotel_settings) as cfg_c,
        (SELECT COUNT(*) FROM cms_content) as cms_c,
        (SELECT COUNT(*) FROM ai_faqs) as faq_c`
    )
    .get()) as Record<string, number>;

  // 1. Seed Staff Accounts (RBAC)
  if (Number(counts?.users_c || 0) === 0) {
    const adminPassword = process.env.ADMIN_INITIAL_PASSWORD || 'Cesaree@2026!';
    const staffPassword = process.env.STAFF_INITIAL_PASSWORD || 'CesareeStaff@2026!';

    const insertUser = db.prepare(
      `INSERT OR IGNORE INTO users (full_name, email, phone, password_hash, role, permissions_json, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`
    );

    await insertUser.run(
      'Direction Hôtel Césarée',
      'direction@hotel-cesaree.dz',
      '+213 24 33 34 39',
      hashPassword(adminPassword),
      'super_admin',
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.super_admin)
    );
    await insertUser.run(
      'Karim Mansouri',
      'manager@hotel-cesaree.dz',
      '',
      hashPassword(staffPassword),
      'hotel_manager',
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.hotel_manager)
    );
    await insertUser.run(
      'Yasmine Boudiaf',
      'reception@hotel-cesaree.dz',
      '',
      hashPassword(staffPassword),
      'receptionist',
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.receptionist)
    );
    await insertUser.run(
      'Nadia Khelifi',
      'housekeeping@hotel-cesaree.dz',
      '',
      hashPassword(staffPassword),
      'housekeeping_staff',
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.housekeeping_staff)
    );
    await insertUser.run(
      'Salim Benmoussa',
      'finance@hotel-cesaree.dz',
      '',
      hashPassword(staffPassword),
      'accountant',
      JSON.stringify(ROLE_DEFAULT_PERMISSIONS.accountant)
    );
  }

  // 2. Seed Verified Room Categories
  if (Number(counts?.rt_c || 0) < INITIAL_ROOM_CATEGORIES.length) {
    const insertRt = db.prepare(
      `INSERT OR IGNORE INTO room_types (
        slug, editorial_index, category,
        name_en, name_fr, name_ar,
        subtitle_en, subtitle_fr, subtitle_ar,
        summary_en, summary_fr, summary_ar,
        description_en, description_fr, description_ar,
        view_en, view_fr, view_ar,
        base_price, weekend_price, min_stay, max_stay, max_guests,
        beds_en, beds_fr, beds_ar, size_sqm, rate_confirmed,
        primary_photo_id, image_url, gallery_json, highlights_json, amenities_json,
        is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );

    for (let i = 0; i < INITIAL_ROOM_CATEGORIES.length; i++) {
      const r = INITIAL_ROOM_CATEGORIES[i];
      await insertRt.run(
        r.slug,
        r.editorialIndex,
        r.category,
        r.name.en,
        r.name.fr,
        r.name.ar,
        r.subtitle.en,
        r.subtitle.fr,
        r.subtitle.ar,
        r.summary.en,
        r.summary.fr,
        r.summary.ar,
        r.description.en,
        r.description.fr,
        r.description.ar,
        r.viewType.en,
        r.viewType.fr,
        r.viewType.ar,
        r.basePrice,
        r.weekendPrice,
        r.minStay,
        r.maxStay,
        r.maxGuests,
        r.beds.en,
        r.beds.fr,
        r.beds.ar,
        r.sizeSqm,
        r.rateConfirmed ? 1 : 0,
        r.primaryPhotoId,
        r.imageUrl,
        JSON.stringify(r.galleryUrls),
        JSON.stringify(r.highlights),
        JSON.stringify(r.amenities),
        i + 1
      );
    }
  }

  // 3. Seed Physical Room Inventory
  if (Number(counts?.rooms_c || 0) === 0) {
    const insertRoom = db.prepare(
      `INSERT OR IGNORE INTO rooms (room_number, floor, room_type_slug, wing, status, housekeeping_status)
       VALUES (?, ?, ?, ?, 'Available', 'Clean')`
    );
    for (const rm of PHYSICAL_ROOMS_SEED) {
      await insertRoom.run(rm.roomNumber, rm.floor, rm.slug, rm.wing);
    }
  }

  // 4. Seed Authentic Gallery Photography
  if (Number(counts?.gal_c || 0) < HOTEL_PHOTOS.length) {
    const insertGal = db.prepare(
      `INSERT OR IGNORE INTO gallery_items (
        id, src, figure_number, category, aspect,
        alt_en, alt_fr, alt_ar,
        caption_en, caption_fr, caption_ar,
        location_en, location_fr, location_ar,
        sort_order, is_visible
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
    );
    for (let i = 0; i < HOTEL_PHOTOS.length; i++) {
      const p = HOTEL_PHOTOS[i];
      await insertGal.run(
        p.id,
        p.src,
        p.figureNumber,
        p.category,
        p.aspect,
        p.alt.en,
        p.alt.fr,
        p.alt.ar,
        p.caption.en,
        p.caption.fr,
        p.caption.ar,
        p.locationNote.en,
        p.locationNote.fr,
        p.locationNote.ar,
        i + 1
      );
    }
  }

  // 5. Seed Dining Venues (Restaurant + Salon de Thé)
  if (Number(counts?.dining_c || 0) < INITIAL_DINING_VENUES.length) {
    const insertDining = db.prepare(
      `INSERT OR IGNORE INTO dining_venues (
        id, editorial_index, venue_type,
        name_en, name_fr, name_ar,
        setting_en, setting_fr, setting_ar,
        description_en, description_fr, description_ar,
        hours_en, hours_fr, hours_ar,
        menu_note_en, menu_note_fr, menu_note_ar,
        menu_categories_json, hours_confirmed, photo_id, image_url, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    for (let i = 0; i < INITIAL_DINING_VENUES.length; i++) {
      const d = INITIAL_DINING_VENUES[i];
      await insertDining.run(
        d.id,
        d.editorialIndex,
        d.venueType,
        d.name.en,
        d.name.fr,
        d.name.ar,
        d.setting.en,
        d.setting.fr,
        d.setting.ar,
        d.description.en,
        d.description.fr,
        d.description.ar,
        d.hours.en,
        d.hours.fr,
        d.hours.ar,
        d.menuNote.en,
        d.menuNote.fr,
        d.menuNote.ar,
        JSON.stringify(d.menuCategories),
        d.hoursConfirmed ? 1 : 0,
        d.photoId,
        d.imageUrl,
        i + 1
      );
    }
  }

  // 6. Seed Event Spaces
  if (Number(counts?.ev_c || 0) < INITIAL_EVENT_SPACES.length) {
    const insertEv = db.prepare(
      `INSERT OR IGNORE INTO event_spaces (
        id, name_en, name_fr, name_ar, category,
        description_en, description_fr, description_ar,
        setup_options_json, capacity_note_en, capacity_note_fr, capacity_note_ar,
        capacity_confirmed, image_url, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );
    for (let i = 0; i < INITIAL_EVENT_SPACES.length; i++) {
      const ev = INITIAL_EVENT_SPACES[i];
      await insertEv.run(
        ev.id,
        ev.name.en,
        ev.name.fr,
        ev.name.ar,
        ev.category,
        ev.description.en,
        ev.description.fr,
        ev.description.ar,
        JSON.stringify(ev.setupOptions),
        ev.capacityNote.en,
        ev.capacityNote.fr,
        ev.capacityNote.ar,
        ev.capacityConfirmed ? 1 : 0,
        ev.imageUrl,
        i + 1
      );
    }
  }

  // 7. Seed Configurable Hotel Services (rates editable by management; complimentary items marked 0 DZD)
  if (Number(counts?.svc_c || 0) === 0) {
    const insertSvc = db.prepare(
      `INSERT OR IGNORE INTO hotel_services (
        code, name_en, name_fr, name_ar, category,
        description_en, description_fr, description_ar,
        price, billing, is_offered, is_enabled, schedule
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?)`
    );

    await insertSvc.run(
      'wifi-haut-debit',
      'Complimentary High-Speed Wi-Fi',
      'Wi-Fi Haut Débit Offert',
      'واي فاي عالي السرعة مجاني',
      'Connectivity',
      'Complimentary wireless access throughout guest rooms and common spaces.',
      'Accès sans fil offert dans toutes les chambres et espaces communs.',
      'اتصال لاسلكي مجاني في جميع الغرف والمرافق المشتركة.',
      0,
      'per_stay',
      '24h/24'
    );
    await insertSvc.run(
      'reception-24h',
      '24-Hour Reception & Heritage Concierge',
      'Réception 24h/24 & Conciergerie',
      'استقبال على مدار الساعة وخدمة الكونسيرج',
      'Hospitality',
      'Front desk welcome, local Cherchell orientation, and stay coordination.',
      'Accueil permanent, conseils culturels sur Cherchell et suivi du séjour.',
      'استقبال دائم وإرشاد سياحي لمعالم شرشال ومتابعة شؤون الإقامة.',
      0,
      'per_stay',
      '24h/24'
    );
    await insertSvc.run(
      'lit-bebe',
      'Baby Crib on Request',
      'Lit Bébé sur Demande',
      'سرير أطفال عند الطلب',
      'Family',
      'Prepared in-room prior to arrival upon advance request (subject to availability).',
      'Installé en chambre avant votre arrivée sur demande préalable (selon disponibilité).',
      'يُجهز في الغرفة قبل الوصول بناءً على طلب مسبق (حسب التوفر).',
      0,
      'per_stay',
      'Sur demande'
    );
    await insertSvc.run(
      'depart-tardif',
      'Late Check-Out Request',
      'Demande de Départ Tardif',
      'طلب مغادرة متأخرة',
      'Hospitality',
      'Subject to same-day availability; fee configurable by hotel management.',
      'Selon disponibilité du jour ; tarif configurable par la direction.',
      'حسب التوفر في نفس اليوم؛ الرسوم قابلة للتحديد من طرف الإدارة.',
      2500,
      'per_stay',
      'Sur confirmation'
    );
  }

  // 8. Seed Hotel General Settings & AI Config
  if (Number(counts?.cfg_c || 0) === 0) {
    await db
      .prepare(`INSERT OR IGNORE INTO hotel_settings (key, value_json) VALUES ('general', ?)`)
      .run(JSON.stringify(DEFAULT_CESAREE_SETTINGS));
    await db
      .prepare(`INSERT OR IGNORE INTO hotel_settings (key, value_json) VALUES ('ai_config', ?)`)
      .run(JSON.stringify(DEFAULT_AI_CONCIERGE_SETTINGS));
  } else {
    await db
      .prepare(`INSERT OR IGNORE INTO hotel_settings (key, value_json) VALUES ('ai_config', ?)`)
      .run(JSON.stringify(DEFAULT_AI_CONCIERGE_SETTINGS));
  }

  // 9. Seed CMS Sections
  if (Number(counts?.cms_c || 0) === 0) {
    const insertCms = db.prepare(
      `INSERT OR IGNORE INTO cms_content (section_key, draft_json, published_json) VALUES (?, ?, ?)`
    );
    for (const [key, val] of Object.entries(DEFAULT_CMS_SECTIONS)) {
      const json = JSON.stringify(val);
      await insertCms.run(key, json, json);
    }
  }

  // 10. Seed Multilingual Grounded FAQs
  if (Number(counts?.faq_c || 0) === 0) {
    const insertFaq = db.prepare(
      `INSERT INTO ai_faqs (
        category, question_en, question_fr, question_ar,
        answer_en, answer_fr, answer_ar, is_active, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`
    );

    await insertFaq.run(
      'Location',
      'Where is Hôtel Césarée located in Cherchell?',
      'Où se situe l’Hôtel Césarée à Cherchell ?',
      'أين يقع فندق سيزاري في شرشال؟',
      'Hôtel Césarée is located on Rue Abdelhak Noufi in the historic center of Cherchell (Tipasa Province, Algeria), near the Roman Square and the National Public Museum of Cherchell.',
      'L’Hôtel Césarée se situe Rue Abdelhak Noufi, en plein centre historique de Cherchell (Wilaya de Tipasa, Algérie), à proximité de la Place Romaine et du Musée Public National de Cherchell.',
      'يقع فندق سيزاري في شارع عبد الحق نوفي بوسط مدينة شرشال التاريخي (ولاية تيبازة، الجزائر)، بالقرب من الساحة الرومانية والمتحف العمومي الوطني لشرشال.',
      1
    );
    await insertFaq.run(
      'Booking',
      'How are reservations confirmed and paid?',
      'Comment s’effectuent la confirmation et le règlement d’une réservation ?',
      'كيف يتم تأكيد الحجز والدفع؟',
      'Every online request is checked against live room inventory and receives a CS-* reference number. Settlement takes place on arrival at reception unless otherwise arranged.',
      'Chaque demande en ligne est vérifiée selon la disponibilité réelle des chambres et reçoit une référence CS-*. Le règlement s’effectue à la réception lors de l’arrivée, sauf accord spécifique.',
      'يُتحقق من كل طلب حجز عبر الموقع وفق التوفر الفعلي للغرف ويصدر له رقم مرجعي CS-*. يتم السداد في مكتب الاستقبال عند الوصول ما لم يُتفق على خلاف ذلك.',
      2
    );
    await insertFaq.run(
      'Heritage',
      'When was Hôtel Césarée renovated?',
      'Quand l’Hôtel Césarée a-t-il été rénové ?',
      'متى تم تجديد فندق سيزاري؟',
      'Carrying an architectural legacy dating back to circa 1910, Hôtel Césarée underwent a comprehensive restoration preserving its historic facade and reopened in September 2024.',
      'Portant une mémoire architecturale remontant au début du XXe siècle (vers 1910), l’Hôtel Césarée a bénéficié d’une réhabilitation complète préservant sa façade historique et a rouvert ses portes en septembre 2024.',
      'يحمل فندق سيزاري إرثاً معمارياً يعود إلى مطلع القرن العشرين (حوالي 1910)، وقد خضع لترميم شامل حافظ على واجهته التاريخية وأعيد افتتاحه في سبتمبر 2024.',
      3
    );
    await insertFaq.run(
      'Events',
      'Can we host business meetings or private receptions at the hotel?',
      'Peut-on organiser une réunion ou une réception à l’Hôtel Césarée ?',
      'هل يمكن تنظيم اجتماعات أو حفلات استقبال في الفندق؟',
      'Yes. You may submit an event inquiry through our dedicated Events page specifying your date, estimated attendance, and setup preferences so hotel management can prepare a tailored proposal.',
      'Oui. Vous pouvez transmettre une demande dédiée depuis notre page Événements en précisant la date souhaitée, le nombre estimé de participants et la configuration afin que la direction établisse une proposition sur mesure.',
      'نعم، يمكنكم إرسال طلب عبر صفحة الفعاليات المخصصة مع تحديد التاريخ والعدد التقديري والترتيب المطلوب لتتواصل معكم إدارة الفندق بعرض مخصص.',
      4
    );
  }

  // 11. Seed one clean active promotional campaign (editable/deletable by management)
  const promoRow = (await db.prepare(`SELECT COUNT(*) as c FROM promotions`).get()) as { c: number };
  if (Number(promoRow?.c || 0) === 0) {
    const today = getAlgiersToday();
    await db
      .prepare(
        `INSERT INTO promotions (
          title_en, title_fr, title_ar, code,
          description_en, description_fr, description_ar,
          image_url, discount_type, discount_value,
          start_date, end_date, applicable_rooms_json, booking_conditions,
          min_nights, is_active, show_on_website
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'percentage', 10, ?, ?, '[]', ?, 2, 1, 1)`
      )
      .run(
        'Cherchell Cultural Stay — 2+ Nights',
        'Escapade Culturelle à Cherchell — 2 Nuits & Plus',
        'إقامة ثقافية في شرشال — ليلتان فأكثر',
        'CESAREE10',
        'Enjoy a 10% direct privilege on stays of two nights or more when reserving directly on the Hôtel Césarée platform (editable by hotel management).',
        'Bénéficiez de 10 % de remise privilège pour tout séjour de deux nuits minimum réservé en direct sur le site officiel (offre configurable par la direction).',
        'استفد من خصم مباشر بنسبة 10٪ للإقامات لمدة ليلتين فأكثر عند الحجز المباشر عبر الموقع الرسمي (عرض قابل للتعديل من الإدارة).',
        '/images/balcony-lighthouse-view.jpg',
        addDays(today, -7),
        addDays(today, 365),
        'Séjour minimum 2 nuits · Offre modifiable depuis l’administration PMS'
      );
  }
}
