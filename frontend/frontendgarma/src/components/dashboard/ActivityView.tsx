import { type DashboardTab, type ManagedUser, type Viaje } from '../../types/dashboard';
import { AlertTriangle, CheckCircle2, ChevronDown, Navigation, Plus, Radio } from 'lucide-react';
import { AnimatedSelect } from '../AnimatedSelect';
import React from 'react';
import type { User } from '../../context/authContextValue';

export interface ActivityViewProps {
  activeTab: DashboardTab;
  activeTrip: Viaje | null;
  activityFilterDate: string;
  activityFilterPilot: string;
  activityFilterStatus: string;
  activitySearchQuery: string;
  activityTimeRange: "all" | "week";
  handleFinalizeTrip: (id: number) => Promise<void>;
  loadingActiveTrip: boolean;
  loadingTrips: boolean;
  openCreateTripModal: () => Promise<void>;
  setActiveLiveRoutePlaca: React.Dispatch<React.SetStateAction<string | null>>;
  setActiveTab: React.Dispatch<React.SetStateAction<DashboardTab>>;
  setActivityFilterDate: React.Dispatch<React.SetStateAction<string>>;
  setActivityFilterPilot: React.Dispatch<React.SetStateAction<string>>;
  setActivityFilterStatus: React.Dispatch<React.SetStateAction<string>>;
  setActivitySearchQuery: React.Dispatch<React.SetStateAction<string>>;
  setActivityTimeRange: React.Dispatch<React.SetStateAction<"all" | "week">>;
  setFocusedBusPlaca: React.Dispatch<React.SetStateAction<string | null>>;
  setSelectedTripDetail: React.Dispatch<React.SetStateAction<Viaje | null>>;
  setShowTripDetailModal: React.Dispatch<React.SetStateAction<boolean>>;
  trips: Viaje[];
  user: User | null;
  users: ManagedUser[];
}

