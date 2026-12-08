import type {
  DiningVenueRecord,
  EventSpaceRecord,
  HotelPhoto,
  RoomCategoryRecord,
} from '../types/hotel';

export const BRAND_LOGO_PATH = '/brand/hotel-cesaree-logo-transparent.png';
export const BRAND_LOGO_SOLID_PATH = '/brand/hotel-cesaree-logo.jpg';

// Authentic, owner-supplied photographs of Hôtel Césarée, Cherchell (zero stock imagery)
export const HOTEL_PHOTOS: HotelPhoto[] = [
  {
    id: 'facade-night',
    src: '/images/facade-night.jpg',
    figureNumber: '01',
    category: 'architecture',
    aspect: 'landscape',
    alt: {
      fr: 'Façade historique illuminée de l’Hôtel Césarée la nuit à Cherchell',
      en: 'Illuminated historic facade of Hôtel Césarée at night in Cherchell',
      ar: 'الواجهة التاريخية المضيئة لفندق سيزاري ليلاً في شرشال',
    },
    caption: {
      fr: 'Façade architecturale patrimoniale — arches en pierre, ferronnerie et entrée principale',
      en: 'Heritage architectural facade — stone arches, wrought ironwork, and main entrance',
      ar: 'الواجهة المعمارية التراثية — أقواس حجرية وأعمال حديد مطروق والمدخل الرئيسي',
    },
    locationNote: {
      fr: 'Rue Abdelhak Noufi, Cherchell',
      en: 'Rue Abdelhak Noufi, Cherchell',
      ar: 'شارع عبد الحق نوفي، شرشال',
    },
  },
  {
    id: 'balcony-lighthouse-view',
    src: '/images/balcony-lighthouse-view.jpg',
    figureNumber: '02',
    category: 'views',
    aspect: 'landscape',
    alt: {
      fr: 'Vue depuis un balcon en fer forgé de l’Hôtel Césarée sur les arbres de la place, le phare de Cherchell et la Méditerranée',
      en: 'View from a wrought-iron balcony at Hôtel Césarée overlooking the trees, Cherchell lighthouse, and the Mediterranean Sea',
      ar: 'إطلالة من شرفة الحديد المطروق بفندق سيزاري على أشجار الساحة ومنارة شرشال والبحر المتوسط',
    },
    caption: {
      fr: 'Perspective depuis les balcons — canopée de la place, phare de Cherchell et horizon méditerranéen',
      en: 'Balcony perspective — square canopy, Cherchell lighthouse, and Mediterranean horizon',
      ar: 'مشهد من الشرفات — خضرة الساحة ومنارة شرشال وأفق البحر المتوسط',
    },
    locationNote: {
      fr: 'Façade orientée Méditerranée',
      en: 'Mediterranean-facing facade',
      ar: 'الواجهة المطلة على البحر المتوسط',
    },
  },
  {
    id: 'balcony-crimson-awning',
    src: '/images/balcony-crimson-awning.jpg',
    figureNumber: '03',
    category: 'views',
    aspect: 'landscape',
    alt: {
      fr: 'Porte-fenêtre ouverte sur le balcon avec auvent bordeaux, garde-corps en fer forgé et vue mer à Cherchell',
      en: 'Open French doors onto the balcony with crimson awning, wrought-iron railing, and Cherchell sea view',
      ar: 'شرفة مفتوحة بمظلة قرمزية وسياج حديدي مطروق وإطلالة بحرية في شرشال',
    },
    caption: {
      fr: 'Ouverture sur la lumière de Cherchell — auvents bordeaux et ferronnerie d’époque',
      en: 'Opening onto Cherchell light — crimson awnings and period ironwork',
      ar: 'انفتاح على ضوء شرشال — المظلات القرمزية والحديد المطروق الأصيل',
    },
    locationNote: {
      fr: 'Étages supérieurs',
      en: 'Upper floors',
      ar: 'الطوابق العلوية',
    },
  },
  {
    id: 'room-double-classic',
    src: '/images/room-double-classic.jpg',
    figureNumber: '04',
    category: 'rooms',
    aspect: 'landscape',
    alt: {
      fr: 'Chambre Double de l’Hôtel Césarée avec tête de lit sculptée beige, liseré laiton et appliques murales',
      en: 'Double Room at Hôtel Césarée with sculpted camel headboard, brass inlay, and warm reading sconces',
      ar: 'غرفة مزدوجة في فندق سيزاري برأس سرير منحوت وتفاصيل نحاسية وإضاءة دافئة',
    },
    caption: {
      fr: 'Chambre Double — tête de lit géométrique en velours sable, détails laiton et literie immaculée',
      en: 'Double Room — geometric sand-velvet headboard, brass detailing, and crisp white linens',
      ar: 'غرفة مزدوجة — تصميم دافئ بلون الرمل وتفاصيل نحاسية وبياضات فاخرة',
    },
    locationNote: {
      fr: 'Hébergement rénové',
      en: 'Renovated accommodation',
      ar: 'غرف مجددة بالكامل',
    },
  },
  {
    id: 'room-twin-heritage',
    src: '/images/room-twin-heritage.jpg',
    figureNumber: '05',
    category: 'rooms',
    aspect: 'landscape',
    alt: {
      fr: 'Chambre Twin de l’Hôtel Césarée avec bureau en chêne clair, coffre-fort, mini-réfrigérateur, lampe en laiton et fauteuil terre cuite',
      en: 'Twin Room at Hôtel Césarée with pale oak desk, in-room safe, mini-fridge, brass dome lamp, and terracotta armchair',
      ar: 'غرفة بسريرين منفصلين في فندق سيزاري مع مكتب خشبي وخزنة وثلاجة صغيرة ومصباح نحاسي',
    },
    caption: {
      fr: 'Chambre Twin — mobilier en chêne clair, lampe coupole en laiton, coffre-fort et coin lecture',
      en: 'Twin Room — pale oak cabinetry, brass dome lamp, in-room safe, and reading corner',
      ar: 'غرفة توأم — أثاث خشبي فاتح ومصباح نحاسي وخزنة وركن جلوس مريح',
    },
    locationNote: {
      fr: 'Confort contemporain',
      en: 'Contemporary comfort',
      ar: 'راحة معاصرة',
    },
  },
  {
    id: 'room-twin-wide',
    src: '/images/room-twin-wide.jpg',
    figureNumber: '06',
    category: 'rooms',
    aspect: 'landscape',
    alt: {
      fr: 'Vue panoramique de la Chambre Twin avec grand miroir en pied, porte-bagages, bureau et voilages lumineux',
      en: 'Wide view of the Twin Room featuring full-length oak mirror, luggage bench, writing desk, and floor-to-ceiling sheer drapes',
      ar: 'منظر واسع لغرفة السريرين المنفصلين مع مرآة كاملة ومكتب وستائر شفافة',
    },
    caption: {
      fr: 'Volume lumineux — grand miroir en chêne, espace bureau et rideaux toute hauteur',
      en: 'Luminous proportions — full-length oak mirror, writing desk, and full-height drapery',
      ar: 'مساحة مشرقة — مرآة طويلة ومكتب عمل وستائر ممتدة بطول الغرفة',
    },
    locationNote: {
      fr: 'Chambre Twin',
      en: 'Twin Room',
      ar: 'غرفة توأم',
    },
  },
  {
    id: 'room-family-triple',
    src: '/images/room-family-triple.jpg',
    figureNumber: '07',
    category: 'rooms',
    aspect: 'landscape',
    alt: {
      fr: 'Chambre Familiale Triple de l’Hôtel Césarée réunissant un lit double et un lit individuel avec coin salon',
      en: 'Family Triple Room at Hôtel Césarée combining a double bed and a single bed with lounge seating',
      ar: 'غرفة عائلية ثلاثية في فندق سيزاري تضم سريراً مزدوجاً وسريراً فردياً مع ركن جلوس',
    },
    caption: {
      fr: 'Chambre Triple / Familiale — un grand lit double, un lit individuel et salon d’appoint',
      en: 'Triple / Family Room — one double bed, one single bed, and lounge corner',
      ar: 'غرفة عائلية ثلاثية — سرير مزدوج وسرير فردي وركن استراحة',
    },
    locationNote: {
      fr: 'Séjours en famille',
      en: 'Family stays',
      ar: 'إقامات عائلية',
    },
  },
  {
    id: 'room-triple-spacious',
    src: '/images/room-triple-spacious.jpg',
    figureNumber: '08',
    category: 'rooms',
    aspect: 'landscape',
    alt: {
      fr: 'Spacieuse chambre triple avec éclairage indirect en corniche, mur texturé bronze et espace bureau',
      en: 'Spacious triple accommodation with warm cove lighting, textured bronze accent wall, and oak writing desk',
      ar: 'غرفة ثلاثية فسيحة بإضاءة مخفية دافئة وجدار برونزي ومكتب خشبي',
    },
    caption: {
      fr: 'Chambre Triple Supérieure — murs texturés bronze, éclairage architectural indirect et volumes généreux',
      en: 'Superior Triple Room — textured bronze accent wall, architectural cove lighting, and generous space',
      ar: 'غرفة ثلاثية فسيحة — جدران برونزية وإضاءة معمارية دافئة ومساحات رحبة',
    },
    locationNote: {
      fr: 'Hébergement familial',
      en: 'Family wing',
      ar: 'الجناح العائلي',
    },
  },
  {
    id: 'restaurant-hall',
    src: '/images/restaurant-hall.jpg',
    figureNumber: '09',
    category: 'dining',
    aspect: 'portrait',
    alt: {
      fr: 'Salle du restaurant de l’Hôtel Césarée — sol en marbre blanc, fauteuils en velours ocre, boiseries et tableaux encadrés',
      en: 'Restaurant dining hall at Hôtel Césarée — white veined marble floor, ochre velvet seating, wall molding, and framed artworks',
      ar: 'قاعة مطعم فندق سيزاري — أرضية رخامية بيضاء وكراسي مخملية ذهبية ولوحات فنية مؤطرة',
    },
    caption: {
      fr: 'Le Restaurant Césarée — salle lumineuse en marbre blanc, assises ocre doré et tableaux dédiés à Cherchell',
      en: 'Le Restaurant Césarée — bright white-marble dining room, ochre velvet chairs, and framed Cherchell views',
      ar: 'مطعم فندق سيزاري — قاعة رخامية مشرقة ومقاعد مخملية بلون المغرة ولوحات لمدينة شرشال',
    },
    locationNote: {
      fr: 'Restauration sur place',
      en: 'On-site dining room',
      ar: 'قاعة المطعم الداخلية',
    },
  },
];

