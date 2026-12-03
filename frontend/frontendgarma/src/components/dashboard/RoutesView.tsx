import { ArrowRight, MapPin, MapPinned, Plus, Search } from 'lucide-react';
import { type DashboardTab, type Ruta } from '../../types/dashboard';
import React from 'react';

export interface RoutesViewProps {
  activeTab: DashboardTab;
  canManageOperations: boolean;
  canMonitorOperations: boolean;
  crudError: string | null;
  directoryQuery: string;
  openCreateRouteModal: () => void;
  routes: Ruta[];
  setDirectoryQuery: React.Dispatch<React.SetStateAction<string>>;
  setStopsRoute: React.Dispatch<React.SetStateAction<Ruta | null>>;
}

export const RoutesView: React.FC<RoutesViewProps> = ({
  activeTab,
  canManageOperations,
  canMonitorOperations,
  crudError,
  directoryQuery,
  openCreateRouteModal,
  routes,
  setDirectoryQuery,
  setStopsRoute,
}) => {
  return (
    <>
    {activeTab === 'routes' && canMonitorOperations && (() => {
      const q = directoryQuery.trim().toLowerCase();
      const visible = routes.filter((r) => !q || [r.nombreRuta, r.origen, r.destino].some((v) => v?.toLowerCase().includes(q)));
      return (
        <div className="screen directory-screen">
          <header className="screen-head">
            <div>
              <h1>Rutas</h1>
              <p>Trayectos guardados para despachar más rápido.</p>
            </div>
            {canManageOperations && (
              <div className="screen-head-actions">
                <button type="button" className="pill-button is-highlight" onClick={openCreateRouteModal}><Plus size={16} aria-hidden="true" /> Nueva ruta</button>
              </div>
            )}
          </header>

          <div className="directory-tools">
            <label className="ops-search">
              <Search size={16} aria-hidden="true" />
              <input type="search" placeholder="Nombre, origen o destino" aria-label="Buscar rutas" value={directoryQuery} onChange={(e) => setDirectoryQuery(e.target.value)} />
            </label>
          </div>

          {crudError && <div role="alert" className="inline-error">{crudError}</div>}

          {routes.length === 0 ? (
            <div className="feed-empty is-column">
              <MapPinned size={32} strokeWidth={1.5} aria-hidden="true" />
              <p><strong>Todavía no hay rutas guardadas.</strong></p>
              <p>Crea una aquí o deja que un piloto guarde su recorrido desde el mapa.</p>
            </div>
          ) : visible.length === 0 ? (
            <p className="feed-empty">Ninguna ruta coincide con la búsqueda.</p>
          ) : (
            <ul className="route-list" aria-label="Rutas guardadas">
              {visible.map((route) => {
                const gpsReady = route.destinoLatitud != null && route.destinoLongitud != null;
                return (
                  <li key={route.idRuta} className="route-row">
                    <div className="route-row-name">
                      <strong>{route.nombreRuta}</strong>
                      <span className={gpsReady ? 'is-ready' : ''}>{gpsReady ? 'Lista para navegación GPS' : 'Solo para despacho'}</span>
                    </div>
                    <div className="route-path" aria-label={`De ${route.origen} a ${route.destino}`}>
                      <span className="route-stop is-start">{route.origen}</span>
                      <span className="route-line" aria-hidden="true"><ArrowRight size={14} /></span>
                      <span className="route-stop is-end">{route.destino}</span>
                    </div>
                    {canManageOperations && (
                      <button type="button" className="pill-button is-ghost route-stops-button" onClick={() => setStopsRoute(route)}>
                        <MapPin size={14} aria-hidden="true" /> Paradas
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      );
    })()}
    </>
  );
};
