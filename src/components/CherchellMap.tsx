import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, ExternalLink, Layers, LocateFixed, Navigation } from 'lucide-react';
import { useLocale } from '../context/LocaleContext';
import {
  CESAREE_HOTEL_POSITION,
  VERIFIED_CHERCHELL_PLACES,
  buildHotelNavigationUrl,
  buildOsmDirectionsUrl,
  type MapLatLng,
  type VerifiedCherchellPlaceId,
} from '../lib/mapNavigation';

interface CherchellMapProps {
  selectedPlaceId?: VerifiedCherchellPlaceId;
  onSelectPlace?: (id: VerifiedCherchellPlaceId) => void;
  heightClass?: string;
}

export function CherchellMap({
  selectedPlaceId = 'hotel-cesaree',
  onSelectPlace,
  heightClass = 'h-[420px] lg:h-[500px]',
}: CherchellMapProps) {
  const { t, pick } = useLocale();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markersRef = useRef<Map<string, L.CircleMarker>>(new Map());

  const [satellite, setSatellite] = useState(false);
  const [userPos, setUserPos] = useState<MapLatLng | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [CESAREE_HOTEL_POSITION.lat, CESAREE_HOTEL_POSITION.lng],
      zoom: 16,
      scrollWheelZoom: false,
      zoomControl: true,
    });

    const street = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      attribution: '&copy; OpenStreetMap &copy; CARTO',
      maxZoom: 19,
    });
    street.addTo(map);
    tileLayerRef.current = street;
    mapRef.current = map;

    VERIFIED_CHERCHELL_PLACES.forEach((place) => {
      const isHotel = place.id === 'hotel-cesaree';
      const marker = L.circleMarker([place.position.lat, place.position.lng], {
        radius: isHotel ? 10 : 7,
        fillColor: isHotel ? '#7C2D2B' : '#1C2B23',
        color: isHotel ? '#D4AF63' : '#F7F4EE',
        weight: isHotel ? 3 : 2,
        fillOpacity: 0.95,
      }).addTo(map);

      marker.bindTooltip(place.name.fr, { direction: 'top', offset: [0, -8] });
      marker.on('click', () => {
        onSelectPlace?.(place.id);
      });
      markersRef.current.set(place.id, marker);
    });

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current.clear();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const nextLayer = satellite
      ? L.tileLayer(
          'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
          { attribution: '&copy; Esri', maxZoom: 19 }
        )
      : L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
          attribution: '&copy; OpenStreetMap &copy; CARTO',
          maxZoom: 19,
        });
    nextLayer.addTo(map);
    tileLayerRef.current = nextLayer;
  }, [satellite]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const place = VERIFIED_CHERCHELL_PLACES.find((p) => p.id === selectedPlaceId);
    if (place) {
      map.flyTo([place.position.lat, place.position.lng], place.id === 'hotel-cesaree' ? 16 : 16, {
        duration: 0.6,
      });
    }
  }, [selectedPlaceId]);

  const handleLocate = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserPos(coords);
        setLocating(false);
        mapRef.current?.flyTo([coords.lat, coords.lng], 14, { duration: 0.8 });
      },
      () => setLocating(false),
      { timeout: 6000 }
    );
  };

  const activePlace =
    VERIFIED_CHERCHELL_PLACES.find((p) => p.id === selectedPlaceId) || VERIFIED_CHERCHELL_PLACES[0];

  return (
    <div className="border border-hairline bg-surface-card">
      {/* Toolbar */}
      <div className="px-4 py-3 border-b border-hairline flex flex-wrap items-center justify-between gap-2 bg-alabaster">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSatellite((s) => !s)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-hairline hover:border-brass rounded-[2px] cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-brass" />
            <span>{satellite ? t.location.viewMap : t.location.viewSatellite}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectPlace?.('hotel-cesaree');
              mapRef.current?.flyTo([CESAREE_HOTEL_POSITION.lat, CESAREE_HOTEL_POSITION.lng], 16, {
                duration: 0.5,
              });
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-hairline hover:border-brass rounded-[2px] cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5 text-brass" />
            <span>{t.location.centerHotel}</span>
          </button>
          <button
            type="button"
            onClick={handleLocate}
            disabled={locating}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-hairline hover:border-brass rounded-[2px] cursor-pointer disabled:opacity-50"
          >
            <LocateFixed className="w-3.5 h-3.5 text-brass" />
            <span>{t.location.myLocation}</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={buildHotelNavigationUrl(userPos)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-cypress text-[#F7F4EE] hover:bg-cypress-deep rounded-[2px]"
          >
            <Navigation className="w-3.5 h-3.5 text-[#D4AF63]" />
            <span>{t.location.directionsGoogle}</span>
          </a>
          <a
            href={buildOsmDirectionsUrl(userPos)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-stone-muted hover:text-iron-ink border border-hairline rounded-[2px]"
          >
            <span>{t.location.directionsOsm}</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Interactive Leaflet Map Canvas */}
      <div ref={containerRef} className={`w-full ${heightClass} bg-[#E9E4D8]`} />

      {/* Selected Landmark Caption Strip */}
      <div className="px-4 py-3 border-t border-hairline bg-alabaster flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
        <div>
          <span className="font-serif text-sm text-iron-ink">{pick(activePlace.name)}</span>
          <span className="mx-2 text-hairline">|</span>
          <span className="text-stone-muted">{pick(activePlace.description)}</span>
        </div>
        <span dir="ltr" className="text-stone-muted tabular-nums shrink-0">
          {activePlace.position.lat.toFixed(4)}° N, {activePlace.position.lng.toFixed(4)}° E
        </span>
      </div>
    </div>
  );
}