export function getPhotoById(id: string): HotelPhoto {
  return HOTEL_PHOTOS.find((p) => p.id === id) || HOTEL_PHOTOS[0];
}

// Verified room categories mapped directly to supplied authentic hotel photography.
// Operational rates & exact dimensions are CMS-managed and marked rateConfirmed=false until validated by ownership.
export const INITIAL_ROOM_CATEGORIES: RoomCategoryRecord[] = [
  {
    slug: 'chambre-balcon-vue-mer',
    editorialIndex: '01',
    category: 'balcony',
    name: {
      fr: 'Chambre Balcon Vue Phare & Méditerranée',
      en: 'Balcony Room — Lighthouse & Sea View',
      ar: 'غرفة بشرفة مطلة على المنارة والبحر',
    },
    subtitle: {
      fr: 'Balcon en fer forgé · Auvent bordeaux · Perspective maritime',
      en: 'Wrought-iron balcony · Crimson awning · Maritime perspective',
      ar: 'شرفة حديد مطروق · مظلة قرمزية · إطلالة بحرية',
    },
    summary: {
      fr: 'Ouverte par de hautes portes-fenêtres sur un balcon en fer forgé, cette chambre associe le charme de la façade historique à une perspective dégagée sur la place arborée, le phare de Cherchell et la Méditerranée.',
      en: 'Opening through tall French doors onto a wrought-iron balcony, this room pairs the historic facade with an unobstructed outlook over the tree-lined square, Cherchell lighthouse, and the Mediterranean.',
      ar: 'تفتح عبر أبواب شرفة عالية على سياج حديدي مطروق، لتجمع بين أصالة الواجهة التاريخية وإطلالة مفتوحة على الساحة الخضراء ومنارة شرشال والبحر المتوسط.',
    },
    description: {
      fr: 'Entièrement réhabilitée lors de la renaissance de l’Hôtel Césarée en 2024, cette catégorie met en valeur les ouvertures historiques de l’édifice. À l’intérieur, des tons pierre et sable, une tête de lit sculptée soulignée de laiton, un bureau en chêne clair et un éclairage chaleureux créent une atmosphère sereine au-dessus du cœur historique de Cherchell.',
      en: 'Fully renewed during Hôtel Césarée’s 2024 restoration, this category celebrates the building’s historic balconies. Inside, warm sandstone tones, a sculpted brass-accented headboard, pale oak desk, and calm lighting frame a restful stay above historic Cherchell.',
      ar: 'أُعيد تأهيل هذه الفئة بالكامل خلال تجديد فندق سيزاري عام 2024، مع الحفاظ على الشرفات التاريخية للمبنى. في الداخل، تتناغم ألوان الحجر الدافئ وتفاصيل النحاس والأثاث الخشبي الفاتح لتمنح إقامة هادئة في قلب شرشال.',
    },
    viewType: {
      fr: 'Place arborée, phare de Cherchell & mer',
      en: 'Tree-lined square, Cherchell lighthouse & sea',
      ar: 'الساحة الخضراء ومنارة شرشال والبحر',
    },
    basePrice: 13500,
    weekendPrice: 15000,
    minStay: 1,
    maxStay: 30,
    maxGuests: 2,
    beds: {
      fr: '1 grand lit double',
      en: '1 Double / Queen bed',
      ar: 'سرير مزدوج كبير',
    },
    sizeSqm: 0,
    rateConfirmed: false,
    primaryPhotoId: 'balcony-lighthouse-view',
    imageUrl: '/images/balcony-lighthouse-view.jpg',
    galleryUrls: [
      '/images/balcony-lighthouse-view.jpg',
      '/images/balcony-crimson-awning.jpg',
      '/images/room-double-classic.jpg',
    ],
    highlights: [
      {
        fr: 'Balcon privatif en fer forgé avec auvent bordeaux',
        en: 'Private wrought-iron balcony with scalloped crimson awning',
        ar: 'شرفة خاصة من الحديد المطروق مع مظلة قرمزية',
      },
      {
        fr: 'Vue dégagée sur le phare de Cherchell et la Méditerranée',
        en: 'Open view toward Cherchell lighthouse and the Mediterranean',
        ar: 'إطلالة مفتوحة نحو منارة شرشال والبحر المتوسط',
      },
      {
        fr: 'Rénovation intégrale achevée en septembre 2024',
        en: 'Complete interior renewal completed in September 2024',
        ar: 'تجديد داخلي كامل أُنجز في سبتمبر 2024',
      },
    ],
    amenities: [
      { fr: 'Climatisation individuelle', en: 'Individual climate control', ar: 'تكييف هواء مستقل' },
      { fr: 'Téléviseur écran plat', en: 'Flat-screen television', ar: 'تلفاز بشاشة مسطحة' },
      { fr: 'Wi-Fi haut débit', en: 'High-speed Wi-Fi', ar: 'واي فاي عالي السرعة' },
      { fr: 'Coffre-fort individuel', en: 'In-room safe', ar: 'خزنة شخصية' },
      { fr: 'Mini-réfrigérateur', en: 'Mini-fridge', ar: 'ثلاجة صغيرة' },
      { fr: 'Bureau en chêne clair', en: 'Pale oak writing desk', ar: 'مكتب عمل خشبي' },
    ],
    operationalRooms: 6,
    availableNow: 6,
  },
  {
    slug: 'chambre-double-classique',
    editorialIndex: '02',
    category: 'double',
    name: {
      fr: 'Chambre Double Classique',
      en: 'Classic Double Room',
      ar: 'غرفة مزدوجة كلاسيكية',
    },
    subtitle: {
      fr: 'Confort contemporain · Finitions sable & laiton · Lit double',
      en: 'Contemporary comfort · Sand & brass finishes · Double bed',
      ar: 'راحة معاصرة · تشطيبات رملية ونحاسية · سرير مزدوج',
    },
    summary: {
      fr: 'Pensée pour les séjours culturels ou professionnels à Cherchell, la Chambre Double Classique offre une literie soignée, des murs aux teintes minérales et un mobilier contemporain en bois clair.',
      en: 'Designed for cultural or business stays in Cherchell, the Classic Double Room pairs crisp bedding with mineral-toned walls and contemporary light-oak furnishings.',
      ar: 'صُممت للإقامات الثقافية والمهنية في شرشال، وتجمع الغرفة المزدوجة الكلاسيكية بين الأسرّة المريحة والجدران الهادئة والأثاث الخشبي المعاصر.',
    },
    description: {
      fr: 'Chaque détail a été sélectionné lors de la rénovation 2024 pour conjuguer calme et fonctionnalité : tête de lit tapissée avec inserts en laiton, liseuses orientables, voilages filtrant la lumière méditerranéenne, penderie complète avec coffre-fort et mini-réfrigérateur.',
      en: 'Every detail was selected during the 2024 renovation to unite calm with practicality: upholstered headboard with brass inlay, warm reading lamps, light-filtering drapery, full wardrobe with safe, and mini-fridge.',
      ar: 'اختيرت كل تفاصيل الغرفة خلال تجديد 2024 لتجمع بين الهدوء والعملية: رأس سرير مبطن بتفاصيل نحاسية، ومصابيح قراءة دافئة، وستائر ناعمة، وخزانة متكاملة مع خزنة وثلاجة صغيرة.',
    },
    viewType: {
      fr: 'Centre historique de Cherchell',
      en: 'Historic center of Cherchell',
      ar: 'وسط مدينة شرشال التاريخي',
    },
    basePrice: 10500,
    weekendPrice: 11800,
    minStay: 1,
    maxStay: 30,
    maxGuests: 2,
    beds: {
      fr: '1 grand lit double',
      en: '1 Double bed',
      ar: 'سرير مزدوج واحد',
    },
    sizeSqm: 0,
    rateConfirmed: false,
    primaryPhotoId: 'room-double-classic',
    imageUrl: '/images/room-double-classic.jpg',
    galleryUrls: [
      '/images/room-double-classic.jpg',
      '/images/room-twin-heritage.jpg',
    ],
    highlights: [
      {
        fr: 'Tête de lit architecturale capitonnée avec détail en laiton',
        en: 'Architectural upholstered headboard with brass accent bar',
        ar: 'رأس سرير معماري مبطن بلمسة نحاسية',
      },
      {
        fr: 'Éclairage d’ambiance chaleureux et liseuses indépendantes',
        en: 'Warm ambient lighting and individual bedside reading lamps',
        ar: 'إضاءة دافئة ومصابيح قراءة مستقلة بجانب السرير',
      },
      {
        fr: 'Idéale pour les voyageurs seuls ou en couple',
        en: 'Well suited for solo travelers or couples',
        ar: 'مناسبة للمسافرين الأفراد أو الأزواج',
      },
    ],
    amenities: [
      { fr: 'Climatisation individuelle', en: 'Individual climate control', ar: 'تكييف هواء مستقل' },
      { fr: 'Téléviseur écran plat', en: 'Flat-screen television', ar: 'تلفاز بشاشة مسطحة' },
      { fr: 'Wi-Fi haut débit', en: 'High-speed Wi-Fi', ar: 'واي فاي عالي السرعة' },
      { fr: 'Coffre-fort individuel', en: 'In-room safe', ar: 'خزنة شخصية' },
      { fr: 'Mini-réfrigérateur', en: 'Mini-fridge', ar: 'ثلاجة صغيرة' },
      { fr: 'Rideaux occultants & voilages', en: 'Blackout curtains & sheer drapes', ar: 'ستائر معتمة وشفافة' },
    ],
    operationalRooms: 10,
    availableNow: 10,
  },
  {
    slug: 'chambre-twin-confort',
    editorialIndex: '03',
    category: 'twin',
    name: {
      fr: 'Chambre Twin Confort',
      en: 'Comfort Twin Room',
      ar: 'غرفة توأم مريحة',
    },
    subtitle: {
      fr: 'Deux lits individuels · Espace bureau · Fauteuil de lecture',
      en: 'Two single beds · Writing desk · Reading armchair',
      ar: 'سريران منفصلان · مكتب عمل · ركن قراءة',
    },
    summary: {
      fr: 'Une chambre spacieuse dotée de deux lits séparés, d’un bureau lumineux équipé d’une lampe coupole en laiton, d’un grand miroir en pied et d’un fauteuil en velours chaleureux.',
      en: 'A well-proportioned room featuring two separate beds, a bright oak writing desk with brass dome lamp, a full-length mirror, and a velvet reading armchair.',
      ar: 'غرفة رحبة تضم سريرين منفصلين ومكتباً مضيئاً بمصباح نحاسي ومرآة كاملة ومقعد استراحة مخملي دافئ.',
    },
    description: {
      fr: 'Conçue pour accueillir deux voyageurs en toute indépendance — déplacements professionnels, amis ou séjours découverte à Cherchell — la Chambre Twin Confort réunit rangements généreux, coffre-fort, mini-réfrigérateur, porte-bagages dédié et coin café.',
      en: 'Tailored for two guests seeking independent comfort — business trips, companions, or heritage visits in Cherchell — the Comfort Twin Room brings together ample wardrobe space, safe, mini-fridge, luggage bench, and coffee nook.',
      ar: 'مناسبة لضيفين يبحثان عن الاستقلالية والراحة في رحلات العمل أو السياحة الثقافية بشرشال، مع خزانة واسعة وخزنة شخصية وثلاجة صغيرة وحامل حقائب وركن للقهوة.',
    },
    viewType: {
      fr: 'Ville historique ou cour calme',
      en: 'Historic town or quiet courtyard',
      ar: 'المدينة التاريخية أو الفناء الهادئ',
    },
    basePrice: 11200,
    weekendPrice: 12500,
    minStay: 1,
    maxStay: 30,
    maxGuests: 2,
    beds: {
      fr: '2 lits individuels',
      en: '2 Single beds',
      ar: 'سريران فرديان منفصلان',
    },
    sizeSqm: 0,
    rateConfirmed: false,
    primaryPhotoId: 'room-twin-heritage',
    imageUrl: '/images/room-twin-heritage.jpg',
    galleryUrls: [
      '/images/room-twin-heritage.jpg',
      '/images/room-twin-wide.jpg',
    ],
    highlights: [
      {
        fr: 'Deux lits individuels indépendants avec linge blanc soigné',
        en: 'Two independent single beds with crisp white linens',
        ar: 'سريران فرديان مستقلان ببياضات بيضاء ناعمة',
      },
      {
        fr: 'Coin salon avec fauteuil velours et table d’appoint cannelée',
        en: 'Lounge corner with velvet armchair and fluted brass side table',
        ar: 'ركن جلوس بمقعد مخملي وطاولة جانبية أنيقة',
      },
      {
        fr: 'Bureau de travail, miroir en pied et espace bagages',
        en: 'Dedicated writing desk, full-length mirror, and luggage bench',
        ar: 'مكتب عمل ومرآة كاملة ومساحة مخصصة للحقائب',
      },
    ],
    amenities: [
      { fr: 'Climatisation individuelle', en: 'Individual climate control', ar: 'تكييف هواء مستقل' },
      { fr: 'Téléviseur écran plat', en: 'Flat-screen television', ar: 'تلفاز بشاشة مسطحة' },
      { fr: 'Wi-Fi haut débit', en: 'High-speed Wi-Fi', ar: 'واي فاي عالي السرعة' },
      { fr: 'Coffre-fort individuel', en: 'In-room safe', ar: 'خزنة شخصية' },
      { fr: 'Mini-réfrigérateur', en: 'Mini-fridge', ar: 'ثلاجة صغيرة' },
      { fr: 'Plateau de courtoisie', en: 'Courtesy tea & coffee tray', ar: 'صينية ضيافة للشاي والقهوة' },
    ],
    operationalRooms: 8,
    availableNow: 8,
  },
  {
    slug: 'chambre-familiale-triple',
    editorialIndex: '04',
    category: 'family',
    name: {
      fr: 'Chambre Triple & Familiale',
      en: 'Triple & Family Room',
      ar: 'غرفة ثلاثية وعائلية',
    },
    subtitle: {
      fr: 'Volumes généreux · Lit double & lit individuel · Jusqu’à 3 personnes',
      en: 'Generous proportions · Double & single bed · Up to 3 guests',
      ar: 'مساحات رحبة · سرير مزدوج وسرير فردي · حتى 3 ضيوف',
    },
    summary: {
      fr: 'Conçue pour les familles et petits groupes, cette chambre spacieuse associe un grand lit double et un lit individuel dans un décor contemporain aux accents bronze et sable.',
      en: 'Designed for families and small groups, this generous room combines a double bed and a single bed within a contemporary bronze-and-sand interior.',
      ar: 'مصممة للعائلات والمجموعات الصغيرة، تجمع بين سرير مزدوج كبير وسرير فردي في تصميم معاصر بدرجات البرونز والرمل.',
    },
    description: {
      fr: 'Ses volumes ouverts permettent à chacun de profiter de son espace : grande tête de lit continue avec éclairage indirect en corniche, coin salon avec fauteuil velours, bureau complet, grand miroir et rangements adaptés aux séjours de plusieurs nuits sur la côte de Tipasa.',
      en: 'Its open proportions offer comfortable living space for every guest: continuous sculpted headboard with warm cove lighting, velvet lounge corner, full writing desk, tall mirror, and generous storage suited to multi-night stays along the Tipasa coast.',
      ar: 'توفر مساحتها الرحبة راحة تامة لكل فرد من العائلة، مع إضاءة مخفية دافئة وركن جلوس ومكتب عمل وخزائن واسعة تناسب الإقامات المتعددة على ساحل تيبازة.',
    },
    viewType: {
      fr: 'Façade ou cœur de ville',
      en: 'Facade or historic town center',
      ar: 'الواجهة أو قلب المدينة التاريخي',
    },
    basePrice: 14500,
    weekendPrice: 16200,
    minStay: 1,
    maxStay: 30,
    maxGuests: 3,
    beds: {
      fr: '1 lit double + 1 lit individuel (ou 3 lits simples selon disponibilité)',
      en: '1 Double bed + 1 Single bed (or 3 single beds subject to availability)',
      ar: 'سرير مزدوج + سرير فردي (أو 3 أسرّة فردية حسب التوفر)',
    },
    sizeSqm: 0,
    rateConfirmed: false,
    primaryPhotoId: 'room-family-triple',
    imageUrl: '/images/room-family-triple.jpg',
    galleryUrls: [
      '/images/room-family-triple.jpg',
      '/images/room-triple-spacious.jpg',
      '/images/room-twin-wide.jpg',
    ],
    highlights: [
      {
        fr: 'Configuration familiale accueillant confortablement jusqu’à 3 personnes',
        en: 'Family configuration comfortably hosting up to 3 guests',
        ar: 'توزيع عائلي مريح يستوعب حتى 3 ضيوف',
      },
      {
        fr: 'Mur d’accent bronze et éclairage architectural en corniche',
        en: 'Textured bronze accent wall and architectural cove lighting',
        ar: 'جدار برونزي وإضاءة معمارية مخفية',
      },
      {
        fr: 'Coin détente, bureau spacieux et équipements complets',
        en: 'Seating area, generous desk, and full in-room amenities',
        ar: 'ركن استراحة ومكتب واسع وتجهيزات متكاملة',
      },
    ],
    amenities: [
      { fr: 'Climatisation individuelle', en: 'Individual climate control', ar: 'تكييف هواء مستقل' },
      { fr: 'Téléviseur écran plat', en: 'Flat-screen television', ar: 'تلفاز بشاشة مسطحة' },
      { fr: 'Wi-Fi haut débit', en: 'High-speed Wi-Fi', ar: 'واي فاي عالي السرعة' },
      { fr: 'Coffre-fort individuel', en: 'In-room safe', ar: 'خزنة شخصية' },
      { fr: 'Mini-réfrigérateur', en: 'Mini-fridge', ar: 'ثلاجة صغيرة' },
      { fr: 'Bouilloire & plateau de courtoisie', en: 'Kettle & courtesy tray', ar: 'غلاية وصينية ضيافة' },
    ],
    operationalRooms: 7,
    availableNow: 7,
  },
];

