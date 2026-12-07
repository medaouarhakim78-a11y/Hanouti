import type { GeoCoordinates, Language } from '../types/marketplace';

export const CHLEF_DEFAULT_CENTER: GeoCoordinates = {
  lat: 36.1652,
  lng: 1.3345,
};

export const CHLEF_COMMUNE_COORDS: Record<string, GeoCoordinates> = {
  'الشلف وسط': { lat: 36.1652, lng: 1.3345 },
  'وادي الفضة': { lat: 36.1856, lng: 1.5194 },
  'تنس': { lat: 36.5106, lng: 1.3092 },
  'بوقادير': { lat: 36.0663, lng: 1.1268 },
  'الشطية': { lat: 36.1972, lng: 1.2581 },
  'أولاد فارس': { lat: 36.2244, lng: 1.2414 },
  'الكريمية': { lat: 36.1056, lng: 1.4919 },
  'بني حواء': { lat: 36.5289, lng: 1.5472 },
  'أبو الحسن': { lat: 36.4167, lng: 1.1931 },
  'الأبيض مجاجة': { lat: 36.245, lng: 1.3667 },
  'الحجاج': { lat: 36.1436, lng: 1.1225 },
  'المرسى': { lat: 36.4042, lng: 0.9036 },
  'أم الدروع': { lat: 36.1531, lng: 1.4125 },
  'أولاد بن عبد القادر': { lat: 36.0594, lng: 1.2731 },
  'أولاد عباس': { lat: 36.2167, lng: 1.4714 },
  'بريرة': { lat: 36.4536, lng: 1.4547 },
  'بنايرية': { lat: 36.3342, lng: 1.3886 },
  'بني بوعتاب': { lat: 36.0044, lng: 1.5292 },
  'بني راشد': { lat: 36.2719, lng: 1.5169 },
  'بوزغاية': { lat: 36.3358, lng: 1.2525 },
  'تلعصة': { lat: 36.3947, lng: 1.0964 },
  'تاجنة': { lat: 36.3114, lng: 1.1328 },
  'تاوقريت': { lat: 36.2764, lng: 1.0086 },
  'حرشون': { lat: 36.0886, lng: 1.4308 },
  'حرنفة': { lat: 36.2356, lng: 1.0694 },
  'الزبوجة': { lat: 36.3414, lng: 1.4183 },
  'سنجاس': { lat: 36.1011, lng: 1.3211 },
  'سيدي عبد الرحمان': { lat: 36.4622, lng: 1.0872 },
  'سيدي عكاشة': { lat: 36.4631, lng: 1.3025 },
  'صبحة': { lat: 36.1031, lng: 1.1069 },
  'الظهرة': { lat: 36.2656, lng: 0.9469 },
  'عين مران': { lat: 36.1619, lng: 0.9669 },
  'مصدق': { lat: 36.3228, lng: 0.9228 },
  'وادي سلي': { lat: 36.1014, lng: 1.2014 },
  'وادي قوسين': { lat: 36.4944, lng: 1.435 },
};

export const isValidCoordinates = (
  coords?: Partial<GeoCoordinates> | null
): coords is GeoCoordinates => {
  if (!coords) return false;
  return (
    typeof coords.lat === 'number' &&
    typeof coords.lng === 'number' &&
    Number.isFinite(coords.lat) &&
    Number.isFinite(coords.lng) &&
    coords.lat >= -90 &&
    coords.lat <= 90 &&
    coords.lng >= -180 &&
    coords.lng <= 180
  );
};

export const getCommuneFallbackCoords = (commune?: string): GeoCoordinates => {
  if (commune && CHLEF_COMMUNE_COORDS[commune]) {
    return CHLEF_COMMUNE_COORDS[commune];
  }
  return CHLEF_DEFAULT_CENTER;
};

export const calculateDistanceKm = (a: GeoCoordinates, b: GeoCoordinates): number => {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h =
    sinDLat * sinDLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinDLng * sinDLng;
  const c = 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(R * c * 100) / 100;
};

export const formatDistanceKm = (km: number, lang: Language): string => {
  if (!Number.isFinite(km) || km < 0) return '';
  if (km < 1) {
    const meters = Math.round(km * 1000);
    return lang === 'ar' ? `${meters} م` : `${meters} m`;
  }
  const rounded = km >= 10 ? km.toFixed(0) : km.toFixed(1);
  return lang === 'ar' ? `${rounded} كم` : `${rounded} km`;
};

