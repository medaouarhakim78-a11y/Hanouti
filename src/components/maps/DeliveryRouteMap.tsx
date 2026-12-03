import React, { useEffect } from 'react';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import L from 'leaflet';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import type { GeoCoordinates, Language } from '../../types/marketplace';
import {
  buildGoogleMapsDirectionsUrl,
  buildOpenStreetMapDirectionsUrl,
  calculateDistanceKm,
  CHLEF_DEFAULT_CENTER,
  formatCoordPair,
  formatDistanceKm,
  isValidCoordinates,
} from '../../utils/geo';
import {
  deliveryPinIcon,
  OSM_ATTRIBUTION,
  OSM_TILE_URL,
  storePinIcon,
} from './mapIcons';

interface RouteFitControllerProps {
  storeCoords: GeoCoordinates | null;
  deliveryCoords: GeoCoordinates | null;
}

const RouteFitController: React.FC<RouteFitControllerProps> = ({
  storeCoords,
  deliveryCoords,
}) => {
  const map = useMap();

  useEffect(() => {
    const validStore = isValidCoordinates(storeCoords);
    const validDelivery = isValidCoordinates(deliveryCoords);

    if (validStore && validDelivery) {
      const bounds = L.latLngBounds(
        [storeCoords.lat, storeCoords.lng],
        [deliveryCoords.lat, deliveryCoords.lng]
      );
      map.fitBounds(bounds, { padding: [44, 44], maxZoom: 15 });
    } else if (validDelivery) {
      map.setView([deliveryCoords.lat, deliveryCoords.lng], 15);
    } else if (validStore) {
      map.setView([storeCoords.lat, storeCoords.lng], 14);
    }

    const timer = window.setTimeout(() => {
      map.invalidateSize();
    }, 180);
    return () => window.clearTimeout(timer);
  }, [map, storeCoords, deliveryCoords]);

  return null;
};

interface DeliveryRouteMapProps {
  language: Language;
  storeName: string;
  storeCoords: GeoCoordinates | null;
  deliveryLabel: string;
  deliveryCoords: GeoCoordinates | null;
}

export const DeliveryRouteMap: React.FC<DeliveryRouteMapProps> = ({
  language,
  storeName,
  storeCoords,
  deliveryLabel,
  deliveryCoords,
}) => {
  const isAr = language === 'ar';
  const hasStore = isValidCoordinates(storeCoords);
  const hasDelivery = isValidCoordinates(deliveryCoords);

  if (!hasDelivery && !hasStore) {
    return null;
  }

  const center = hasDelivery
    ? deliveryCoords
    : hasStore
      ? storeCoords
      : CHLEF_DEFAULT_CENTER;

  const distanceKm =
    hasStore && hasDelivery ? calculateDistanceKm(storeCoords, deliveryCoords) : null;

  return (
    <div className="bg-[#FAFBF9] border border-[#E2E7E4] rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#111C17]">
          <Navigation className="w-4 h-4 text-[#0B3B2C]" />
          <span>
            {isAr ? 'خريطة المتجر ونقطة التسليم' : 'Store & Delivery Location Map'}
          </span>
          {distanceKm !== null && (
            <span className="px-2 py-0.5 rounded bg-[#EBF3EF] text-[#0B3B2C] text-xs font-semibold tabular-nums">
              {formatDistanceKm(distanceKm, language)}
            </span>
          )}
        </div>

        {hasDelivery && (
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={buildGoogleMapsDirectionsUrl(deliveryCoords, storeCoords)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isAr ? 'فتح الاتجاهات (Google Maps)' : 'Open Directions (Google Maps)'}</span>
            </a>
            <a
              href={buildOpenStreetMapDirectionsUrl(deliveryCoords, storeCoords)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E7E4] bg-white hover:border-[#0B3B2C] text-[#0B3B2C] text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{isAr ? 'OpenStreetMap' : 'OpenStreetMap'}</span>
            </a>
          </div>
        )}
      </div>

      <div className="w-full h-56 sm:h-64 rounded-xl overflow-hidden border border-[#E2E7E4] bg-[#F3F5F2] z-0">
        <MapContainer
          center={[center.lat, center.lng]}
          zoom={13}
          scrollWheelZoom={false}
          className="w-full h-full"
        >
          <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
          <RouteFitController storeCoords={storeCoords} deliveryCoords={deliveryCoords} />

          {hasStore && (
            <Marker position={[storeCoords.lat, storeCoords.lng]} icon={storePinIcon}>
              <Popup>
                <div className="text-xs space-y-1">
                  <div className="font-bold text-[#0B3B2C]">
                    {isAr ? 'متجر: ' : 'Store: '}
                    {storeName}
                  </div>
                  <div className="font-mono-tabular text-[#52635B]">
                    {formatCoordPair(storeCoords.lat, storeCoords.lng)}
                  </div>
                </div>
              </Popup>
            </Marker>
          )}

          {hasDelivery && (
            <Marker position={[deliveryCoords.lat, deliveryCoords.lng]} icon={deliveryPinIcon}>
              <Popup>
                <div className="text-xs space-y-1">
                  <div className="font-bold text-[#B45309]">
                    {isAr ? 'موقع التسليم: ' : 'Delivery Pin: '}
                    {deliveryLabel}
                  </div>
                  <div className="font-mono-tabular text-[#52635B]">
                    {formatCoordPair(deliveryCoords.lat, deliveryCoords.lng)}
                  </div>
                </div>
              </Popup>
            </Marker>
          )}

          {hasStore && hasDelivery && (
            <Polyline
              positions={[
                [storeCoords.lat, storeCoords.lng],
                [deliveryCoords.lat, deliveryCoords.lng],
              ]}
              pathOptions={{
                color: '#0B3B2C',
                weight: 2.5,
                dashArray: '6 6',
                opacity: 0.8,
              }}
            />
          )}
        </MapContainer>
      </div>

      <div className="flex flex-wrap items-center gap-4 text-[11px] sm:text-xs text-[#52635B]">
        {hasStore && (
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#0B3B2C]" />
            <span>
              {isAr ? 'موقع المتجر' : 'Store'} ({formatCoordPair(storeCoords.lat, storeCoords.lng)})
            </span>
          </span>
        )}
        {hasDelivery && (
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#B45309]" />
            <span>
              {isAr ? 'موقع التسليم' : 'Delivery'} ({formatCoordPair(deliveryCoords.lat, deliveryCoords.lng)})
            </span>
          </span>
        )}
      </div>
    </div>
  );
};
