import { type Autobus, type DashboardTab, type Viaje } from '../../types/dashboard';
import { Navigation, Pencil, Plus, QrCode, Search, Trash2 } from 'lucide-react';
import React from 'react';

export interface BusesViewProps {
  activeTab: DashboardTab;
  buses: Autobus[];
  canManageOperations: boolean;
  canMonitorOperations: boolean;
  crudError: string | null;
  directoryFilter: string;
  directoryQuery: string;
  handleDeleteBus: (id: number) => void;
  loadingBuses: boolean;
  openCreateBusModal: () => void;
  openEditBusModal: (bus: Autobus) => Promise<void>;
  setActiveTab: React.Dispatch<React.SetStateAction<DashboardTab>>;
  setDirectoryFilter: React.Dispatch<React.SetStateAction<string>>;
  setDirectoryQuery: React.Dispatch<React.SetStateAction<string>>;
  setFocusedBusPlaca: React.Dispatch<React.SetStateAction<string | null>>;
  setQrBus: React.Dispatch<React.SetStateAction<Autobus | null>>;
  trips: Viaje[];
}

export const BusesView: React.FC<BusesViewProps> = ({
  activeTab,
  buses,
  canManageOperations,
  canMonitorOperations,
  crudError,
  directoryFilter,
  directoryQuery,
  handleDeleteBus,
  loadingBuses,
  openCreateBusModal,
  openEditBusModal,
  setActiveTab,
  setDirectoryFilter,
  setDirectoryQuery,
  setFocusedBusPlaca,
  setQrBus,
  trips,
}) => {
  return (
    <>
    {activeTab === 'buses' && canMonitorOperations && (() => {
      const q = directoryQuery.trim().toLowerCase();
      const withTrip = buses.map((b) => ({ bus: b, trip: trips.find(t => t.idAutobus === b.idAutobus && t.estadoViaje === 'En Curso') }));
      const stateOf = (entry: { bus: Autobus; trip?: Viaje }) => entry.bus.estado === 'En Taller' ? 'shop' : entry.bus.estado === 'Inactivo' ? 'off' : entry.trip ? 'road' : 'base';
      const counts: Record<string, number> = { all: withTrip.length, road: 0, base: 0, shop: 0, off: 0 };
      withTrip.forEach((e) => { counts[stateOf(e)] += 1; });
      const visible = withTrip.filter((e) => (directoryFilter === 'all' || stateOf(e) === directoryFilter)
        && (!q || e.bus.placa.toLowerCase().includes(q) || e.bus.marcaModelo?.toLowerCase().includes(q) || e.trip?.nombrePiloto?.toLowerCase().includes(q)));
      const stateLabel: Record<string, string> = { road: 'En ruta', base: 'En base', shop: 'En taller', off: 'Inactivo' };
      return (
        <div className="screen directory-screen">
          <header className="screen-head">
            <div>
              <h1>Autobuses</h1>
              <p>{counts.road} en ruta, {counts.base} en base{counts.shop ? `, ${counts.shop} en taller` : ''}.</p>
            </div>
            {canManageOperations && (
              <div className="screen-head-actions">
                <button type="button" className="pill-button is-highlight" onClick={openCreateBusModal}><Plus size={16} aria-hidden="true" /> Agregar autobús</button>
              </div>
            )}
          </header>

          <div className="directory-tools">
            <label className="ops-search">
              <Search size={16} aria-hidden="true" />
              <input type="search" placeholder="Placa, modelo o piloto" aria-label="Buscar autobuses" value={directoryQuery} onChange={(e) => setDirectoryQuery(e.target.value)} />
            </label>
            <div className="ops-segment is-inline" role="group" aria-label="Filtrar por estado">
              {[['all', 'Todos'], ['road', 'En ruta'], ['base', 'En base'], ['shop', 'En taller']].map(([key, label]) => (
                <button key={key} type="button" aria-pressed={directoryFilter === key} onClick={() => setDirectoryFilter(key)}>
                  {label} <span>{counts[key]}</span>
                </button>
              ))}
            </div>
          </div>

          {crudError && <div role="alert" className="inline-error">{crudError}</div>}

          {loadingBuses ? (
            <p className="feed-empty">Cargando autobuses…</p>
          ) : visible.length === 0 ? (
            <p className="feed-empty">Ningún autobús coincide.</p>
          ) : (
            <ul className="bus-board" aria-label="Flota registrada">
              {visible.map((entry) => {
                const state = stateOf(entry);
                return (
                  <li key={entry.bus.idAutobus} className="bus-tile" data-state={state}>
                    <div className="bus-tile-top">
                      <span className="plate">{entry.bus.placa}</span>
                      <span className={`bus-state is-${state}`}>{stateLabel[state]}</span>
                    </div>
                    <div className="bus-tile-body">
                      <span>{entry.bus.marcaModelo || 'Modelo sin registrar'}</span>
                      <strong>{entry.trip ? entry.trip.nombrePiloto : 'Sin piloto en ruta'}</strong>
                      {entry.trip?.nombreRuta && entry.trip.nombreRuta !== 'N/D' && <span>{entry.trip.nombreRuta}</span>}
                    </div>
                    {canManageOperations && (
                      <div className="bus-tile-actions">
                        <button type="button" className="pill-button is-ghost" onClick={() => openEditBusModal(entry.bus)}><Pencil size={14} aria-hidden="true" /> Editar</button>
                        <button type="button" className="pill-button is-ghost" onClick={() => setQrBus(entry.bus)}><QrCode size={14} aria-hidden="true" /> QR</button>
                        {entry.trip && (
                          <button type="button" className="pill-button is-ghost" onClick={() => { setFocusedBusPlaca(entry.bus.placa); setActiveTab('map'); }}>
                            <Navigation size={14} aria-hidden="true" /> Mapa
                          </button>
                        )}
                        <button type="button" className="icon-pill is-danger" aria-label={`Eliminar unidad ${entry.bus.placa}`} title="Eliminar" onClick={() => handleDeleteBus(entry.bus.idAutobus)}>
                          <Trash2 size={15} aria-hidden="true" />
                        </button>
                      </div>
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
