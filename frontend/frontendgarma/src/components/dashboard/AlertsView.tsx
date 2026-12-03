import { AlertTriangle, BarChart3, CheckCircle2, FileDown, Gauge, Radio, Sheet, Users, Wifi } from 'lucide-react';
import { AnimatedSelect } from '../AnimatedSelect';
import { type Alerta, type DashboardTab, type ManagedUser } from '../../types/dashboard';
import React from 'react';
import type { User } from '../../context/authContextValue';

export interface AlertsViewProps {
  activeTab: DashboardTab;
  alerts: Alerta[];
  alertsPage: number;
  alertsPageSize: number;
  exportingReport: "pdf" | "excel" | null;
  fetchHistoricalAlerts: () => Promise<void>;
  filterFechaFin: string;
  filterFechaInicio: string;
  filterPiloto: string;
  filterTipoAlerta: string;
  handleClearFilters: () => Promise<void>;
  handleExportExcel: () => Promise<void>;
  handleExportPdf: () => Promise<void>;
  historicalAlerts: Alerta[];
  loadingAlerts: boolean;
  loadingHistorical: boolean;
  loadingStats: boolean;
  setAlertsPage: React.Dispatch<React.SetStateAction<number>>;
  setAlertsPageSize: React.Dispatch<React.SetStateAction<number>>;
  setFilterFechaFin: React.Dispatch<React.SetStateAction<string>>;
  setFilterFechaInicio: React.Dispatch<React.SetStateAction<string>>;
  setFilterPiloto: React.Dispatch<React.SetStateAction<string>>;
  setFilterTipoAlerta: React.Dispatch<React.SetStateAction<string>>;
  statAlertsByTipo: Record<string, number>;
  statPilotosMasInfracciones: { nombrePiloto: string; cantidadAlertas: number; }[];
  statTotalAlerts: number;
  user: User | null;
  users: ManagedUser[];
  wsConnected: boolean;
}

