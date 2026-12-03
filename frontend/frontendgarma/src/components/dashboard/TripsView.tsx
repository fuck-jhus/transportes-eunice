import { Plus } from 'lucide-react';
import { type DashboardTab, type Viaje } from '../../types/dashboard';
import React from 'react';

export interface TripsViewProps {
  activateButtonStyle: { backgroundColor: string; border: string; color: string; borderRadius: string; padding: string; cursor: string; fontSize: string; fontWeight: number; transition: string; };
  activeTab: DashboardTab;
  addButtonStyle: { backgroundColor: string; backgroundImage: string; border: string; color: string; borderRadius: string; padding: string; fontSize: string; fontWeight: number; cursor: string; boxShadow: string; transition: string; };
  canManageOperations: boolean;
  canMonitorOperations: boolean;
  cardTitleStyle: { fontSize: string; fontWeight: number; margin: number; color: string; letterSpacing: string; };
  crudError: string | null;
  errorBannerStyle: { backgroundColor: string; border: string; color: string; padding: string; borderRadius: string; fontSize: string; fontWeight: number; marginBottom: string; display: string; alignItems: string; gap: string; };
  handleFinalizeTrip: (id: number) => Promise<void>;
  loadingTableStyle: { textAlign: "center"; padding: string; color: string; };
  loadingTrips: boolean;
  openCreateTripModal: () => Promise<void>;
  statusBadgeStyle: (status: string) => React.CSSProperties;
  tableHeaderStyle: { display: string; justifyContent: string; alignItems: string; marginBottom: string; flexWrap: "wrap"; gap: string; };
  tableStyle: { width: string; borderCollapse: "collapse"; textAlign: "left"; };
  tableWrapperStyle: { overflowX: "auto"; borderRadius: string; border: string; backgroundColor: string; };
  tdStyle: { padding: string; fontSize: string; color: string; fontWeight: number; };
  thStyle: { backgroundColor: string; color: string; padding: string; fontWeight: number; fontSize: string; letterSpacing: string; textTransform: "uppercase"; borderBottom: string; };
  trips: Viaje[];
  trStyle: { borderBottom: string; transition: string; };
  usersContainerStyle: { backgroundColor: string; border: string; borderRadius: string; padding: string; color: string; boxShadow: string; };
}

export const TripsView: React.FC<TripsViewProps> = ({
  activateButtonStyle,
  activeTab,
  addButtonStyle,
  canManageOperations,
  canMonitorOperations,
  cardTitleStyle,
  crudError,
  errorBannerStyle,
  handleFinalizeTrip,
  loadingTableStyle,
  loadingTrips,
  openCreateTripModal,
  statusBadgeStyle,
  tableHeaderStyle,
  tableStyle,
  tableWrapperStyle,
  tdStyle,
  thStyle,
  trips,
  trStyle,
  usersContainerStyle,
}) => {
  return (
    <>
    {activeTab === 'trips' && canMonitorOperations && (
      <div className="dashboard-view data-view" style={usersContainerStyle}>
        <div className="data-view-header" style={tableHeaderStyle}>
          <h2 style={cardTitleStyle}>Planificación de Viajes Diarios</h2>
          {canManageOperations && (
            <button className="button-with-icon" onClick={openCreateTripModal} style={addButtonStyle}>
              <Plus size={16} /> Registrar Despacho
            </button>
          )}
        </div>

        {crudError && (
          <div style={errorBannerStyle}>
             {crudError}
          </div>
        )}

        {loadingTrips ? (
          <div style={loadingTableStyle}>Cargando viajes programados de SQL Server...</div>
        ) : (
          <div className="responsive-table" style={tableWrapperStyle}>
            <table style={tableStyle}>
              <thead>
                <tr>
                  <th style={thStyle}>ID</th>
                  <th style={thStyle}>Piloto</th>
                  <th style={thStyle}>Autobús (Placa)</th>
                  <th style={thStyle}>Ruta Asignada</th>
                  <th style={thStyle}>Hora Salida</th>
                  <th style={thStyle}>Hora Llegada</th>
                  <th style={thStyle}>Estado</th>
                  <th style={thStyle}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {trips.map((t) => (
                  <tr key={t.idViaje} style={trStyle}>
                    <td data-label="ID" style={tdStyle}>{t.idViaje}</td>
                    <td data-label="Piloto" style={tdStyle}>{t.nombrePiloto}</td>
                    <td data-label="Autobús" style={tdStyle}>{t.placaAutobus}</td>
                    <td data-label="Ruta" style={tdStyle}>{t.nombreRuta || 'N/D'}</td>
                    <td data-label="Salida" style={tdStyle}>{new Date(t.fechaInicio).toLocaleString()}</td>
                    <td data-label="Llegada" style={tdStyle}>
                      {t.fechaFin ? new Date(t.fechaFin).toLocaleString() : 'En Tránsito'}
                    </td>
                    <td data-label="Estado" style={tdStyle}>
                      <span style={statusBadgeStyle(t.estadoViaje)}>{t.estadoViaje}</span>
                    </td>
                    <td data-label="Acciones" style={tdStyle}>
                      {t.estadoViaje === 'En Curso' && canManageOperations ? (
                        <button onClick={() => handleFinalizeTrip(t.idViaje)} style={activateButtonStyle}>
                          Finalizar Viaje
                        </button>
                      ) : (
                        <span style={{ color: '#8b9bb4', fontSize: '0.85rem' }}>Ninguna</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    )}
    </>
  );
};