// Restaurant & Salon de Thé — authentic venue data without invented menus, prices, or unverified opening hours
export const INITIAL_DINING_VENUES: DiningVenueRecord[] = [
  {
    id: 'restaurant-cesaree',
    editorialIndex: '01',
    venueType: 'restaurant',
    name: {
      fr: 'Le Restaurant Césarée',
      en: 'Le Restaurant Césarée',
      ar: 'مطعم سيزاري',
    },
    setting: {
      fr: 'Grande salle en marbre blanc · Assises ocre doré · Table de l’hôtel',
      en: 'White-marble dining hall · Ochre velvet seating · Hotel table',
      ar: 'قاعة رخامية بيضاء · مقاعد مخملية ذهبية · مائدة الفندق',
    },
    description: {
      fr: 'Dans une salle claire habillée de marbre veiné, de moulures crème et de tableaux évoquant Cherchell, Le Restaurant Césarée accueille les résidents de l’hôtel ainsi que les visiteurs pour les temps de table de la maison.',
      en: 'Set within a bright hall of veined white marble, cream paneling, and framed views of Cherchell, Le Restaurant Césarée welcomes hotel guests and visitors in an inviting dining room.',
      ar: 'في قاعة مشرقة بالرخام الأبيض والزخارف الجدارية الهادئة واللوحات المستوحاة من شرشال، يستقبل مطعم سيزاري نزلاء الفندق والزوار في أجواء أنيقة ومريحة.',
    },
    hours: {
      fr: 'Horaires de service gérés par la direction — communiqués sur confirmation à la réception',
      en: 'Service hours managed by hotel administration — confirmed directly by reception',
      ar: 'مواعيد الخدمة تُدار من قِبل الإدارة وتُؤكد مباشرة عبر مكتب الاستقبال',
    },
    hoursConfirmed: false,
    menuNote: {
      fr: 'La carte saisonnière et les tarifs de restauration sont publiés et mis à jour directement depuis l’espace d’administration de l’hôtel.',
      en: 'The seasonal menu and dining tariffs are published and updated directly from the hotel administration CMS.',
      ar: 'تُحدّث قائمة الطعام الموسمية والأسعار مباشرة عبر نظام إدارة المحتوى الخاص بالفندق.',
    },
    menuCategories: [],
    photoId: 'restaurant-hall',
    imageUrl: '/images/restaurant-hall.jpg',
  },
  {
    id: 'salon-de-the-cesaree',
    editorialIndex: '02',
    venueType: 'cafe',
    name: {
      fr: 'Le Café & Salon de Thé',
      en: 'Café & Tea Salon',
      ar: 'المقهى وصالون الشاي',
    },
    setting: {
      fr: 'Espace de convivialité · Pause matinale et après-midi à Cherchell',
      en: 'Convivial lounge · Morning coffee and afternoon tea in Cherchell',
      ar: 'فضاء ضيافة هادئ · قهوة الصباح وشاي المساء في شرشال',
    },
    description: {
      fr: 'Conçu comme un prolongement calme de la réception, le Café & Salon de Thé offre un cadre reposant pour savourer une pause café, préparer une visite archéologique ou recevoir un échange professionnel en toute discrétion.',
      en: 'Conceived as a quiet extension of the lobby, the Café & Tea Salon offers a calm setting for morning coffee, planning a visit to Cherchell’s archaeological sites, or holding an unhurried conversation.',
      ar: 'امتداد هادئ لبهو الاستقبال، يوفر المقهى وصالون الشاي أجواء مريحة لاحتساء القهوة أو التحضير لزيارة المعالم الأثرية في شرشال أو إجراء لقاءات هادئة.',
    },
    hours: {
      fr: 'Horaires d’ouverture configurables par la direction de l’établissement',
      en: 'Opening hours configurable by hotel management',
      ar: 'ساعات العمل قابلة للتحديث من طرف إدارة الفندق',
    },
    hoursConfirmed: false,
    menuNote: {
      fr: 'Sélection de boissons chaudes, rafraîchissements et douceurs à consulter sur place ou dès publication de la carte officielle.',
      en: 'Selection of hot beverages, refreshments, and pastries available on site once published by management.',
      ar: 'تشكيلة من المشروبات الساخنة والمرطبات والحلويات متاحة في المكان فور اعتماد القائمة الرسمية.',
    },
    menuCategories: [],
    photoId: 'facade-night',
    imageUrl: '/images/facade-night.jpg',
  },
];

