import React from 'react';
import type { User } from '../../context/authContextValue';

export interface ChatContextMenuProps {
  chatContextMenu: { visible: boolean; x: number; y: number; idMensaje: string; } | null;
  handleDeleteChatMessage: (idMensaje: string) => void;
  isDark: boolean;
  setChatContextMenu: React.Dispatch<React.SetStateAction<{ visible: boolean; x: number; y: number; idMensaje: string; } | null>>;
  toggleMessageTimestamp: (idMensaje: string) => void;
  user: User | null;
}

export const ChatContextMenu: React.FC<ChatContextMenuProps> = ({
  chatContextMenu,
  handleDeleteChatMessage,
  isDark,
  setChatContextMenu,
  toggleMessageTimestamp,
  user,
}) => {
  return (
    <>
    {chatContextMenu && chatContextMenu.visible && (
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          top: Math.min(chatContextMenu.y, window.innerHeight - 90),
          left: Math.min(chatContextMenu.x, window.innerWidth - 180),
          backgroundColor: 'var(--surface)',
          border: `1px solid ${'var(--line)'}`,
          borderRadius: '12px',
          padding: '4px',
          boxShadow: isDark ? '0 12px 30px rgba(0, 0, 0, 0.6)' : '0 12px 30px rgba(0, 0, 0, 0.12)',
          zIndex: 99999,
          minWidth: '160px',
          display: 'flex',
          flexDirection: 'column',
          gap: '2px'
        }}
      >
        <button
          onClick={() => {
            const id = chatContextMenu.idMensaje;
            setChatContextMenu(null);
            toggleMessageTimestamp(id);
          }}
          style={{
            display: 'flex',
            alignItems: 'center',
            backgroundColor: 'transparent',
            border: 'none',
            color: 'var(--ink)',
            padding: '8px 12px',
            borderRadius: '8px',
            cursor: 'pointer',
            textAlign: 'left',
            fontSize: '0.82rem',
            fontWeight: 600,
            width: '100%',
            transition: 'background 0.15s ease'
          }}
          onMouseEnter={(e) => e.currentTarget.style.backgroundColor = 'var(--surface-soft)'}
          onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
        >
          Ver Fecha y Hora
        </button>
        {(user?.tipoRol === 'Administrador' || user?.tipoRol === 'SuperAdministrador') && (
          <button
            onClick={() => {
              const id = chatContextMenu.idMensaje;
              setChatContextMenu(null);
              handleDeleteChatMessage(id);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              backgroundColor: 'transparent',
              border: 'none',
              color: '#ef4444',
              padding: '8px 12px',
              borderRadius: '8px',
              cursor: 'pointer',
              textAlign: 'left',
              fontSize: '0.82rem',
              fontWeight: 600,
              width: '100%',
              transition: 'background 0.15s ease'
            }}
            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#fef2f2'}
            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
          >
            Eliminar Mensaje
          </button>
        )}
      </div>
    )}
    </>
  );
};