export const ActivityView: React.FC<ActivityViewProps> = ({
  activeTab,
  activeTrip,
  activityFilterDate,
  activityFilterPilot,
  activityFilterStatus,
  activitySearchQuery,
  activityTimeRange,
  handleFinalizeTrip,
  loadingActiveTrip,
  loadingTrips,
  openCreateTripModal,
  setActiveLiveRoutePlaca,
  setActiveTab,
  setActivityFilterDate,
  setActivityFilterPilot,
  setActivityFilterStatus,
  setActivitySearchQuery,
  setActivityTimeRange,
  setFocusedBusPlaca,
  setSelectedTripDetail,
  setShowTripDetailModal,
  trips,
  user,
  users,
}) => {
  return (
    <>
    {activeTab === 'activity' && (
      (() => {
        const isPilotUser = user?.tipoRol === 'Piloto';
        const canDispatchTrips = user?.tipoRol === 'Administrador' || user?.tipoRol === 'SuperAdministrador';
        const oneWeekAgo = new Date();
        oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
        oneWeekAgo.setHours(0, 0, 0, 0);
        const q = activitySearchQuery.trim().toLowerCase();
        const filtered = trips.filter((t) => {
          if (isPilotUser) {
            const matchId = t.idUsuario === user?.idUsuario;
            const matchName = t.nombrePiloto && user?.nombreCompleto
              && t.nombrePiloto.trim().toLowerCase() === user.nombreCompleto.trim().toLowerCase();
            if (!matchId && !matchName) return false;
          }
          const matchesSearch = q === ''
            || (t.nombreRuta && t.nombreRuta.toLowerCase().includes(q))
            || t.placaAutobus.toLowerCase().includes(q)
            || t.nombrePiloto.toLowerCase().includes(q);
          const matchesPilot = activityFilterPilot === '' || t.idUsuario === Number(activityFilterPilot);
          const matchesStatus = activityFilterStatus === '' || t.estadoViaje === activityFilterStatus;
          const matchesDate = activityFilterDate === '' || (t.fechaInicio && t.fechaInicio.startsWith(activityFilterDate));
          let matchesTimeRange = true;
          if (activityTimeRange === 'week' && !activityFilterDate) {
            const tripDate = new Date(t.fechaInicio);
            matchesTimeRange = !isNaN(tripDate.getTime()) && tripDate >= oneWeekAgo;
          }
          return matchesSearch && matchesPilot && matchesStatus && matchesDate && matchesTimeRange;
        });

        const dayLabel = (date: Date) => {
          const today = new Date(); today.setHours(0, 0, 0, 0);
          const day = new Date(date); day.setHours(0, 0, 0, 0);
          const diff = Math.round((today.getTime() - day.getTime()) / 86400000);
          if (diff === 0) return 'Hoy';
          if (diff === 1) return 'Ayer';
          return date.toLocaleDateString('es-GT', { weekday: 'long', day: 'numeric', month: 'long' });
        };
        const groups: { label: string; items: Viaje[] }[] = [];
        filtered.forEach((trip) => {
          const date = new Date(trip.fechaInicio);
          const label = isNaN(date.getTime()) ? 'Sin fecha' : dayLabel(date);
          const last = groups[groups.length - 1];
          if (last && last.label === label) last.items.push(trip);
          else groups.push({ label, items: [trip] });
        });
        const hasFilters = Boolean(activitySearchQuery || activityFilterPilot || activityFilterStatus || activityFilterDate);
        const openDetail = (trip: Viaje) => { setSelectedTripDetail(trip); setShowTripDetailModal(true); };

        return (
          <div className="screen trips-screen">
            <header className="screen-head">
              <div>
                <h1>{isPilotUser ? 'Mis viajes' : 'Viajes'}</h1>
                <p>{isPilotUser ? 'Tu viaje de hoy y los que ya hiciste.' : 'Cada salida de la flota, del despacho al cierre.'}</p>
              </div>
              <div className="screen-head-actions">
                <div className="ops-segment is-inline" role="group" aria-label="Rango de fechas">
                  <button type="button" aria-pressed={activityTimeRange === 'week'} onClick={() => setActivityTimeRange('week')}>Última semana</button>
                  <button type="button" aria-pressed={activityTimeRange === 'all'} onClick={() => setActivityTimeRange('all')}>Todo</button>
                </div>
                {canDispatchTrips && (
                  <button type="button" className="pill-button is-highlight" onClick={openCreateTripModal}>
                    <Plus size={16} aria-hidden="true" /> Nuevo despacho
                  </button>
                )}
              </div>
            </header>

            {isPilotUser && (
              loadingActiveTrip ? (
                <section className="trip-hero is-muted"><p>Buscando tu viaje…</p></section>
              ) : activeTrip ? (
                <section className="trip-hero" aria-label="Viaje en curso">
                  <div className="trip-hero-main">
                    <span>Viaje en curso</span>
                    <strong>{activeTrip.nombreRuta || 'Ruta libre'}</strong>
                    <p>Bus {activeTrip.placaAutobus} · salió {new Date(activeTrip.fechaInicio).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                  </div>
                  <button type="button" className="pill-button is-highlight" onClick={() => handleFinalizeTrip(activeTrip.idViaje)}>
                    <CheckCircle2 size={16} aria-hidden="true" /> Finalizar viaje
                  </button>
                </section>
              ) : (
                <section className="trip-hero is-muted">
                  <div className="trip-hero-main">
                    <span>Sin viaje asignado</span>
                    <p>Cuando tu supervisor te despache, aparecerá aquí.</p>
                  </div>
                </section>
              )
            )}

            <form className="filter-row" onSubmit={(event) => event.preventDefault()}>
              <label className="filter-field is-wide">
                <span>Buscar</span>
                <input type="search" placeholder="Ruta, placa o piloto" value={activitySearchQuery} onChange={(e) => setActivitySearchQuery(e.target.value)} />
              </label>
              {!isPilotUser && (
                <div className="filter-field">
                  <span>Piloto</span>
                  <AnimatedSelect aria-label="Filtrar viajes por piloto" value={activityFilterPilot} onChange={(e) => setActivityFilterPilot(e.target.value)}>
                    <option value="">Todos</option>
                    {users.filter(u => u.tipoRol === 'Piloto').map(u => (
                      <option key={u.idUsuario} value={u.idUsuario}>{u.nombreCompleto}</option>
                    ))}
                  </AnimatedSelect>
                </div>
              )}
              <div className="filter-field">
                <span>Estado</span>
                <AnimatedSelect aria-label="Filtrar viajes por estado" value={activityFilterStatus} onChange={(e) => setActivityFilterStatus(e.target.value)}>
                  <option value="">Todos</option>
                  <option value="En Curso">En curso</option>
                  <option value="Completado">Completado</option>
                  <option value="Cancelado">Cancelado</option>
                </AnimatedSelect>
              </div>
              <label className="filter-field">
                <span>Día</span>
                <input type="date" value={activityFilterDate} onChange={(e) => setActivityFilterDate(e.target.value)} />
              </label>
              {hasFilters && (
                <div className="filter-buttons">
                  <button type="button" className="pill-button is-ghost" onClick={() => {
                    setActivitySearchQuery(''); setActivityFilterPilot(''); setActivityFilterStatus(''); setActivityFilterDate('');
                  }}>Limpiar</button>
                </div>
              )}
            </form>

            {loadingTrips ? (
              <p className="feed-empty">Cargando viajes…</p>
            ) : groups.length === 0 ? (
              <div className="feed-empty is-column">
                <p>{activityTimeRange === 'week' ? 'No hay viajes en los últimos 7 días con estos filtros.' : 'No hay viajes con estos filtros.'}</p>
                {activityTimeRange === 'week' && (
                  <button type="button" className="pill-button is-ghost" onClick={() => setActivityTimeRange('all')}>Ver todo el historial</button>
                )}
              </div>
            ) : (
              <div className="trip-timeline">
                {groups.map((group) => (
                  <section key={group.label} className="trip-day">
                    <h2>{group.label}</h2>
                    <ol>
                      {group.items.map((trip) => {
                        const status = trip.estadoViaje === 'En Curso' ? 'live' : trip.estadoViaje === 'Cancelado' ? 'cancelled' : 'done';
                        const date = new Date(trip.fechaInicio);
                        const routeName = trip.nombreRuta && trip.nombreRuta !== 'N/D' ? trip.nombreRuta : (trip.destinoNombre || 'Ruta sin guardar');
                        return (
                          <li key={trip.idViaje} className="trip-row" data-status={status}>
                            <time dateTime={trip.fechaInicio}>
                              {isNaN(date.getTime()) ? '—' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </time>
                            <span className="trip-row-dot" aria-hidden="true" />
                            <button type="button" className="trip-row-main" onClick={() => openDetail(trip)} aria-label={`Ver detalle del viaje ${routeName}`}>
                              <strong>{routeName}</strong>
                              <span>{trip.placaAutobus}{isPilotUser ? '' : ` · ${trip.nombrePiloto}`}</span>
                            </button>
                            <span className={`trip-status is-${status}`}>
                              {status === 'live' ? <Radio size={13} aria-hidden="true" /> : status === 'cancelled' ? <AlertTriangle size={13} aria-hidden="true" /> : <CheckCircle2 size={13} aria-hidden="true" />}
                              {status === 'live' ? 'En curso' : status === 'cancelled' ? 'Cancelado' : 'Completado'}
                            </span>
                            {status === 'live' && !isPilotUser && (
                              <button
                                type="button"
                                className="pill-button is-ghost trip-row-map"
                                onClick={() => {
                                  setActiveLiveRoutePlaca(trip.placaAutobus);
                                  setFocusedBusPlaca(trip.placaAutobus);
                                  setActiveTab('map');
                                }}
                              >
                                <Navigation size={14} aria-hidden="true" /> Ver en mapa
                              </button>
                            )}
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                ))}
                {activityTimeRange === 'week' && (
                  <button type="button" className="pill-button is-ghost trip-more" onClick={() => setActivityTimeRange('all')}>
                    Ver todo el historial <ChevronDown size={15} aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })()
    )}
    </>
  );
};
