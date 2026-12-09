import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Compass,
  Crosshair,
  ExternalLink,
  LocateFixed,
  Maximize2,
  Minus,
  Navigation,
  Plus,
} from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import {
  CESAREE_HOTEL_POSITION,
  VERIFIED_CHERCHELL_PLACES,
  buildHotelNavigationUrl,
  buildOsmDirectionsUrl,
  type MapLatLng,
  type VerifiedCherchellPlace,
  type VerifiedCherchellPlaceId,
} from '../lib/mapNavigation';

type MapStyleMode = 'editorial' | 'satellite' | 'minimal';

interface CherchellMapProps {
  selectedPlaceId?: VerifiedCherchellPlaceId;
  onSelectPlace?: (id: VerifiedCherchellPlaceId) => void;
  heightClass?: string;
}

const DEFAULT_OVERVIEW_CENTER: [number, number] = [36.6081, 2.1878];
const DEFAULT_OVERVIEW_ZOOM = 15;

const LANDMARK_INDEX: Record<VerifiedCherchellPlaceId, string> = {
  'hotel-cesaree': 'HC',
  'place-romaine': '01',
  'musee-cherchell': '02',
  'phare-cherchell': '03',
  'theatre-romain': '04',
  'thermes-ouest': '05',
};

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function buildHotelDivIcon(label: string, isActive: boolean): L.DivIcon {
  const safeLabel = escapeHtml(label);
  return L.divIcon({
    className: 'cs-leaflet-div-icon',
    iconSize: [148, 72],
    iconAnchor: [74, 47],
    html: `
      <div class="cs-pin-hotel ${isActive ? 'is-active' : ''}" role="img" aria-label="${safeLabel}">
        <span class="cs-pin-hotel-halo" aria-hidden="true"></span>
        <span class="cs-pin-hotel-ring">
          <img
            src="/brand/hotel-cesaree-logo-160.webp"
            alt=""
            width="28"
            height="28"
            onerror="this.onerror=null;this.src='/brand/hotel-cesaree-logo-transparent.png';"
          />
        </span>
        <span class="cs-pin-hotel-tip" aria-hidden="true"></span>
        <span class="cs-pin-hotel-label">${safeLabel}</span>
      </div>
    `,
  });
}

function buildLandmarkDivIcon(code: string, isActive: boolean): L.DivIcon {
  return L.divIcon({
    className: 'cs-leaflet-div-icon',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    html: `
      <div class="cs-pin-landmark ${isActive ? 'is-active' : ''}">
        <span>${escapeHtml(code)}</span>
      </div>
    `,
  });
}

function buildUserDivIcon(): L.DivIcon {
  return L.divIcon({
    className: 'cs-leaflet-div-icon',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    html: `
      <div class="cs-pin-user" aria-label="Ma position">
        <span class="cs-pin-user-pulse"></span>
        <span class="cs-pin-user-core"></span>
      </div>
    `,
  });
}

