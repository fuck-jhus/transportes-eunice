import { type DashboardTab, type LiveTelemetryData, type Viaje } from '../../types/dashboard';
import { hasValidCoordinates } from '../../utils/mapSupport';
import { Radio, Search } from 'lucide-react';
import { GoogleMapWeb } from '../GoogleMapWeb';
import React from 'react';
import { type ToastTone } from '../ToastViewport';
import { type PilotNavigationState } from '../../hooks/usePilotTelemetry';
import { isTelemetryFresh, speedChipColors } from './helpers';
import type { User } from '../../context/authContextValue';
import type { PilotTrackingSnapshot } from '../../hooks/usePilotTelemetry';

export interface FleetMapViewProps {
  activeLiveRoutePlaca: string | null;
  activeTab: DashboardTab;
  activeTrip: Viaje | null;
  activeTripRef: React.RefObject<Viaje | null>;
  canMonitorOperations: boolean;
  focusedBusPlaca: string | null;
  freshnessTimestamp: number;
  getDeduplicatedLiveBuses: (busesRecord: Record<string, LiveTelemetryData>) => LiveTelemetryData[];
  getTrackingFleet: () => LiveTelemetryData[];
  handleSavePilotRoute: (route: { nombreRuta: string; origen: string; destino: string; origenLatitud?: number; origenLongitud?: number; destinoLatitud: number; destinoLongitud: number; }) => Promise<void>;
  handleToggleLiveRoute: (placa: string) => void;
  lastTelemetrySyncAt: number | null;
  liveBuses: Record<string, LiveTelemetryData>;
  notify: (message: string, tone?: ToastTone) => void;
  pilotTracking: PilotTrackingSnapshot;
  setFocusedBusPlaca: React.Dispatch<React.SetStateAction<string | null>>;
  setPilotNavigation: React.Dispatch<React.SetStateAction<PilotNavigationState | null>>;
  setTrackingSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setTrackingTabFilter: React.Dispatch<React.SetStateAction<"active" | "all">>;
  theme: "light" | "dark";
  trackingSearchQuery: string;
  trackingTabFilter: "active" | "all";
  trips: Viaje[];
  user: User | null;
}