export const AlertsView: React.FC<AlertsViewProps> = ({
  activeTab,
  alerts,
  alertsPage,
  alertsPageSize,
  exportingReport,
  fetchHistoricalAlerts,
  filterFechaFin,
  filterFechaInicio,
  filterPiloto,
  filterTipoAlerta,
  handleClearFilters,
  handleExportExcel,
  handleExportPdf,
  historicalAlerts,
  loadingAlerts,
  loadingHistorical,
  loadingStats,
  setAlertsPage,
  setAlertsPageSize,
  setFilterFechaFin,
  setFilterFechaInicio,
  setFilterPiloto,
  setFilterTipoAlerta,
  statAlertsByTipo,
  statPilotosMasInfracciones,
  statTotalAlerts,
  user,
  users,
  wsConnected,
}) => {
  return (
    <>
    {activeTab === 'alerts' && (user?.tipoRol === 'Administrador' || user?.tipoRol === 'SuperAdministrador' || user?.tipoRol === 'Supervisor') && (
      (() => {
        const pageCount = Math.max(1, Math.ceil(historicalAlerts.length / alertsPageSize));
        const pageItems = historicalAlerts.slice((alertsPage - 1) * alertsPageSize, alertsPage * alertsPageSize);
        const byType = Object.entries(statAlertsByTipo).sort((a, b) => b[1] - a[1]);
        const maxType = Math.max(...byType.map(([, n]) => n), 1);
        const topPilots = statPilotosMasInfracciones.slice(0, 5);
        const maxPilot = topPilots[0]?.cantidadAlertas || 1;
        const severity = (tipo: string) => /velocidad/i.test(tipo) ? 'alert' : 'warn';
        const hasFilters = Boolean(filterFechaInicio || filterFechaFin || filterPiloto || filterTipoAlerta);

        return (
          <div className="screen alerts-screen">
            <header className="screen-head">
              <div>
                <h1>Alertas</h1>
                <p>Lo que pasó en la carretera y quién necesita atención.</p>
              </div>
              <div className="screen-head-actions">
                <span className={`status-dot-pill ${wsConnected ? 'is-on' : 'is-off'}`}>
                  <Wifi size={14} aria-hidden="true" /> {wsConnected ? 'En vivo' : 'Sin conexión'}
                </span>
                <button type="button" className="pill-button is-ghost" disabled={exportingReport !== null} onClick={handleExportPdf}>
                  <FileDown size={15} aria-hidden="true" /> {exportingReport === 'pdf' ? 'Generando…' : 'PDF'}
                </button>
                <button type="button" className="pill-button is-ghost" disabled={exportingReport !== null} onClick={handleExportExcel}>
                  <Sheet size={15} aria-hidden="true" /> {exportingReport === 'excel' ? 'Generando…' : 'Excel'}
                </button>
              </div>
            </header>

            <section className="big-stats" aria-label="Resumen">
              <div>
                <span>Infracciones registradas</span>
                <strong>{loadingStats ? '—' : Number(statTotalAlerts).toLocaleString()}</strong>
              </div>
              <div>
                <span>Evento más frecuente</span>
                <strong className="is-text">{byType[0]?.[0] || 'Sin eventos'}</strong>
              </div>
              <div>
                <span>Piloto con más eventos</span>
                <strong className="is-text">{topPilots[0]?.nombrePiloto || 'Sin datos'}</strong>
              </div>
            </section>

            <div className="alerts-layout">
              <section className="alerts-feed" aria-label="Historial de alertas">
                <form
                  className="filter-row"
                  onSubmit={(event) => { event.preventDefault(); setAlertsPage(1); void fetchHistoricalAlerts(); }}
                >
                  <label className="filter-field">
                    <span>Desde</span>
                    <input type="date" value={filterFechaInicio} onChange={(e) => setFilterFechaInicio(e.target.value)} />
                  </label>
                  <label className="filter-field">
                    <span>Hasta</span>
                    <input type="date" value={filterFechaFin} onChange={(e) => setFilterFechaFin(e.target.value)} />
                  </label>
                  <div className="filter-field">
                    <span>Piloto</span>
                    <AnimatedSelect aria-label="Filtrar alertas por piloto" value={filterPiloto} onChange={(e) => setFilterPiloto(e.target.value)}>
                      <option value="">Todos</option>
                      {users.filter(u => u.tipoRol === 'Piloto').map(u => (
                        <option key={u.idUsuario} value={u.idUsuario}>{u.nombreCompleto}</option>
                      ))}
                    </AnimatedSelect>
                  </div>
                  <div className="filter-field">
                    <span>Tipo</span>
                    <AnimatedSelect aria-label="Filtrar por tipo de alerta" value={filterTipoAlerta} onChange={(e) => setFilterTipoAlerta(e.target.value)}>
                      <option value="">Todos</option>
                      <option value="Exceso de Velocidad">Exceso de velocidad</option>
                      <option value="Frenado Brusco">Frenado brusco</option>
                      <option value="Aceleración Peligrosa">Aceleración peligrosa</option>
                      <option value="Giro Brusco">Giro brusco</option>
                    </AnimatedSelect>
                  </div>
                  <div className="filter-buttons">
                    <button type="submit" className="pill-button">Aplicar</button>
                    {hasFilters && <button type="button" className="pill-button is-ghost" onClick={handleClearFilters}>Limpiar</button>}
                  </div>
                </form>

                {loadingHistorical ? (
                  <p className="feed-empty">Cargando alertas…</p>
                ) : pageItems.length === 0 ? (
                  <p className="feed-empty"><CheckCircle2 size={20} aria-hidden="true" /> No hay alertas con estos filtros.</p>
                ) : (
                  <ol className="alert-feed">
                    {pageItems.map((a) => {
                      const level = severity(a.tipoAlerta);
                      const when = new Date(a.fechaHora);
                      return (
                        <li key={a.idAlerta} className="alert-item" data-level={level}>
                          <span className="alert-item-icon" aria-hidden="true">
                            {level === 'alert' ? <Gauge size={18} /> : <AlertTriangle size={18} />}
                          </span>
                          <div className="alert-item-main">
                            <strong>{a.tipoAlerta}</strong>
                            <span>{a.nombrePiloto} · {a.placaAutobus}{a.nombreRuta ? ` · ${a.nombreRuta}` : ''}</span>
                          </div>
                          <div className="alert-item-value">
                            <strong>{a.valorRegistrado}</strong>
                            {a.limitePermitido != null && <span>límite {a.limitePermitido}</span>}
                          </div>
                          <time dateTime={a.fechaHora}>
                            <span>{when.toLocaleDateString([], { day: '2-digit', month: 'short' })}</span>
                            {when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </time>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {historicalAlerts.length > 0 && (
                  <nav className="pager" aria-label="Páginas de alertas">
                    <span>
                      {(alertsPage - 1) * alertsPageSize + 1}–{Math.min(alertsPage * alertsPageSize, historicalAlerts.length)} de {historicalAlerts.length.toLocaleString()}
                    </span>
                    <div className="pager-controls">
                      <AnimatedSelect
                        aria-label="Alertas por página"
                        value={alertsPageSize}
                        onChange={(e) => { setAlertsPageSize(Number(e.target.value)); setAlertsPage(1); }}
                      >
                        <option value={10}>10 por página</option>
                        <option value={20}>20 por página</option>
                        <option value={50}>50 por página</option>
                      </AnimatedSelect>
                      <button type="button" className="pill-button is-ghost" disabled={alertsPage <= 1} onClick={() => setAlertsPage(p => Math.max(1, p - 1))}>Anterior</button>
                      <span className="pager-count">{alertsPage} / {pageCount}</span>
                      <button type="button" className="pill-button is-ghost" disabled={alertsPage >= pageCount} onClick={() => setAlertsPage(p => Math.min(pageCount, p + 1))}>Siguiente</button>
                    </div>
                  </nav>
                )}
              </section>

              <aside className="alerts-side">
                <section className="side-card">
                  <h2><Radio size={15} aria-hidden="true" /> Ahora mismo</h2>
                  {loadingAlerts ? (
                    <p className="side-empty">Consultando…</p>
                  ) : alerts.length === 0 ? (
                    <p className="side-empty">Sin incidencias recientes.</p>
                  ) : (
                    <ul className="mini-feed">
                      {alerts.slice(0, 5).map((a) => (
                        <li key={a.idAlerta} data-level={severity(a.tipoAlerta)}>
                          <div><strong>{a.tipoAlerta}</strong><span>{a.nombrePiloto} · {a.placaAutobus}</span></div>
                          <time>{new Date(a.fechaHora).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="side-card">
                  <h2><BarChart3 size={15} aria-hidden="true" /> Por tipo</h2>
                  {byType.length === 0 ? <p className="side-empty">Sin datos.</p> : (
                    <ul className="bar-list">
                      {byType.map(([tipo, n]) => (
                        <li key={tipo}>
                          <div><span>{tipo}</span><strong>{n}</strong></div>
                          <i style={{ width: `${Math.round((n / maxType) * 100)}%` }} />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                <section className="side-card">
                  <h2><Users size={15} aria-hidden="true" /> Pilotos con más eventos</h2>
                  {topPilots.length === 0 ? <p className="side-empty">Sin datos.</p> : (
                    <ul className="bar-list is-pilots">
                      {topPilots.map((p, idx) => (
                        <li key={`${p.nombrePiloto}-${idx}`}>
                          <div><span>{idx + 1}. {p.nombrePiloto}</span><strong>{p.cantidadAlertas}</strong></div>
                          <i style={{ width: `${Math.round((p.cantidadAlertas / maxPilot) * 100)}%` }} />
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </aside>
            </div>
          </div>
        );
      })()
    )}
    </>
  );
};