export function CherchellMap({
  selectedPlaceId = 'hotel-cesaree',
  onSelectPlace,
  heightClass = 'h-[400px] sm:h-[460px] lg:h-[540px]',
}: CherchellMapProps) {
  const { locale, t, pick } = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const overlayLayerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<VerifiedCherchellPlaceId, L.Marker>>(new Map());
  const userMarkerRef = useRef<L.Marker | null>(null);
  const sightlineRef = useRef<L.Polyline | null>(null);
  const onSelectRef = useRef(onSelectPlace);
  onSelectRef.current = onSelectPlace;

  const [internalSelected, setInternalSelected] =
    useState<VerifiedCherchellPlaceId>(selectedPlaceId);
  const [styleMode, setStyleMode] = useState<MapStyleMode>('editorial');
  const [osmFallback, setOsmFallback] = useState(false);
  const [userPos, setUserPos] = useState<MapLatLng | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [tileCountLoaded, setTileCountLoaded] = useState(false);

  useEffect(() => {
    setInternalSelected(selectedPlaceId);
  }, [selectedPlaceId]);

  const effectiveSelected = onSelectPlace ? selectedPlaceId : internalSelected;

  const selectPlace = useCallback(
    (id: VerifiedCherchellPlaceId) => {
      setInternalSelected(id);
      onSelectRef.current?.(id);
    },
    []
  );

  const labels = useMemo(() => {
    if (locale === 'ar') {
      return {
        plan: 'خريطة',
        satellite: 'قمر صناعي',
        minimal: 'مبسّط',
        overview: 'عرض شامل',
        atlasTag: 'شرشال · قيصرية القديمة',
        hotelLabel: 'فندق سيزاري',
        routeShort: 'المسار',
        geoDenied: 'تعذر تحديد موقعك. يمكنك فتح المسار مباشرة عبر خرائط Google.',
        categories: {
          hotel: 'الفندق',
          square: 'ساحة تاريخية',
          heritage: 'معلم أثري',
          maritime: 'واجهة بحرية',
        } as Record<VerifiedCherchellPlace['category'], string>,
      };
    }
    if (locale === 'en') {
      return {
        plan: 'Map',
        satellite: 'Satellite',
        minimal: 'Relief',
        overview: 'Fit all',
        atlasTag: 'CHERCHELL · ANCIENT CAESAREA',
        hotelLabel: 'Hôtel Césarée',
        routeShort: 'Directions',
        geoDenied: 'Location access unavailable. Open directions directly in Google Maps.',
        categories: {
          hotel: 'Historic Hotel',
          square: 'Historic Square',
          heritage: 'Archaeological Site',
          maritime: 'Coastal Landmark',
        } as Record<VerifiedCherchellPlace['category'], string>,
      };
    }
    return {
      plan: 'Plan',
      satellite: 'Satellite',
      minimal: 'Relief',
      overview: 'Vue d’ensemble',
      atlasTag: 'CHERCHELL · CÉSARÉE ANTIQUE',
      hotelLabel: 'Hôtel Césarée',
      routeShort: 'Itinéraire',
      geoDenied: 'Position indisponible. Ouvrez l’itinéraire directement sur Google Maps.',
      categories: {
        hotel: 'Demeure Historique',
        square: 'Esplanade Historique',
        heritage: 'Site Archéologique',
        maritime: 'Repère Maritime',
      } as Record<VerifiedCherchellPlace['category'], string>,
    };
  }, [locale]);

  const fitAllLandmarks = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const bounds = L.latLngBounds(
      VERIFIED_CHERCHELL_PLACES.map((p) => [p.position.lat, p.position.lng] as [number, number])
    );
    map.fitBounds(bounds, { padding: [52, 52], maxZoom: 16, animate: true, duration: 0.65 });
  }, []);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: DEFAULT_OVERVIEW_CENTER,
      zoom: DEFAULT_OVERVIEW_ZOOM,
      minZoom: 12,
      maxZoom: 18,
      scrollWheelZoom: false,
      zoomControl: false,
      attributionControl: false,
    });

    mapRef.current = map;

    // Create sculpted HTML markers for Hôtel Césarée & all verified Cherchell landmarks
    VERIFIED_CHERCHELL_PLACES.forEach((place) => {
      const isHotel = place.id === 'hotel-cesaree';
      const marker = L.marker([place.position.lat, place.position.lng], {
        icon: isHotel
          ? buildHotelDivIcon(labels.hotelLabel, true)
          : buildLandmarkDivIcon(LANDMARK_INDEX[place.id], false),
        zIndexOffset: isHotel ? 600 : 120,
        keyboard: true,
        title: place.name.fr,
      }).addTo(map);

      if (!isHotel) {
        marker.bindTooltip(`${LANDMARK_INDEX[place.id]} · ${place.name.fr}`, {
          direction: 'top',
          offset: [0, -16],
          className: 'cs-map-tooltip',
          opacity: 1,
        });
      }

      marker.on('click', () => {
        selectPlace(place.id);
      });

      markersRef.current.set(place.id, marker);
    });

    // Ensure proper tile sizing after fonts / reveal animations settle
    const resizeTimer = window.setTimeout(() => {
      map.invalidateSize();
    }, 320);

    return () => {
      window.clearTimeout(resizeTimer);
      map.remove();
      mapRef.current = null;
      baseLayerRef.current = null;
      overlayLayerRef.current = null;
      userMarkerRef.current = null;
      sightlineRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  // Switch free, zero-API-key tile providers cleanly with automatic OSM -> Esri fallback
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
      baseLayerRef.current = null;
    }
    if (overlayLayerRef.current) {
      map.removeLayer(overlayLayerRef.current);
      overlayLayerRef.current = null;
    }

    let tileErrors = 0;
    let base: L.TileLayer;

    if (styleMode === 'satellite') {
      base = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
        }
      );
      const refOverlay = L.tileLayer(
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        {
          maxZoom: 18,
          opacity: 0.9,
        }
      );
      base.addTo(map);
      refOverlay.addTo(map);
      overlayLayerRef.current = refOverlay;
    } else if (styleMode === 'minimal' || (styleMode === 'editorial' && osmFallback)) {
      const url =
        styleMode === 'minimal'
          ? 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}'
          : 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}';
      base = L.tileLayer(url, {
        maxZoom: 18,
      });
      base.addTo(map);
    } else {
      // Primary Editorial Atlas: OpenStreetMap detailed streets & Roman theatre footprints
      // styled via warm limestone / deep cypress CSS cartography grading (zero API key required)
      base = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
      });
      base.on('tileerror', () => {
        tileErrors += 1;
        if (tileErrors >= 4) {
          setOsmFallback(true);
        }
      });
      base.addTo(map);
    }

    base.on('tileload', () => {
      setTileCountLoaded(true);
    });

    baseLayerRef.current = base;
  }, [styleMode, osmFallback]);

  // Keep marker icons, localized tooltips, and brass sightline in sync with active selection & language
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    VERIFIED_CHERCHELL_PLACES.forEach((place) => {
      const marker = markersRef.current.get(place.id);
      if (!marker) return;
      const isHotel = place.id === 'hotel-cesaree';
      const isActive = place.id === effectiveSelected;

      marker.setIcon(
        isHotel
          ? buildHotelDivIcon(labels.hotelLabel, isActive)
          : buildLandmarkDivIcon(LANDMARK_INDEX[place.id], isActive)
      );
      marker.setZIndexOffset(isHotel ? 600 : isActive ? 450 : 120);

      if (!isHotel) {
        marker.setTooltipContent(`${LANDMARK_INDEX[place.id]} · ${pick(place.name)}`);
      }
    });

    // Clear previous sightline
    if (sightlineRef.current) {
      map.removeLayer(sightlineRef.current);
      sightlineRef.current = null;
    }

    const active = VERIFIED_CHERCHELL_PLACES.find((p) => p.id === effectiveSelected);
    if (!active) return;

    if (active.id === 'hotel-cesaree') {
      map.flyTo(DEFAULT_OVERVIEW_CENTER, DEFAULT_OVERVIEW_ZOOM, {
        duration: 0.65,
      });
    } else {
      // Subtle dashed antique-brass bearing line connecting Hôtel Césarée -> selected heritage site
      sightlineRef.current = L.polyline(
        [
          [CESAREE_HOTEL_POSITION.lat, CESAREE_HOTEL_POSITION.lng],
          [active.position.lat, active.position.lng],
        ],
        {
          color: styleMode === 'satellite' ? '#F0D693' : '#946D26',
          weight: 2,
          opacity: 0.85,
          dashArray: '5 7',
          lineCap: 'round',
        }
      ).addTo(map);

      // Frame both Hôtel Césarée and the selected Cherchell landmark gracefully
      const bounds = L.latLngBounds([
        [CESAREE_HOTEL_POSITION.lat, CESAREE_HOTEL_POSITION.lng],
        [active.position.lat, active.position.lng],
      ]);
      map.fitBounds(bounds, {
        padding: [68, 68],
        maxZoom: 16,
        animate: true,
        duration: 0.65,
      });
    }
  }, [effectiveSelected, locale, labels.hotelLabel, pick, styleMode]);

  // Render user location marker when located
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }
    if (userPos) {
      userMarkerRef.current = L.marker([userPos.lat, userPos.lng], {
        icon: buildUserDivIcon(),
        zIndexOffset: 500,
      }).addTo(map);
    }
  }, [userPos]);

  const handleLocate = () => {
    if (!navigator.geolocation) {
      setGeoNotice(labels.geoDenied);
      return;
    }
    setGeoNotice('');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(coords);
        setLocating(false);
        mapRef.current?.flyTo([coords.lat, coords.lng], 14, { duration: 0.75 });
      },
      () => {
        setLocating(false);
        setGeoNotice(labels.geoDenied);
      },
      { timeout: 6000 }
    );
  };

  const activePlace =
    VERIFIED_CHERCHELL_PLACES.find((p) => p.id === effectiveSelected) ||
    VERIFIED_CHERCHELL_PLACES[0];

  const paneFilterClass =
    styleMode === 'editorial'
      ? 'cs-map-editorial'
      : styleMode === 'minimal'
        ? 'cs-map-minimal'
        : 'cs-map-satellite';

  const attributionText =
    styleMode === 'satellite'
      ? '© Esri · World Imagery · Leaflet'
      : styleMode === 'minimal' || osmFallback
        ? '© Esri · Leaflet'
        : '© OpenStreetMap · Leaflet';

  return (
    <div
      data-testid="cherchell-map"
      className="relative z-0 isolate border border-hairline-strong bg-surface-card cs-shadow-elevated overflow-hidden rounded-[2px]"
    >
      {/* Executive Deep Cypress Top Chrome */}
      <div className="px-3 sm:px-4 py-2.5 bg-[#1B140E] text-[#F6F0E6] border-b border-[#DAB45F]/28 flex flex-wrap items-center justify-between gap-2">
        {/* Segmented Cartography Style Switcher */}
        <div
          role="group"
          aria-label="Style de carte"
          className="inline-flex items-center p-0.5 bg-[#100B08] border border-[#DAB45F]/28 rounded-[2px]"
        >
          {(
            [
              ['editorial', labels.plan],
              ['satellite', labels.satellite],
              ['minimal', labels.minimal],
            ] as const
          ).map(([mode, text]) => (
            <button
              key={mode}
              type="button"
              data-testid={`map-mode-${mode}`}
              onClick={() => setStyleMode(mode)}
              className={`px-2.5 sm:px-3 py-1 text-[11px] sm:text-xs font-medium rounded-[1px] transition-colors cursor-pointer ${
                styleMode === mode
                  ? 'bg-[#DAB45F] text-[#110C08] font-semibold shadow-sm'
                  : 'text-[#D6CFC2] hover:text-[#FAF6EE]'
              }`}
            >
              {text}
            </button>
          ))}
        </div>

        {/* Utility Actions & Direct Route CTA */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              selectPlace('hotel-cesaree');
              mapRef.current?.flyTo([CESAREE_HOTEL_POSITION.lat, CESAREE_HOTEL_POSITION.lng], 16, {
                duration: 0.55,
              });
            }}
            title={t.location.centerHotel}
            aria-label={t.location.centerHotel}
            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#EAE3D5] hover:text-[#DAB45F] border border-[#F6F0E6]/16 hover:border-[#DAB45F]/55 bg-[#140F0A] rounded-[2px] transition-colors cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-[#DAB45F]" />
            <span className="hidden xl:inline">{t.location.centerHotel}</span>
          </button>

          <button
            type="button"
            onClick={fitAllLandmarks}
            title={labels.overview}
            aria-label={labels.overview}
            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#EAE3D5] hover:text-[#DAB45F] border border-[#F6F0E6]/16 hover:border-[#DAB45F]/55 bg-[#140F0A] rounded-[2px] transition-colors cursor-pointer"
          >
            <Maximize2 className="w-3.5 h-3.5 text-[#DAB45F]" />
            <span className="hidden 2xl:inline">{labels.overview}</span>
          </button>

          <button
            type="button"
            onClick={handleLocate}
            disabled={locating}
            title={t.location.myLocation}
            aria-label={t.location.myLocation}
            className="h-8 px-2.5 inline-flex items-center gap-1.5 text-[11px] font-medium text-[#EAE3D5] hover:text-[#DAB45F] border border-[#F6F0E6]/16 hover:border-[#DAB45F]/55 bg-[#140F0A] rounded-[2px] transition-colors cursor-pointer disabled:opacity-45"
          >
            <LocateFixed className={`w-3.5 h-3.5 text-[#DAB45F] ${locating ? 'animate-pulse' : ''}`} />
            <span className="hidden md:inline">{t.location.myLocation}</span>
          </button>

          <a
            href={buildHotelNavigationUrl(userPos)}
            target="_blank"
            rel="noopener noreferrer"
            className="h-8 px-2.5 sm:px-3 inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold bg-gradient-to-b from-[#E2C176] to-[#CFA854] text-[#110C08] hover:brightness-105 rounded-[2px] transition-all"
          >
            <Navigation className="w-3.5 h-3.5 shrink-0" />
            <span className="sm:hidden">{labels.routeShort}</span>
            <span className="hidden sm:inline">{t.location.directionsGoogle}</span>
          </a>
        </div>
      </div>

      {/* Interactive Cartographic Canvas */}
      <div className={`relative w-full ${heightClass} overflow-hidden bg-[#E5DEC9] dark:bg-[#120D09] ${paneFilterClass}`}>
        <div ref={containerRef} className="w-full h-full z-0" />

        {/* Subtle Inner Architectural Brass Vignette Border */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[400] shadow-[inset_0_0_0_1px_rgba(27, 20, 14,0.12),inset_0_18px_28px_-22px_rgba(17, 12, 8,0.45)]"
        />

        {/* Top-Start Editorial Compass & Atlas Badge */}
        <div className="pointer-events-none absolute top-3 start-3 z-[410] inline-flex items-center gap-2 px-2.5 py-1.5 bg-[#1B140E]/90 text-[#FAF6EE] border border-[#DAB45F]/38 backdrop-blur-md rounded-[2px] shadow-md">
          <Compass className="w-3.5 h-3.5 text-[#DAB45F] shrink-0" aria-hidden="true" />
          <span className="text-[10px] font-medium tracking-[0.14em] uppercase leading-none">
            {labels.atlasTag}
          </span>
        </div>

        {/* Custom Architectural Zoom Controls (Top-End) */}
        <div className="absolute top-3 end-3 z-[410] flex flex-col border border-[#DAB45F]/40 bg-[#1B140E]/92 backdrop-blur-md rounded-[2px] overflow-hidden shadow-lg">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label="Zoom +"
            className="w-8 h-8 flex items-center justify-center text-[#FAF6EE] hover:bg-[#DAB45F] hover:text-[#110C08] border-b border-[#DAB45F]/25 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label="Zoom −"
            className="w-8 h-8 flex items-center justify-center text-[#FAF6EE] hover:bg-[#DAB45F] hover:text-[#110C08] transition-colors cursor-pointer"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Minimal Legal Attribution Badge */}
        <div
          dir="ltr"
          className="absolute bottom-2.5 end-2.5 z-[410] px-2 py-0.5 text-[10px] bg-[#FAF7F2]/88 dark:bg-[#150F0B]/88 text-[#46423A] dark:text-[#CFC7B8] border border-[#1B140E]/12 backdrop-blur-sm rounded-[2px] pointer-events-none"
        >
          {attributionText}
        </div>

        {/* Subtle Shimmer Indicator Until Initial Tiles Arrive */}
        {!tileCountLoaded && (
          <div className="pointer-events-none absolute inset-0 z-[405] flex items-center justify-center bg-[#EAE3D3]/65 dark:bg-[#120D09]/65">
            <span className="px-3 py-1.5 text-xs font-serif bg-[#1B140E] text-[#DAB45F] border border-[#DAB45F]/35">
              Cherchell…
            </span>
          </div>
        )}
      </div>

      {/* Scrollable Quick Heritage Landmark Selector Strip */}
      <div className="px-3 sm:px-4 py-2.5 border-t border-hairline bg-stone-canvas/75 overflow-x-auto cs-scrollbar-none">
        <div className="flex items-center sm:flex-wrap gap-1.5 min-w-max sm:min-w-0">
          {VERIFIED_CHERCHELL_PLACES.map((place) => {
            const isHotel = place.id === 'hotel-cesaree';
            const active = place.id === effectiveSelected;
            const shortName =
              place.id === 'place-romaine'
                ? locale === 'ar'
                  ? 'الساحة الرومانية'
                  : locale === 'en'
                    ? 'Roman Square'
                    : 'Place Romaine'
                : place.id === 'musee-cherchell'
                  ? locale === 'ar'
                    ? 'متحف شرشال'
                    : locale === 'en'
                      ? 'National Museum'
                      : 'Musée National'
                  : place.id === 'phare-cherchell'
                    ? locale === 'ar'
                      ? 'المنارة والميناء'
                      : locale === 'en'
                        ? 'Lighthouse & Port'
                        : 'Phare & Port'
                    : place.id === 'theatre-romain'
                      ? locale === 'ar'
                        ? 'المسرح الروماني'
                        : locale === 'en'
                          ? 'Roman Theatre'
                          : 'Théâtre Romain'
                      : place.id === 'thermes-ouest'
                        ? locale === 'ar'
                          ? 'الحمامات الرومانية'
                          : locale === 'en'
                            ? 'Roman Baths'
                            : 'Thermes de l’Ouest'
                        : pick(place.name);
            return (
              <button
                key={place.id}
                type="button"
                onClick={() => selectPlace(place.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium border rounded-[2px] transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1B140E] text-[#FAF6EE] border-[#1B140E] dark:border-[#DAB45F]'
                    : 'bg-surface-card text-iron-ink border-hairline hover:border-brass'
                }`}
              >
                <span
                  className={`text-[10px] font-semibold tabular-nums ${
                    active ? 'text-[#DAB45F]' : 'text-brass'
                  }`}
                >
                  {isHotel ? '★' : LANDMARK_INDEX[place.id]}
                </span>
                <span>{shortName}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Editorial Active Landmark Details Strip */}
      <div className="px-4 py-3.5 border-t border-hairline bg-alabaster flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
        <div className="space-y-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] bg-[#1B140E] text-[#DAB45F] rounded-[2px]">
              {activePlace.id === 'hotel-cesaree'
                ? labels.categories.hotel
                : `${LANDMARK_INDEX[activePlace.id]} · ${labels.categories[activePlace.category]}`}
            </span>
            <span className="font-serif text-sm sm:text-[15px] text-iron-ink">
              {pick(activePlace.name)}
            </span>
          </div>
          <p className="text-stone-muted leading-relaxed">{pick(activePlace.description)}</p>
          {geoNotice && <p className="text-[11px] text-crimson pt-0.5">{geoNotice}</p>}
        </div>

        <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
          <span dir="ltr" className="text-[11px] text-stone-muted tabular-nums font-medium">
            {activePlace.position.lat.toFixed(4)}° N · {activePlace.position.lng.toFixed(4)}° E
          </span>
          <a
            href={buildOsmDirectionsUrl(userPos)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] text-brass hover:underline"
          >
            <span>{t.location.directionsOsm}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>
    </div>
  );
}