export const FleetMapView: React.FC<FleetMapViewProps> = ({
  activeLiveRoutePlaca,
  activeTab,
  activeTrip,
  activeTripRef,
  canMonitorOperations,
  focusedBusPlaca,
  freshnessTimestamp,
  getDeduplicatedLiveBuses,
  getTrackingFleet,
  handleSavePilotRoute,
  handleToggleLiveRoute,
  lastTelemetrySyncAt,
  liveBuses,
  notify,
  pilotTracking,
  setFocusedBusPlaca,
  setPilotNavigation,
  setTrackingSearchQuery,
  setTrackingTabFilter,
  theme,
  trackingSearchQuery,
  trackingTabFilter,
  trips,
  user,
}) => {
  return (
    <>
    {(activeTab === 'map' || activeTab === 'telemetry') && (
      <div className={`ops-live${canMonitorOperations ? '' : ' is-pilot'}`}>
        {canMonitorOperations && (() => {
          const fleet = getTrackingFleet();
          const isTracking = (b: LiveTelemetryData) => !b.isPrivacyMode && isTelemetryFresh(b, freshnessTimestamp) && hasValidCoordinates(b.latitud, b.longitud);
          const trackingCount = fleet.filter(isTracking).length;
          const privacyCount = getDeduplicatedLiveBuses(liveBuses).filter(b => b.isPrivacyMode).length;
          const noSignalCount = fleet.filter(b => !b.isPrivacyMode && !isTracking(b)).length;
          const speedingCount = fleet.filter(b => isTracking(b) && (b.velocidadKmh || 0) > 80).length;
          const query = trackingSearchQuery.trim().toLowerCase();
          const visible = (trackingTabFilter === 'active' ? fleet.filter(isTracking) : fleet).filter(b => !query
            || b.placaAutobus?.toLowerCase().includes(query)
            || b.nombrePiloto?.toLowerCase().includes(query)
            || b.nombreRuta?.toLowerCase().includes(query));
          const routeLabel = (b: LiveTelemetryData) => b.isOffline
            ? (b.marcaModelo || 'Sin conexión')
            : (b.destinoNombre ? `Hacia ${b.destinoNombre}` : (b.nombreRuta && b.nombreRuta !== 'N/D' && b.nombreRuta !== 'Sin Ruta Asignada' ? b.nombreRuta : 'Sin ruta asignada'));

          return (
            <aside className="ops-rail" aria-label="Unidades de la flota">
              <div className="ops-rail-head">
                <h1>Flota en vivo</h1>
                <span className="ops-sync"><Radio size={13} aria-hidden="true" />
                  {lastTelemetrySyncAt ? new Date(lastTelemetrySyncAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Sin sincronizar'}
                </span>
              </div>

              <div className="ops-chips">
                <span className="ops-chip is-ok">{trackingCount} en línea</span>
                {noSignalCount > 0 && <span className="ops-chip is-warn">{noSignalCount} sin GPS</span>}
                {speedingCount > 0 && <span className="ops-chip is-alert">{speedingCount} con exceso</span>}
                {privacyCount > 0 && <span className="ops-chip">{privacyCount} en privacidad</span>}
              </div>

              <label className="ops-search">
                <Search size={16} aria-hidden="true" />
                <input
                  type="search"
                  placeholder="Placa, piloto o ruta"
                  aria-label="Buscar unidad, piloto o ruta"
                  value={trackingSearchQuery}
                  onChange={(e) => setTrackingSearchQuery(e.target.value)}
                />
              </label>

              <div className="ops-segment" role="group" aria-label="Qué unidades mostrar">
                <button type="button" aria-pressed={trackingTabFilter === 'active'} onClick={() => setTrackingTabFilter('active')}>
                  En ruta <span>{trackingCount}</span>
                </button>
                <button type="button" aria-pressed={trackingTabFilter === 'all'} onClick={() => setTrackingTabFilter('all')}>
                  Toda la flota <span>{fleet.length}</span>
                </button>
              </div>

              <ul className="ops-list">
                {visible.length === 0 && (
                  <li className="ops-empty">
                    {query ? 'Ninguna unidad coincide con la búsqueda.' : (trackingTabFilter === 'active' ? 'No hay unidades transmitiendo ahora.' : 'Aún no hay unidades registradas.')}
                  </li>
                )}
                {visible.map((bus) => {
                  const hasPosition = isTracking(bus);
                  const speed = bus.velocidadKmh || 0;
                  const state = !hasPosition ? 'off' : speed > 80 ? 'alert' : speed > 50 ? 'warn' : 'ok';
                  const statusText = bus.isPrivacyMode ? 'Privacidad' : bus.isOffline ? 'Fuera de línea' : !isTelemetryFresh(bus, freshnessTimestamp) ? 'Sin señal' : 'Sin GPS';
                  const content = (
                    <>
                      <span className="ops-unit-top">
                        <strong>{bus.placaAutobus}</strong>
                        {hasPosition
                          ? <span className="ops-speed" style={speedChipColors(speed)}>{speed} km/h</span>
                          : <span className="ops-speed is-off">{statusText}</span>}
                      </span>
                      <span className="ops-unit-sub">{bus.nombrePiloto || 'Sin piloto'} · {routeLabel(bus)}</span>
                    </>
                  );
                  return (
                    <li key={bus.placaAutobus}>
                      {hasPosition ? (
                        <button
                          type="button"
                          className="ops-unit"
                          data-state={state}
                          aria-pressed={focusedBusPlaca === bus.placaAutobus}
                          aria-label={`Ver ${bus.placaAutobus} en el mapa`}
                          onClick={() => setFocusedBusPlaca(bus.placaAutobus)}
                        >
                          {content}
                        </button>
                      ) : (
                        <div className="ops-unit" data-state={state}>{content}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </aside>
          );
        })()}

        <section className="ops-map" aria-label="Mapa en vivo">
          <GoogleMapWeb
            buses={(() => {
              const activeMap = new Map<string, LiveTelemetryData>();
              const now = freshnessTimestamp;
              getDeduplicatedLiveBuses(liveBuses).forEach((bus) => {
                const isFresh = isTelemetryFresh(bus, now);
                if (
                  bus &&
                  bus.placaAutobus &&
                  !bus.isPrivacyMode &&
                  !bus.isOffline &&
                  isFresh &&
                  hasValidCoordinates(bus.latitud, bus.longitud)
                ) {
                  activeMap.set(bus.placaAutobus, bus);
                }
              });
              return Array.from(activeMap.values());
            })()}
            privacyBusesList={(() => {
              const privList: LiveTelemetryData[] = [];
              getDeduplicatedLiveBuses(liveBuses).forEach((bus) => {
                if (bus && bus.placaAutobus && bus.isPrivacyMode) {
                  privList.push(bus);
                }
              });
              trips
                .filter((t) => t.estadoViaje === 'En Curso')
                .forEach((t) => {
                  const liveBus = liveBuses[t.placaAutobus];
                  if (!liveBus || liveBus.isPrivacyMode || !hasValidCoordinates(liveBus.latitud, liveBus.longitud)) {
                    if (!privList.some((p) => p.placaAutobus === t.placaAutobus)) {
                      privList.push({
                        placaAutobus: t.placaAutobus,
                        nombrePiloto: t.nombrePiloto,
                        nombreRuta: t.nombreRuta || 'Ruta Principal',
                        isPrivacyMode: Boolean(liveBus?.isPrivacyMode),
                        locationStatus: liveBus?.isPrivacyMode ? 'privacy' : 'unavailable',
                        velocidadKmh: 0,
                        latitud: 0,
                        longitud: 0,
                        fechaHoraDispositivo: new Date().toISOString()
                      });
                    }
                  }
                });
              return privList;
            })()}
            userRole={user?.tipoRol}
            selectedBusPlaca={focusedBusPlaca}
            onSelectBus={setFocusedBusPlaca}
            activeLiveRoutePlaca={activeLiveRoutePlaca}
            onToggleLiveRoute={handleToggleLiveRoute}
            theme={theme}
            onNotify={notify}
            pilotTracking={pilotTracking}
            onPilotNavigationChange={destination => setPilotNavigation(destination ? { ...destination,
              tripId: activeTripRef.current?.idViaje, revision: activeTripRef.current?.revisionDestino ?? 0 } : null)}
            activeTripId={activeTrip?.idViaje ?? null}
            activeTripRouteName={activeTrip?.nombreRuta ?? null}
            onSavePilotRoute={handleSavePilotRoute}
          />

          {canMonitorOperations && (() => {
            const focusedBus = (focusedBusPlaca ? liveBuses[focusedBusPlaca] : undefined)
              || Object.values(liveBuses).find(b => !b.isPrivacyMode && hasValidCoordinates(b.latitud, b.longitud));
            if (!focusedBus) return null;

            const hasPosition = !focusedBus.isPrivacyMode && hasValidCoordinates(focusedBus.latitud, focusedBus.longitud);
            const speed = focusedBus.velocidadKmh || 0;
            const hasNavRoute = Boolean(hasPosition && focusedBus.isTripActive && hasValidCoordinates(focusedBus.destinoLat, focusedBus.destinoLng));
            const showingRoute = activeLiveRoutePlaca === focusedBus.placaAutobus;

            return (
              <div className="ops-focus" data-state={!hasPosition ? 'off' : speed > 80 ? 'alert' : speed > 50 ? 'warn' : 'ok'}>
                <div className="ops-focus-id">
                  <span>{focusedBus.nombrePiloto || 'Sin piloto'}</span>
                  <strong>{focusedBus.placaAutobus}</strong>
                  <span>{focusedBus.destinoNombre ? `Hacia ${focusedBus.destinoNombre}` : (focusedBus.nombreRuta || 'Sin ruta asignada')}</span>
                </div>
                <div className="ops-focus-speed">
                  {hasPosition ? (
                    <>
                      <strong style={{ color: speedChipColors(speed).color }}>{speed}</strong>
                      <span>km/h{speed > 80 ? ' · exceso' : ''}</span>
                    </>
                  ) : (
                    <span>{focusedBus.isPrivacyMode ? 'En privacidad' : 'Sin GPS'}</span>
                  )}
                </div>
                <button
                  type="button"
                  className={showingRoute ? 'ops-button is-secondary' : 'ops-button'}
                  disabled={!hasNavRoute && !showingRoute}
                  onClick={() => handleToggleLiveRoute(focusedBus.placaAutobus)}
                >
                  {showingRoute ? 'Ocultar recorrido' : (hasNavRoute ? 'Ver recorrido' : 'Sin destino fijado')}
                </button>
              </div>
            );
          })()}
        </section>
      </div>
    )}
    </>
  );
};
