import React, { Suspense, lazy } from 'react';
import type { NearbyStoresMap as NearbyStoresMapComponent } from './NearbyStoresMap';
import type { LeafletLocationPicker as LeafletLocationPickerComponent } from './LeafletLocationPicker';
import type { DeliveryRouteMap as DeliveryRouteMapComponent } from './DeliveryRouteMap';

const LazyNearbyStoresMapInner = lazy(() =>
  import('./NearbyStoresMap').then((mod) => ({ default: mod.NearbyStoresMap }))
);

const LazyLeafletLocationPickerInner = lazy(() =>
  import('./LeafletLocationPicker').then((mod) => ({ default: mod.LeafletLocationPicker }))
);

const LazyDeliveryRouteMapInner = lazy(() =>
  import('./DeliveryRouteMap').then((mod) => ({ default: mod.DeliveryRouteMap }))
);

const MapFallback: React.FC<{ heightClass?: string }> = ({ heightClass = 'h-72' }) => (
  <div
    aria-busy="true"
    className={`w-full ${heightClass} rounded-xl border border-[#E2E7E4] bg-[#F3F5F2] animate-pulse flex items-center justify-center text-xs text-[#52635B]`}
  >
    <span>...</span>
  </div>
);

export const NearbyStoresMap: React.FC<
  React.ComponentProps<typeof NearbyStoresMapComponent>
> = (props) => (
  <Suspense fallback={<MapFallback heightClass="h-80 sm:h-96" />}>
    <LazyNearbyStoresMapInner {...props} />
  </Suspense>
);

export const LeafletLocationPicker: React.FC<
  React.ComponentProps<typeof LeafletLocationPickerComponent>
> = (props) => (
  <Suspense fallback={<MapFallback heightClass={props.heightClass ?? 'h-64 sm:h-72'} />}>
    <LazyLeafletLocationPickerInner {...props} />
  </Suspense>
);

export const DeliveryRouteMap: React.FC<
  React.ComponentProps<typeof DeliveryRouteMapComponent>
> = (props) => (
  <Suspense fallback={<MapFallback heightClass="h-64" />}>
    <LazyDeliveryRouteMapInner {...props} />
  </Suspense>
);
