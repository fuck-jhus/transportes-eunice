import { BarChart3, Bus, ClipboardList, MessageSquare, Navigation, Pause, Search, Smile, Users, type LucideIcon } from 'lucide-react';
import type { DashboardTab, ManagedUser } from '../types/dashboard';

export interface GuideStep {
  icon: LucideIcon;
  title: string;
  body: string;
  tab?: DashboardTab;
  tip?: string;
}

const pilotSteps = (name: string): GuideStep[] => [
  { icon: Smile, title: `Hola, ${name}`, body: 'Desde el panel ves tu viaje, el mapa y los mensajes de la central. Te mostramos lo básico en un minuto.' },
  { icon: Navigation, title: 'Mapa', tab: 'map', body: 'Aquí ves tu posición, el destino y la ruta. La barra de arriba indica si tu ubicación se está compartiendo.' },
  { icon: Pause, title: 'Pausar ubicación', tab: 'map', body: 'Puedes pausar tu ubicación en los descansos. Mientras está en pausa, la central y los pasajeros no te ven.' },
  { icon: ClipboardList, title: 'Viajes', tab: 'activity', body: 'Tu historial de viajes asignados, con su ruta, unidad y estado.' },
  { icon: MessageSquare, title: 'Chat', tab: 'chat', body: 'Escribe a la central y lee sus avisos.', tip: 'Para manejar usa la app del teléfono: es la que comparte tu ubicación en el camino.' },
];

const operationsSteps = (name: string, isAdmin: boolean): GuideStep[] => [
  { icon: Smile, title: `Hola, ${name}`, body: 'Este panel muestra a toda la flota en vivo. En un par de minutos te enseñamos dónde está cada cosa.' },
  { icon: Navigation, title: 'Mapa en vivo', tab: 'map', body: 'Cada bus en ruta aparece en el mapa. Haz clic en uno, o en la lista de la izquierda, para ver piloto, velocidad y destino.', tip: 'Naranja es la unidad elegida; rojo, exceso de velocidad.' },
  { icon: Search, title: 'Buscar rápido', tab: 'map', body: 'El buscador de arriba encuentra una unidad por placa, piloto o ruta. También se abre con Ctrl K.' },
  { icon: BarChart3, title: 'Alertas', tab: 'alerts', body: 'Excesos de velocidad, frenados y giros bruscos, con filtros por fecha, piloto y tipo. Se exportan a PDF o Excel.' },
  { icon: ClipboardList, title: 'Viajes', tab: 'activity', body: 'Con «Nuevo despacho» eliges piloto, unidad y ruta. El piloto lo recibe al instante en su teléfono.' },
  { icon: Bus, title: 'Flota y rutas', tab: 'buses', body: 'En «Flota» registras los autobuses y descargas el QR de cada uno para que los pasajeros sigan el viaje. En «Rutas» guardas los destinos frecuentes.' },
  ...(isAdmin ? [{ icon: Users, title: 'Personal', tab: 'users' as DashboardTab, body: 'Crea las cuentas de pilotos y supervisores, y activa o desactiva su acceso.' }] : []),
  { icon: MessageSquare, title: 'Chat', tab: 'chat', body: 'Canal general con todos los pilotos, mensajes privados y las consultas de los pasajeros.' },
];

export const guideStepsFor = (role: ManagedUser['tipoRol'] | undefined, fullName: string | undefined) => {
  const name = fullName?.trim().split(/\s+/)[0] || 'equipo';
  if (role === 'Piloto') return pilotSteps(name);
  return operationsSteps(name, role === 'Administrador' || role === 'SuperAdministrador');
};

const storageKey = (role?: string, userName?: string) => `eunice-guia-inicio-v1:${role ?? ''}:${userName ?? ''}`;

export const hasSeenGuide = (role?: string, userName?: string) => {
  try { return localStorage.getItem(storageKey(role, userName)) === '1'; } catch { return true; }
};

export const markGuideSeen = (role?: string, userName?: string) => {
  try { localStorage.setItem(storageKey(role, userName), '1'); } catch { /* Almacenamiento opcional. */ }
};
