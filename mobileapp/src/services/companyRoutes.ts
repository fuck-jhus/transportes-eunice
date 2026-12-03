import api from '../api/client';
import { getDistanceKm } from '../screens/liveMap/geo';

/** Ruta registrada por la empresa en la base de datos (GET /rutas). */
export interface CompanyRouteDto {
  idRuta: number;
  nombreRuta: string;
  origen: string;
  destino: string;
  origenLatitud?: number | null;
  origenLongitud?: number | null;
  destinoLatitud?: number | null;
  destinoLongitud?: number | null;
}

export interface CompanyRoute {
  id: string;
  name: string;
  originName: string;
  destName: string;
  destLat: number;
  destLng: number;
  /** Distancia en línea recta entre origen y destino; no es la distancia por carretera. */
  straightKm?: number;
}

const finite = (value: unknown): number | undefined => {
  if (value === null || value === undefined || value === '') return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
};

/** Convierte la respuesta de /rutas en rutas navegables; descarta las que no tienen destino en el mapa. */
export const toCompanyRoutes = (items: unknown): CompanyRoute[] => {
  if (!Array.isArray(items)) return [];
  const routes: CompanyRoute[] = [];
  for (const raw of items as CompanyRouteDto[]) {
    const destLat = finite(raw?.destinoLatitud);
    const destLng = finite(raw?.destinoLongitud);
    if (destLat === undefined || destLng === undefined || (destLat === 0 && destLng === 0)) continue;
    const originLat = finite(raw.origenLatitud);
    const originLng = finite(raw.origenLongitud);
    routes.push({
      id: `ruta-${raw.idRuta}`,
      name: raw.nombreRuta || `${raw.origen} → ${raw.destino}`,
      originName: raw.origen ?? '',
      destName: raw.destino ?? '',
      destLat,
      destLng,
      straightKm: originLat !== undefined && originLng !== undefined
        ? getDistanceKm(originLat, originLng, destLat, destLng)
        : undefined,
    });
  }
  return routes;
};

export const fetchCompanyRoutes = async (): Promise<CompanyRoute[]> => {
  const response = await api.get<CompanyRouteDto[]>('/rutas', { timeout: 8_000 });
  return toCompanyRoutes(response.data);
};
