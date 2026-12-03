import { Pencil, Plus, Search, Trash2, UserRoundCheck, UserRoundX } from 'lucide-react';
import { type DashboardTab, type ManagedUser } from '../../types/dashboard';
import React from 'react';
import type { User } from '../../context/authContextValue';

export interface UsersViewProps {
  activeTab: DashboardTab;
  crudError: string | null;
  directoryFilter: string;
  directoryQuery: string;
  handleDeleteUser: (targetUser: ManagedUser) => void;
  handleToggleEstado: (targetUser: ManagedUser) => Promise<void>;
  loadingUsers: boolean;
  openCreateModal: () => void;
  openEditModal: (targetUser: ManagedUser) => void;
  setDirectoryFilter: React.Dispatch<React.SetStateAction<string>>;
  setDirectoryQuery: React.Dispatch<React.SetStateAction<string>>;
  user: User | null;
  users: ManagedUser[];
}

export const UsersView: React.FC<UsersViewProps> = ({
  activeTab,
  crudError,
  directoryFilter,
  directoryQuery,
  handleDeleteUser,
  handleToggleEstado,
  loadingUsers,
  openCreateModal,
  openEditModal,
  setDirectoryFilter,
  setDirectoryQuery,
  user,
  users,
}) => {
  return (
    <>
    {activeTab === 'users' && (user?.tipoRol === 'Administrador' || user?.tipoRol === 'SuperAdministrador') && (() => {
      const q = directoryQuery.trim().toLowerCase();
      const roleGroup = (rol: string) => rol === 'Piloto' ? 'pilots' : rol === 'Supervisor' ? 'supervisors' : 'admins';
      const counts = { all: users.length, pilots: 0, supervisors: 0, admins: 0 } as Record<string, number>;
      users.forEach((u) => { counts[roleGroup(u.tipoRol)] += 1; });
      const visible = users.filter((u) => (directoryFilter === 'all' || roleGroup(u.tipoRol) === directoryFilter)
        && (!q || u.nombreCompleto.toLowerCase().includes(q) || u.usuarioLogin.toLowerCase().includes(q)));
      const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';
      return (
        <div className="screen directory-screen">
          <header className="screen-head">
            <div>
              <h1>Personal</h1>
              <p>{users.length} personas con acceso al sistema.</p>
            </div>
            <div className="screen-head-actions">
              <button type="button" className="pill-button is-highlight" onClick={openCreateModal}><Plus size={16} aria-hidden="true" /> Agregar persona</button>
            </div>
          </header>

          <div className="directory-tools">
            <label className="ops-search">
              <Search size={16} aria-hidden="true" />
              <input type="search" placeholder="Nombre o usuario" aria-label="Buscar personal" value={directoryQuery} onChange={(e) => setDirectoryQuery(e.target.value)} />
            </label>
            <div className="ops-segment is-inline" role="group" aria-label="Filtrar por perfil">
              {[['all', 'Todos'], ['pilots', 'Pilotos'], ['supervisors', 'Supervisores'], ['admins', 'Administración']].map(([key, label]) => (
                <button key={key} type="button" aria-pressed={directoryFilter === key} onClick={() => setDirectoryFilter(key)}>
                  {label} <span>{counts[key]}</span>
                </button>
              ))}
            </div>
          </div>

          {crudError && <div role="alert" className="inline-error">{crudError}</div>}

          {loadingUsers ? (
            <p className="feed-empty">Cargando personal…</p>
          ) : visible.length === 0 ? (
            <p className="feed-empty">Nadie coincide con la búsqueda.</p>
          ) : (
            <ul className="dir-list" aria-label="Personal registrado">
              {visible.map((u) => (
                <li key={u.idUsuario} className="dir-row person-row" data-inactive={u.estado !== 'Activo' || undefined}>
                  <span className="dir-avatar" aria-hidden="true">{initials(u.nombreCompleto)}</span>
                  <div className="dir-main">
                    <strong>{u.nombreCompleto}</strong>
                    <span>@{u.usuarioLogin}</span>
                  </div>
                  <span className={`role-chip is-${roleGroup(u.tipoRol)}`}>{u.tipoRol}</span>
                  <span className={`state-text ${u.estado === 'Activo' ? 'is-on' : 'is-off'}`}>{u.estado === 'Activo' ? 'Activo' : 'Sin acceso'}</span>
                  <div className="dir-actions">
                    <button type="button" className="pill-button is-ghost" onClick={() => openEditModal(u)}><Pencil size={14} aria-hidden="true" /> Editar</button>
                    <button type="button" className="pill-button is-ghost" onClick={() => handleToggleEstado(u)}>
                      {u.estado === 'Activo' ? <><UserRoundX size={14} aria-hidden="true" /> Quitar acceso</> : <><UserRoundCheck size={14} aria-hidden="true" /> Dar acceso</>}
                    </button>
                    {u.usuarioLogin !== 'superadmin' && u.usuarioLogin !== 'admin' ? (
                      <button type="button" className="icon-pill is-danger" aria-label={`Eliminar a ${u.nombreCompleto}`} title="Eliminar" onClick={() => handleDeleteUser(u)}>
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    ) : <span className="icon-pill is-placeholder" aria-hidden="true" />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    })()}
    </>
  );
};
