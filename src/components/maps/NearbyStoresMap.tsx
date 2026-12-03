import React, { useEffect } from 'react';
import 'leaflet/dist/leaflet.css';
import { ExternalLink, MapPin, Star, Store as StoreIcon } from 'lucide-react';
import { Circle, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import type { GeoCoordinates, Language, NearbyStoreResult } from '../../types/marketplace';
import {
  buildGoogleMapsDirectionsUrl,
  CHLEF_DEFAULT_CENTER,
  formatDistanceKm,
  isValidCoordinates,
} from '../../utils/geo';
import { customerPinIcon, OSM_ATTRIBUTION, OSM_TILE_URL, storePinIcon } from './mapIcons';

interface NearbyMapControllerProps {
  center: GeoCoordinates;
  zoom: number;
}

const NearbyMapController: React.FC<NearbyMapControllerProps> = ({ center, zoom }) => {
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

  return null;
};

interface NearbyStoresMapProps {
  language: Language;
  customerCoords: GeoCoordinates | null;
  radiusKm: number;
  nearbyStores: NearbyStoreResult[];
  listingCountsByStore: Map<string, number>;
  onVisitStore: (storeId: string) => void;
}

export const NearbyStoresMap: React.FC<NearbyStoresMapProps> = ({
  language,
  customerCoords,
  radiusKm,
  nearbyStores,
  listingCountsByStore,
  onVisitStore,
}) => {
  const isAr = language === 'ar';
  const hasCustomer = isValidCoordinates(customerCoords);

  const firstStore = nearbyStores[0]?.store;
  const center: GeoCoordinates = hasCustomer
    ? customerCoords
    : firstStore &&
        typeof firstStore.latitude === 'number' &&
        typeof firstStore.longitude === 'number'
      ? { lat: firstStore.latitude, lng: firstStore.longitude }
      : CHLEF_DEFAULT_CENTER;

  const zoom = hasCustomer
    ? radiusKm > 0 && radiusKm <= 10
      ? 13
      : radiusKm > 0 && radiusKm <= 25
        ? 11
        : 10
    : 11;

  return (
    <div className="relative w-full h-80 sm:h-96 rounded-2xl overflow-hidden border border-[#E2E7E4] bg-[#F3F5F2] z-0">
      <MapContainer
        center={[center.lat, center.lng]}
        zoom={zoom}
        scrollWheelZoom={true}
        className="w-full h-full"
      >
        <TileLayer url={OSM_TILE_URL} attribution={OSM_ATTRIBUTION} />
        <NearbyMapController center={center} zoom={zoom} />

        {hasCustomer && (
          <>
            <Marker position={[customerCoords.lat, customerCoords.lng]} icon={customerPinIcon}>
              <Popup>
                <div className="text-xs font-bold text-[#111C17]">
                  {isAr ? 'موقعك المختار للبحث' : 'Your Search Reference Pin'}
                </div>
              </Popup>
            </Marker>

            {radiusKm > 0 && (
              <Circle
                center={[customerCoords.lat, customerCoords.lng]}
                radius={radiusKm * 1000}
                pathOptions={{
                  color: '#0B3B2C',
                  weight: 1.5,
                  fillColor: '#0B3B2C',
                  fillOpacity: 0.08,
                }}
              />
            )}
          </>
        )}

        {nearbyStores.map(({ store, distanceKm }) => {
          if (typeof store.latitude !== 'number' || typeof store.longitude !== 'number') {
            return null;
          }
          const storeName = isAr ? store.nameAr : store.nameEn;
          const itemsCount = listingCountsByStore.get(store.id) ?? 0;

          return (
            <Marker
              key={store.id}
              position={[store.latitude, store.longitude]}
              icon={storePinIcon}
            >
              <Popup>
                <div className="min-w-[190px] space-y-2 text-start">
                  <div className="text-sm font-bold text-[#111C17]">{storeName}</div>
                  <div className="flex items-center justify-between gap-2 text-xs text-[#52635B]">
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#0B3B2C]" />
                      {store.commune}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#111C17]">
                      <Star
                        className={`w-3 h-3 ${
                          store.reviewCount > 0
                            ? 'fill-[#C59B38] text-[#C59B38]'
                            : 'text-[#C59B38]'
                        }`}
                      />
                      {store.reviewCount > 0
                        ? `${store.rating.toFixed(1)} (${store.reviewCount})`
                        : '0.0 (0)'}
                    </span>
                  </div>

                  {hasCustomer && (
                    <div className="text-xs font-bold text-[#0B3B2C] tabular-nums">
                      {isAr ? 'يبعد عنك: ' : 'Distance: '}
                      {formatDistanceKm(distanceKm, language)}
                    </div>
                  )}

                  <div className="text-[11px] text-[#52635B] tabular-nums">
                    {itemsCount} {isAr ? 'منتج وخدمة متاحة' : 'active listings'}
                  </div>

                  <div className="pt-1 flex items-center justify-between gap-2 border-t border-[#E2E7E4]">
                    <button
                      type="button"
                      onClick={() => onVisitStore(store.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer"
                    >
                      <StoreIcon className="w-3 h-3" />
                      <span>{isAr ? 'زيارة المتجر' : 'Visit Store'}</span>
                    </button>

                    <a
                      href={buildGoogleMapsDirectionsUrl(
                        { lat: store.latitude, lng: store.longitude },
                        customerCoords
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3B2C] hover:underline"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{isAr ? 'الاتجاهات' : 'Directions'}</span>
                    </a>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};
