import { Dialog, Field } from '../Dialog';
import { Save, Users } from 'lucide-react';
import { AnimatedSelect } from '../AnimatedSelect';
import { type ManagedUser } from '../../types/dashboard';
import React from 'react';

export interface EntityFormModalProps {
  crudError: string | null;
  editingUserId: number | null;
  formContrasena: string;
  formEstado: "Activo" | "Inactivo";
  formLogin: string;
  formNombre: string;
  formRol: "Piloto" | "Administrador" | "Supervisor" | "SuperAdministrador";
  handleSaveUser: (e: React.FormEvent) => Promise<void>;
  setFormContrasena: React.Dispatch<React.SetStateAction<string>>;
  setFormEstado: React.Dispatch<React.SetStateAction<"Activo" | "Inactivo">>;
  setFormLogin: React.Dispatch<React.SetStateAction<string>>;
  setFormNombre: React.Dispatch<React.SetStateAction<string>>;
  setFormRol: React.Dispatch<React.SetStateAction<"Piloto" | "Administrador" | "Supervisor" | "SuperAdministrador">>;
  setShowModal: React.Dispatch<React.SetStateAction<boolean>>;
  showModal: boolean;
}

export const EntityFormModal: React.FC<EntityFormModalProps> = ({
  crudError,
  editingUserId,
  formContrasena,
  formEstado,
  formLogin,
  formNombre,
  formRol,
  handleSaveUser,
  setFormContrasena,
  setFormEstado,
  setFormLogin,
  setFormNombre,
  setFormRol,
  setShowModal,
  showModal,
}) => {
  return (
    <>
    {showModal && (
      <Dialog
        kicker="Personal"
        icon={<Users size={20} />}
        title={editingUserId === null ? 'Agregar persona' : 'Editar persona'}
        description={editingUserId === null
          ? 'Crea el acceso para un piloto, supervisor o administrador.'
          : 'Actualiza sus datos. Deja la contraseña vacía para conservar la actual.'}
        onClose={() => setShowModal(false)}
        footer={(
          <>
            <button type="button" className="pill-button is-ghost" onClick={() => setShowModal(false)}>Cancelar</button>
            <button type="submit" form="user-form" className="pill-button"><Save size={16} aria-hidden="true" /> Guardar</button>
          </>
        )}
      >
        {crudError && <div role="alert" className="auth-alert">{crudError}</div>}
        <form id="user-form" className="dlg-form" onSubmit={handleSaveUser}>
          <Field label="Nombre completo" htmlFor="user-name" wide>
            <input id="user-name" className="dlg-input" type="text" value={formNombre} onChange={(e) => setFormNombre(e.target.value)} required autoFocus placeholder="Ej. Juan Pérez" />
          </Field>
          <Field label="Usuario para entrar" htmlFor="user-login">
            <input id="user-login" className="dlg-input" type="text" value={formLogin} onChange={(e) => setFormLogin(e.target.value)} required autoComplete="off" placeholder="Ej. jperez" />
          </Field>
          <Field label="Rol">
            <AnimatedSelect aria-label="Rol del usuario" value={formRol} onChange={(e) => setFormRol(e.target.value as ManagedUser['tipoRol'])}>
              <option value="Piloto">Piloto</option>
              <option value="Administrador">Administrador</option>
              <option value="Supervisor">Supervisor</option>
            </AnimatedSelect>
          </Field>
          <Field
            label="Contraseña"
            htmlFor="user-password"
            hint={editingUserId !== null ? 'Déjala vacía para conservar la actual.' : 'Mínimo 12 caracteres.'}
          >
            <input
              id="user-password"
              className="dlg-input"
              type="password"
              value={formContrasena}
              onChange={(e) => setFormContrasena(e.target.value)}
              required={editingUserId === null}
              minLength={formContrasena ? 12 : undefined}
              maxLength={128}
              autoComplete="new-password"
              placeholder={editingUserId !== null ? '••••••••••••' : 'Nueva contraseña'}
            />
          </Field>
          <Field label="Estado">
            <AnimatedSelect aria-label="Estado del usuario" value={formEstado} onChange={(e) => setFormEstado(e.target.value as ManagedUser['estado'])}>
              <option value="Activo">Activo</option>
              <option value="Inactivo">Inactivo</option>
            </AnimatedSelect>
          </Field>
        </form>
      </Dialog>
    )}
    </>
  );
};
