import L from 'leaflet';
import { escapeHtml } from '../../utils/security';

export const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

const createPinHtml = (fill: string, stroke: string, label?: string) => `
  <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
    <svg width="32" height="40" viewBox="0 0 32 40" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter:drop-shadow(0 3px 6px rgba(17,28,23,0.28));">
      <path d="M16 1C7.716 1 1 7.716 1 16C1 26.5 16 39 16 39C16 39 31 26.5 31 16C31 7.716 24.284 1 16 1Z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
      <circle cx="16" cy="15" r="5.5" fill="#FFFFFF"/>
    </svg>
    ${
      label
        ? `<span style="margin-top:2px;background:#111C17;color:#FFFFFF;font-size:10px;font-weight:700;padding:1px 6px;border-radius:4px;white-space:nowrap;">${escapeHtml(label)}</span>`
        : ''
    }
  </div>
`;

export const storePinIcon = L.divIcon({
  className: 'hanouti-map-pin',
  html: createPinHtml('#0B3B2C', '#FFFFFF'),
  iconSize: [0, 0],
  iconAnchor: [0, 0],
  popupAnchor: [0, -38],
});

export const customerPinIcon = L.divIcon({
  className: 'hanouti-map-pin',
  html: createPinHtml('#C59B38', '#111C17'),
  iconSize: [0, 0],
  iconAnchor: [0, 0],
  popupAnchor: [0, -38],
});

export const deliveryPinIcon = L.divIcon({
  className: 'hanouti-map-pin',
  html: createPinHtml('#B45309', '#FFFFFF'),
  iconSize: [0, 0],
  iconAnchor: [0, 0],
  popupAnchor: [0, -38],
});