export const formatCoordPair = (lat?: number, lng?: number): string => {
  if (typeof lat !== 'number' || typeof lng !== 'number') return '';
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
};

export type GeolocationErrorCode =
  | 'unsupported'
  | 'permission_denied'
  | 'position_unavailable'
  | 'timeout'
  | 'unknown';

export type GeolocationRequestResult =
  | { ok: true; coords: GeoCoordinates; accuracyMeters?: number }
  | {
      ok: false;
      code: GeolocationErrorCode;
      messageAr: string;
      messageEn: string;
    };

export const requestCurrentPosition = (): Promise<GeolocationRequestResult> => {
  return new Promise((resolve) => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      resolve({
        ok: false,
        code: 'unsupported',
        messageAr:
          'يتطلب تحديد الموقع اتصالاً آمناً HTTPS (أو localhost). افتح الموقع عبر اتصال آمن أو حدد الموقع يدوياً على الخريطة.',
        messageEn:
          'Location detection requires a secure HTTPS connection (or localhost). Open the site securely or select your location manually on the map.',
      });
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve({
        ok: false,
        code: 'unsupported',
        messageAr:
          'متصفحك لا يدعم خدمة تحديد الموقع GPS. يمكنك تحريك المؤشر على الخريطة أو إدخال العنوان يدوياً.',
        messageEn:
          'Your browser does not support Geolocation. You can drag the pin on the map or enter your address manually.',
      });
      return;
    }

    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const coords = {
            lat: Number(position.coords.latitude.toFixed(6)),
            lng: Number(position.coords.longitude.toFixed(6)),
          };
          if (!isValidCoordinates(coords)) {
            resolve({
              ok: false,
              code: 'unknown',
              messageAr: 'تعذر قراءة إحداثيات موقع صالحة. حدد موقعك يدوياً على الخريطة.',
              messageEn:
                'Could not read valid location coordinates. Select your location manually on the map.',
            });
            return;
          }
          resolve({
            ok: true,
            coords,
            accuracyMeters: position.coords.accuracy,
          });
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            resolve({
              ok: false,
              code: 'permission_denied',
              messageAr:
                'تم رفض إذن الوصول إلى الموقع. يمكنك النقر أو سحب المؤشر على الخريطة أو كتابة العنوان يدوياً.',
              messageEn:
                'Location permission was denied. You can click/drag the map pin or enter your address manually.',
            });
            return;
          }
          if (err.code === err.POSITION_UNAVAILABLE) {
            resolve({
              ok: false,
              code: 'position_unavailable',
              messageAr: 'تعذر التقاط إشارة GPS حالياً. حدد موقعك يدوياً على الخريطة.',
              messageEn:
                'GPS signal is currently unavailable. Please pick your location directly on the map.',
            });
            return;
          }
          if (err.code === err.TIMEOUT) {
            resolve({
              ok: false,
              code: 'timeout',
              messageAr:
                'انتهت مهلة تحديد الموقع. حاول مجدداً أو اختر النقطة يدوياً على الخريطة.',
              messageEn:
                'Location request timed out. Try again or place the pin manually on the map.',
            });
            return;
          }
          resolve({
            ok: false,
            code: 'unknown',
            messageAr: 'تعذر قراءة الموقع الجغرافي. يمكنك تحديده يدوياً على الخريطة.',
            messageEn: 'Could not read geolocation. Please select the pin manually on the map.',
          });
        },
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 30000,
        }
      );
    } catch {
      resolve({
        ok: false,
        code: 'unknown',
        messageAr: 'تعذر بدء خدمة تحديد الموقع. تحقق من إعدادات المتصفح أو حدد موقعك يدوياً.',
        messageEn:
          'Could not start location detection. Check browser settings or select your location manually.',
      });
    }
  });
};

export const buildOpenStreetMapDirectionsUrl = (
  dest: GeoCoordinates,
  origin?: GeoCoordinates | null
): string => {
  if (origin && isValidCoordinates(origin)) {
    return `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${origin.lat}%2C${origin.lng}%3B${dest.lat}%2C${dest.lng}`;
  }
  return `https://www.openstreetmap.org/?mlat=${dest.lat}&mlon=${dest.lng}#map=16/${dest.lat}/${dest.lng}`;
};

export const buildGoogleMapsDirectionsUrl = (
  dest: GeoCoordinates,
  origin?: GeoCoordinates | null
): string => {
  const base = `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}`;
  if (origin && isValidCoordinates(origin)) {
    return `${base}&origin=${origin.lat},${origin.lng}`;
  }
  return base;
};
