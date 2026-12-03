import React, { useEffect, useMemo, useRef, useState } from 'react';
import 'leaflet/dist/leaflet.css';
import {
  AlertTriangle,
  Crosshair,
  ExternalLink,
  MapPin,
  Trash2,
} from 'lucide-react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import type { GeoCoordinates, Language } from '../../types/marketplace';
import {
  buildOpenStreetMapDirectionsUrl,
  CHLEF_DEFAULT_CENTER,
  formatCoordPair,
  isValidCoordinates,
  requestCurrentPosition,
} from '../../utils/geo';
import {
  customerPinIcon,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  storePinIcon,
} from './mapIcons';

interface MapSyncProps {
  center: GeoCoordinates;
  zoom: number;
  readOnly?: boolean;
  onMapClick?: (coords: GeoCoordinates) => void;
}

const MapController: React.FC<MapSyncProps> = ({ center, zoom, readOnly, onMapClick }) => {
  const map = useMap();

  useEffect(() => {
    map.setView([center.lat, center.lng], zoom, { animate: true });
  }, [map, center.lat, center.lng, zoom]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [map]);

  useMapEvents({
    click(e) {
      if (readOnly || !onMapClick) return;
      onMapClick({
        lat: Number(e.latlng.lat.toFixed(6)),
        lng: Number(e.latlng.lng.toFixed(6)),
      });
    },
  });

  return null;
};

interface LeafletLocationPickerProps {
  language: Language;
  value: GeoCoordinates | null;
  onChange?: (coords: GeoCoordinates) => void;
  onClear?: () => void;
  fallbackCenter?: GeoCoordinates;
  pinKind?: 'customer' | 'store';
  pinLabel?: string;
  readOnly?: boolean;
  heightClass?: string;
  title?: string;
  subtitle?: string;
  detectButtonLabel?: string;
  showDirectionsLink?: boolean;
}

export const LeafletLocationPicker: React.FC<LeafletLocationPickerProps> = ({
  language,
  value,
  onChange,
  onClear,
  fallbackCenter = CHLEF_DEFAULT_CENTER,
  pinKind = 'customer',
  pinLabel,
  readOnly = false,
  heightClass = 'h-64 sm:h-72',
  title,
  subtitle,
  detectButtonLabel,
  showDirectionsLink = false,
}) => {
  const isAr = language === 'ar';
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const markerRef = useRef<L.Marker | null>(null);

  const hasCoords = isValidCoordinates(value);
  const activeCenter = hasCoords ? value : fallbackCenter;
  const activeZoom = hasCoords ? 15 : 12;

  const icon = useMemo(
    () => (pinKind === 'store' ? storePinIcon : customerPinIcon),
    [pinKind]
  );

  const handleLocateMe = async () => {
    if (readOnly || !onChange) return;
    setGpsError(null);
    setLocating(true);
    try {
      const result = await requestCurrentPosition();
      if (result.ok) {
        onChange(result.coords);
      } else {
        setGpsError(isAr ? result.messageAr : result.messageEn);
      }
    } finally {
      setLocating(false);
    }
  };

  const markerEventHandlers = useMemo(
    () => ({
      dragend() {
        if (readOnly || !onChange) return;
        const marker = markerRef.current;
        if (marker) {
          const pos = marker.getLatLng();
          onChange({
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
          });
        }
      },
    }),
    [readOnly, onChange]
  );

  return (
    <div className="space-y-3">
      {(title || !readOnly) && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          {title && (
            <div className="space-y-0.5">
              <div className="text-sm font-bold text-[#111C17] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#0B3B2C] shrink-0" />
                <span>{title}</span>
              </div>
              {subtitle && <p className="text-xs text-[#52635B]">{subtitle}</p>}
            </div>
          )}

          {!readOnly && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={locating}
                onClick={() => void handleLocateMe()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <Crosshair className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
                <span>
                  {locating
                    ? isAr
                      ? 'جاري تحديد الموقع...'
                      : 'Locating...'
                    : detectButtonLabel ||
                      (isAr ? 'تحديد موقعي الحالي' : 'Use My Current Location')}
                </span>
              </button>

              {hasCoords && onClear && (
                <button
                  type="button"
                  onClick={() => {
                    setGpsError(null);
                    onClear();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-[#E2E7E4] hover:bg-red-50 text-xs font-semibold text-red-700 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'حذف الموقع' : 'Clear Pin'}</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {gpsError && (
        <div
          role="alert"
          className="p-3 rounded-xl bg-[#FBF6E9] border border-[#C59B38]/45 text-xs text-[#8E6B16] flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{gpsError}</span>
        </div>
      )}

      <div
        className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-[#E2E7E4] bg-[#F3F5F2] z-0`}
      >
        <MapContainer
          center={[activeCenter.lat, activeCenter.lng]}
          zoom={activeZoom}
          scrollWheelZoom={true}
          className="w-full h-full"
        >
          <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
          <MapController
            center={activeCenter}
            zoom={activeZoom}
            readOnly={readOnly}
            onMapClick={(coords) => {
              setGpsError(null);
              onChange?.(coords);
            }}
          />

          {hasCoords && (
            <Marker
              position={[value.lat, value.lng]}
              icon={icon}
              draggable={!readOnly}
              ref={markerRef}
              eventHandlers={markerEventHandlers}
            >
              {pinLabel && <Popup>{pinLabel}</Popup>}
            </Marker>
          )}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52635B]">
        <div>
          {hasCoords ? (
            <span className="font-mono-tabular text-[#0B3B2C] font-semibold">
              GPS: {formatCoordPair(value.lat, value.lng)}
              {!readOnly && (
                <span className="font-sans font-normal text-[#52635B] ms-2">
                  {isAr
                    ? '· انقر أو اسحب المؤشر لتعديل النقطة'
                    : '· Click or drag pin to fine-tune'}
                </span>
              )}
            </span>
          ) : (
            <span>
              {readOnly
                ? isAr
                  ? 'لم يتم تحديد إحداثيات GPS لهذا الموقع بعد.'
                  : 'GPS coordinates are not set for this location yet.'
                : isAr
                  ? 'اضغط "تحديد موقعي الحالي" أو انقر مباشرة على الخريطة لاختيار النقطة.'
                  : 'Click "Use My Current Location" or tap anywhere on the map to place a pin.'}
            </span>
          )}
        </div>

        {showDirectionsLink && hasCoords && (
          <a
            href={buildOpenStreetMapDirectionsUrl(value)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3B2C] hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{isAr ? 'فتح في خرائط OpenStreetMap' : 'Open in OpenStreetMap'}</span>
          </a>
        )}
      </div>
    </div>
  );
};
