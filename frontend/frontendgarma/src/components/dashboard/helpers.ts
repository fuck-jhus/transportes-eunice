import type { LiveTelemetryData } from '../../types/dashboard';

// `now` es el reloj de frescura del panel, que avanza cada pocos segundos. Una lectura más nueva que ese
// reloj es normal (llegó entre dos avances), así que el límite de "fecha futura" usa la hora real.
export const isTelemetryFresh = (bus: LiveTelemetryData, now: number) => {
  if (bus.isOffline || !bus.lastObservedAt) return false;
  const wallClock = Math.max(now, Date.now());
  return now - bus.lastObservedAt < 30000 && bus.lastObservedAt <= wallClock + 5000;
};

// Mismos umbrales que los marcadores del mapa: más de 80 km/h es alerta y más de 50 es precaución.
export const speedChipColors = (speed: number | undefined) => {
  const kmh = speed || 0;
  if (kmh > 80) return { backgroundColor: 'var(--danger-soft)', color: 'var(--danger-ink)', border: '1px solid transparent' };
  if (kmh > 50) return { backgroundColor: 'var(--warning-soft)', color: 'var(--warning-ink)', border: '1px solid transparent' };
  return { backgroundColor: 'var(--success-soft)', color: 'var(--success)', border: '1px solid transparent' };
};

// Tonos de la paleta Ruta cálida que se leen bien en modo claro y oscuro.
const CHAT_SENDER_PALETTE = [
  { accent: '#2F8A66', light: '#e3f0e9', dark: 'rgba(47, 138, 102, 0.18)' },
  { accent: '#A8740F', light: '#f7ecd4', dark: 'rgba(168, 116, 15, 0.2)' },
  { accent: '#B9493A', light: '#f6e2de', dark: 'rgba(185, 73, 58, 0.18)' },
  { accent: '#3F7AA3', light: '#e2edf4', dark: 'rgba(63, 122, 163, 0.2)' },
  { accent: '#7D62A8', light: '#ece6f4', dark: 'rgba(125, 98, 168, 0.2)' },
  { accent: '#2A8A8A', light: '#ddefee', dark: 'rgba(42, 138, 138, 0.2)' },
];

export const getChatSenderVisual = (id: number, name: string) => {
  const source = `${id}:${name}`;
  let hash = 0;
  for (let index = 0; index < source.length; index += 1) {
    hash = ((hash << 5) - hash + source.charCodeAt(index)) | 0;
  }
  return CHAT_SENDER_PALETTE[Math.abs(hash) % CHAT_SENDER_PALETTE.length];
};

export const getChatInitials = (name: string) => {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return `${words[0][0] ?? ''}${words.length > 1 ? words[words.length - 1][0] ?? '' : ''}`.toUpperCase();
};