// Event facilities — configurable from CMS; no fabricated capacities published as confirmed facts
export const INITIAL_EVENT_SPACES: EventSpaceRecord[] = [
  {
    id: 'salle-evenements-cesaree',
    name: {
      fr: 'Espace Réceptions & Conférences',
      en: 'Events & Conference Hall',
      ar: 'قاعة الفعاليات والمؤتمرات',
    },
    category: 'conference',
    description: {
      fr: 'L’Hôtel Césarée dispose d’un espace modulable dédié aux rencontres professionnelles, journées d’étude, colloques culturels et réceptions privées au cœur de Cherchell, avec possibilité d’hébergement sur place.',
      en: 'Hôtel Césarée offers a versatile venue dedicated to business meetings, study days, cultural gatherings, and private receptions in central Cherchell, paired with on-site accommodation.',
      ar: 'يوفر فندق سيزاري فضاءً مرناً مخصصاً للاجتماعات المهنية والأيام الدراسية واللقاءات الثقافية وحفلات الاستقبال الخاصة في قلب شرشال، مع إمكانية الإقامة بالموقع.',
    },
    setupOptions: [
      { fr: 'Conférences & séminaires', en: 'Conferences & seminars', ar: 'المؤتمرات والندوات' },
      { fr: 'Réunions de direction', en: 'Executive meetings', ar: 'اجتماعات الإدارة' },
      { fr: 'Réceptions privées & dîners', en: 'Private receptions & dinners', ar: 'حفلات الاستقبال والمآدب الخاصة' },
      { fr: 'Rencontres culturelles', en: 'Cultural gatherings', ar: 'اللقاءات والفعاليات الثقافية' },
    ],
    capacityNote: {
      fr: 'Capacité exacte et configurations (théâtre, U, banquet) confirmées sur demande et éditables depuis le CMS de la direction.',
      en: 'Exact capacity and seating layouts (theatre, U-shape, banquet) confirmed upon inquiry and editable from the management CMS.',
      ar: 'يتم تأكيد السعة الدقيقة وترتيبات القاعة حسب الطلب وهي قابلة للتعديل من لوحة إدارة الفندق.',
    },
    capacityConfirmed: false,
    imageUrl: '/images/restaurant-hall.jpg',
  },
  {
    id: 'privatisation-table',
    name: {
      fr: 'Déjeuners & Dîners de Groupe au Restaurant',
      en: 'Group Dining & Private Tables',
      ar: 'مآدب المجموعات والطاولات الخاصة',
    },
    category: 'reception',
    description: {
      fr: 'Pour les délégations, familles ou événements d’entreprise, la salle du restaurant peut être aménagée sur mesure en coordination avec notre équipe de direction et de restauration.',
      en: 'For visiting delegations, family gatherings, or corporate hospitality, our marble dining room can be tailored in coordination with our management and dining team.',
      ar: 'للوفود والعائلات والمؤسسات، يمكن تهيئة قاعة المطعم حسب الطلب بالتنسيق المباشر مع فريق الإدارة والمطبخ.',
    },
    setupOptions: [
      { fr: 'Déjeuners officiels & délégations', en: 'Official & delegation lunches', ar: 'مآدب الوفود الرسمية' },
      { fr: 'Célébrations familiales', en: 'Family celebrations', ar: 'المناسبات العائلية' },
      { fr: 'Pauses café & cocktails d’accueil', en: 'Coffee breaks & welcome refreshments', ar: 'استراحات القهوة والاستقبال' },
    ],
    capacityNote: {
      fr: 'Nombre de couverts et menus dédiés établis sur devis personnalisé auprès de la direction.',
      en: 'Seating count and custom menus arranged by tailored quotation with hotel management.',
      ar: 'يتم تحديد عدد المقاعد والقوائم الخاصة وفق عرض مخصص من إدارة الفندق.',
    },
    capacityConfirmed: false,
    imageUrl: '/images/facade-night.jpg',
  },
];
