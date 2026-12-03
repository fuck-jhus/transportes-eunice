import { MessageCircle, MessageSquare, Radio, Send, Trash2, Users } from 'lucide-react';
import { type ChatMessage, type DashboardTab, type ManagedUser } from '../../types/dashboard';
import React from 'react';
import { getChatInitials, getChatSenderVisual } from './helpers';
import type { User } from '../../context/authContextValue';

export interface ChatViewProps {
  activeTab: DashboardTab;
  chatInput: string;
  chatLoading: boolean;
  chatMessages: ChatMessage[];
  chatMessagesContainerRef: React.RefObject<HTMLDivElement | null>;
  chatMode: "general" | "private";
  chatSending: boolean;
  expandedMessageTimestamps: Record<string, boolean>;
  fetchUsers: () => Promise<void>;
  formInputStyle: { width: string; padding: string; backgroundColor: string; border: string; borderRadius: string; color: string; fontSize: string; outline: string; boxSizing: "border-box"; fontWeight: number; transition: string; };
  handleChatScroll: () => void;
  handleClearChatChannel: () => void;
  handleMessageContextMenu: (e: React.MouseEvent, msg: ChatMessage) => void;
  handleSendChatMessage: (textToSend?: string, tipo?: string) => Promise<void>;
  isDark: boolean;
  loadingUsers: boolean;
  saveButtonStyle: { backgroundColor: string; backgroundImage: string; border: string; color: string; borderRadius: string; padding: string; fontSize: string; fontWeight: number; cursor: string; boxShadow: string; transition: string; };
  selectedChatPilotId: number;
  selectedChatPilotName: string;
  setChatInput: (value: string) => void;
  setChatMode: React.Dispatch<React.SetStateAction<"general" | "private">>;
  setSelectedChatPilotId: React.Dispatch<React.SetStateAction<number>>;
  setSelectedChatPilotName: React.Dispatch<React.SetStateAction<string>>;
  setShowPassengerInbox: React.Dispatch<React.SetStateAction<boolean>>;
  toggleMessageTimestamp: (idMensaje: string) => void;
  user: User | null;
  users: ManagedUser[];
}

export const ChatView: React.FC<ChatViewProps> = ({
  activeTab,
  chatInput,
  chatLoading,
  chatMessages,
  chatMessagesContainerRef,
  chatMode,
  chatSending,
  expandedMessageTimestamps,
  fetchUsers,
  formInputStyle,
  handleChatScroll,
  handleClearChatChannel,
  handleMessageContextMenu,
  handleSendChatMessage,
  isDark,
  loadingUsers,
  saveButtonStyle,
  selectedChatPilotId,
  selectedChatPilotName,
  setChatInput,
  setChatMode,
  setSelectedChatPilotId,
  setSelectedChatPilotName,
  setShowPassengerInbox,
  toggleMessageTimestamp,
  user,
  users,
}) => {
  return (
    <>
    {activeTab === 'chat' && (
      <div className="dashboard-view chat-view">
        {/* Panel Izquierdo: Selector de Canales (General vs Privados) */}
        <div className="chat-channel-panel" style={{
          width: '320px',
          backgroundColor: 'var(--surface)',
          borderRadius: '14px',
          border: '1px solid var(--line)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          flexShrink: 0,
          boxShadow: 'var(--shadow-card)'
        }}>
          {/* Selector de Modo */}
          <div style={{ padding: '14px', borderBottom: '1px solid var(--line)', backgroundColor: 'var(--surface-soft)' }}>
            <div style={{
              display: 'flex',
              backgroundColor: 'var(--surface)',
              padding: '3px',
              borderRadius: '10px',
              border: '1px solid var(--line)',
              gap: '3px'
            }}>
              <button
                type="button"
                onClick={() => {
                  setChatMode('general');
                }}
                style={{
                  flex: 1,
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: chatMode === 'general' ? 'var(--accent)' : 'transparent',
                  color: chatMode === 'general' ? 'var(--on-accent)' : 'var(--muted)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: chatMode === 'general' ? '0 7px 18px var(--accent-shadow)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <Radio size={14} />
                <span>General</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setChatMode('private');
                  const pilotUsers = users.filter(u => u.tipoRol === 'Piloto');
                  if (pilotUsers.length > 0) {
                    const p = selectedChatPilotId && pilotUsers.some(x => x.idUsuario === selectedChatPilotId)
                      ? pilotUsers.find(x => x.idUsuario === selectedChatPilotId)!
                      : pilotUsers[0];
                    setSelectedChatPilotId(p.idUsuario);
                    setSelectedChatPilotName(p.nombreCompleto);
                  } else if (user?.tipoRol !== 'Piloto') {
                    fetchUsers();
                  }
                }}
                style={{
                  flex: 1,
                  padding: '7px 10px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: chatMode === 'private' ? 'var(--accent)' : 'transparent',
                  color: chatMode === 'private' ? 'var(--on-accent)' : 'var(--muted)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  boxShadow: chatMode === 'private' ? '0 7px 18px var(--accent-shadow)' : 'none',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <Users size={14} />
                <span>Privado</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPassengerInbox(true)}
                style={{
                  flex: 1,
                  padding: '7px 8px',
                  borderRadius: '8px',
                  border: 'none',
                  backgroundColor: 'transparent',
                  color: 'var(--muted)',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px'
                }}
              >
                <MessageCircle size={14} />
                <span>Pasajeros</span>
              </button>
            </div>
          </div>

          {/* Contenido del Panel Izquierdo según Modo */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '14px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {chatMode === 'general' ? (
              <>
                <div style={{
                  padding: '12px 14px',
                  borderRadius: '12px',
                  backgroundColor: 'var(--accent-soft)',
                  border: '1px solid var(--accent-line)'
                }}>
                  <div style={{ color: 'var(--accent)', fontWeight: 700, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Radio size={14} /> Canal de Radio General
                  </div>
                  <div style={{ color: 'var(--muted)', fontSize: '0.74rem', marginTop: '2px' }}>Toda la Flota Sincronizada</div>
                </div>

                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--subtle)', textTransform: 'uppercase', letterSpacing: '0.5px', marginTop: '8px' }}>
                  Pilotos en Turno ({users.filter(u => u.tipoRol === 'Piloto').length})
                </div>
                {users.filter(u => u.tipoRol === 'Piloto').length === 0 ? (
                  <div style={{ textAlign: 'center', padding: '14px', color: 'var(--subtle)', fontSize: '0.78rem' }}>
                    Cargando conductores...
                  </div>
                ) : (
                  users.filter(u => u.tipoRol === 'Piloto').map((pilot) => (
                    <div
                      key={pilot.idUsuario}
                      style={{
                        padding: '10px 12px',
                        borderRadius: '12px',
                        backgroundColor: 'var(--surface-soft)',
                        border: `1px solid ${'var(--line)'}`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px'
                      }}
                    >
                      <div style={{
                        width: '32px',
                        height: '32px',
                        borderRadius: '10px',
                        backgroundColor: 'var(--surface-soft)',
                        border: `1px solid ${'var(--line)'}`,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        color: 'var(--accent)',
                        flexShrink: 0
                      }}>
                        {pilot.nombreCompleto?.charAt(0) || 'P'}
                      </div>
                      <div style={{ flex: 1, overflow: 'hidden' }}>
                        <div style={{ color: 'var(--ink)', fontWeight: 600, fontSize: '0.84rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {pilot.nombreCompleto} {pilot.idUsuario === user?.idUsuario && ' (Tú)'}
                        </div>
                        <div style={{ color: pilot.estado === 'Activo' ? ('var(--success)') : ('var(--subtle)'), fontSize: '0.72rem', marginTop: '1px', fontWeight: 500 }}>
                          <span className={`presence-label ${pilot.estado === 'Activo' ? 'is-online' : ''}`}><span className="presence-dot" />{pilot.estado === 'Activo' ? 'En línea' : 'Desconectado'}</span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </>
            ) : (
              /* Modo Privado */
              <>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--subtle)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  {user?.tipoRol === 'Piloto' ? 'Canal con Despacho' : 'Seleccionar Piloto'}
                </div>

                {user?.tipoRol === 'Piloto' ? (
                  <div style={{
                    padding: '12px 14px',
                    borderRadius: '12px',
                    backgroundColor: 'var(--accent-soft)',
                    border: '1px solid var(--accent-line)'
                  }}>
                    <div style={{ color: 'var(--accent)', fontWeight: 700, fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <MessageSquare size={14} /> Centro de Despacho
                    </div>
                    <div style={{ color: 'var(--muted)', fontSize: '0.74rem', marginTop: '2px' }}>Línea Confidencial Directa</div>
                  </div>
                ) : (
                  loadingUsers ? (
                    <div style={{ textAlign: 'center', padding: '20px', color: 'var(--subtle)', fontSize: '0.8rem' }}>
                      Cargando pilotos...
                    </div>
                  ) : users.filter(u => u.tipoRol === 'Piloto').length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '20px', color: 'var(--subtle)', fontSize: '0.8rem' }}>
                      <div>No se encontraron pilotos registrados.</div>
                      <button
                        type="button"
                        onClick={() => fetchUsers()}
                        style={{
                          marginTop: '10px',
                          backgroundColor: 'var(--surface)',
                          color: 'var(--accent)',
                          border: `1.5px solid ${'var(--line)'}`,
                          padding: '6px 12px',
                          borderRadius: '8px',
                          cursor: 'pointer',
                          fontSize: '0.75rem',
                          fontWeight: 600
                        }}
                      >
                        Recargar Pilotos
                      </button>
                    </div>
                  ) : (
                    users.filter(u => u.tipoRol === 'Piloto').map((pilot) => {
                      const isActive = selectedChatPilotId === pilot.idUsuario;
                      return (
                        <button
                          key={pilot.idUsuario}
                          type="button"
                          onClick={() => {
                            setSelectedChatPilotId(pilot.idUsuario);
                            setSelectedChatPilotName(pilot.nombreCompleto);
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '10px',
                            padding: '10px 12px',
                            borderRadius: '12px',
                            backgroundColor: isActive ? 'var(--accent-soft)' : ('var(--surface)'),
                            border: `1px solid ${isActive ? 'var(--accent-line)' : ('var(--line)')}`,
                            color: 'var(--ink)',
                            cursor: 'pointer',
                            textAlign: 'left',
                            width: '100%',
                            transition: 'all 0.15s ease',
                            boxShadow: isActive ? '0 7px 18px var(--accent-shadow)' : 'none'
                          }}
                        >
                          <div style={{
                            width: '32px',
                            height: '32px',
                            borderRadius: '10px',
                            backgroundColor: isActive ? 'var(--accent-soft)' : ('var(--surface-soft)'),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            color: 'var(--accent)',
                            flexShrink: 0
                          }}>
                            {pilot.nombreCompleto?.charAt(0) || 'P'}
                          </div>
                          <div style={{ flex: 1, overflow: 'hidden' }}>
                            <div style={{ fontWeight: 600, fontSize: '0.84rem', color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {pilot.nombreCompleto}
                            </div>
                            <div style={{ fontSize: '0.72rem', color: pilot.estado === 'Activo' ? ('var(--success)') : ('var(--subtle)'), marginTop: '1px', fontWeight: 500 }}>
                              <span className={`presence-label ${pilot.estado === 'Activo' ? 'is-online' : ''}`}><span className="presence-dot" />{pilot.estado === 'Activo' ? 'Operativo' : 'Desconectado'}</span>
                            </div>
                          </div>
                        </button>
                      );
                    })
                  )
                )}
              </>
            )}
          </div>
        </div>

        {/* Panel Principal: Conversación */}
        <div className="chat-conversation-panel" style={{
          flex: 1,
          backgroundColor: 'var(--surface)',
          borderRadius: '14px',
          border: '1px solid var(--line)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: 'var(--shadow-card)'
        }}>
          {/* Header de Conversación */}
          <div className="chat-conversation-header" style={{
            padding: '16px 24px',
            borderBottom: '1px solid var(--line)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: 'var(--surface)'
          }}>
            <div>
              <h3 style={{ margin: 0, color: 'var(--ink)', fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700 }}>
                <span>
                  {chatMode === 'general'
                    ? 'Toda la flota'
                    : (user?.tipoRol === 'Piloto' ? 'Despacho' : selectedChatPilotName)}
                </span>
              </h3>
              <p style={{ margin: '2px 0 0 0', color: 'var(--muted)', fontSize: '0.82rem' }}>
                {chatMode === 'general'
                  ? 'Lo ven todos los pilotos y la administración.'
                  : (user?.tipoRol === 'Piloto' ? 'Solo tú, despacho y supervisión.' : 'Solo este piloto, despacho y supervisión.')}
              </p>
            </div>

            <div className="chat-conversation-actions" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              {(user?.tipoRol === 'Administrador' || user?.tipoRol === 'SuperAdministrador') && chatMessages.length > 0 && (
                <button
                  onClick={handleClearChatChannel}
                  style={{
                    backgroundColor: isDark ? 'rgba(239, 68, 68, 0.15)' : '#fef2f2',
                    border: `1px solid ${isDark ? 'rgba(239, 68, 68, 0.3)' : '#fecaca'}`,
                    borderRadius: '8px',
                    color: '#ef4444',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    padding: '5px 12px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                  }}
                >
                  <Trash2 size={13} />
                  <span>Vaciar Chat</span>
                </button>
              )}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                backgroundColor: 'var(--accent-soft)',
                padding: '5px 12px',
                borderRadius: '8px',
                border: '1px solid var(--accent-line)',
                color: 'var(--accent)',
                fontSize: '0.75rem',
                fontWeight: 700,
                gap: '6px'
              }}>
                <Radio size={12} />
                <span>{chatMode === 'general' ? 'CANAL GENERAL' : 'CANAL PRIVADO'}</span>
              </div>
            </div>
          </div>

          {/* Hilo de Mensajes */}
          <div
            className="chat-messages"
            ref={chatMessagesContainerRef}
            onScroll={handleChatScroll}
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: '20px 24px',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              backgroundColor: 'var(--canvas)'
            }}
          >
            {chatLoading ? (
              <div style={{ margin: 'auto', color: 'var(--muted)', fontSize: '0.88rem' }}>Cargando mensajes...</div>
            ) : chatMessages.length === 0 ? (
              <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--muted)', fontSize: '0.88rem' }}>
                No hay mensajes en esta conversación.
              </div>
            ) : (
              chatMessages.map((msg) => {
                const isMine = msg.idEmisor === user?.idUsuario;
                const isAdmin = msg.rolEmisor === 'Administrador' || msg.rolEmisor === 'SuperAdministrador' || msg.rolEmisor === 'Supervisor';
                const isCurrentViewerAdmin = user?.tipoRol === 'Administrador' || user?.tipoRol === 'SuperAdministrador';
                const isExpanded = !!expandedMessageTimestamps[msg.idMensaje];
                const dateStr = msg.fechaHora ? new Date(msg.fechaHora).toLocaleDateString([], { day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
                const timeStr = msg.fechaHora ? new Date(msg.fechaHora).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
                const shortTimeStr = msg.fechaHora ? new Date(msg.fechaHora).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '';
                const senderVisual = getChatSenderVisual(msg.idEmisor, msg.nombreEmisor);
                return (
                  <div
                    key={msg.idMensaje}
                    style={{
                      display: 'flex',
                      justifyContent: isMine ? 'flex-end' : 'flex-start',
                      alignItems: 'flex-end',
                      gap: '9px',
                      width: '100%'
                    }}
                  >
                    {!isMine && (
                      <div
                        aria-label={`Mensaje de ${msg.nombreEmisor}`}
                        title={msg.nombreEmisor}
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '999px',
                          flexShrink: 0,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          backgroundColor: senderVisual.accent,
                          color: '#ffffff',
                          fontSize: '0.72rem',
                          fontWeight: 900,
                          letterSpacing: '0.02em',
                          boxShadow: `0 0 0 3px ${'var(--canvas)'}`
                        }}
                      >
                        {getChatInitials(msg.nombreEmisor)}
                      </div>
                    )}
                    <div
                      className="chat-message-bubble"
                      onClick={() => toggleMessageTimestamp(msg.idMensaje)}
                      onContextMenu={(e) => handleMessageContextMenu(e, msg)}
                      title={isCurrentViewerAdmin ? "Click para ver fecha/hora • Click derecho para eliminar" : "Click para ver fecha/hora"}
                      style={{
                        maxWidth: '72%',
                        backgroundColor: isMine ? 'var(--accent)' : 'var(--surface)',
                        border: `1px solid ${isMine ? 'var(--accent)' : 'var(--line)'}`,
                        borderRadius: '18px',
                        borderBottomRightRadius: isMine ? '6px' : '18px',
                        borderBottomLeftRadius: isMine ? '18px' : '6px',
                        padding: '10px 16px',
                        color: isMine ? 'var(--on-accent)' : ('var(--ink)'),
                        cursor: 'pointer',
                        userSelect: 'none',
                        position: 'relative',
                        boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.3)' : '0 1px 3px rgba(0,0,0,0.03)'
                      }}
                    >
                      {!isMine && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                          <span style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            padding: '2px 6px',
                            borderRadius: '4px',
                            backgroundColor: isDark ? '#0b0f19aa' : '#ffffffaa',
                            border: `1px solid ${senderVisual.accent}55`,
                            color: senderVisual.accent
                          }}>
                            {isAdmin ? 'ADMIN' : 'PILOTO'}
                          </span>
                          <span style={{ fontSize: '0.8rem', fontWeight: 800, color: senderVisual.accent }}>
                            {msg.nombreEmisor}
                          </span>
                        </div>
                      )}
                      <div style={{ fontSize: '0.9rem', lineHeight: '1.45', wordBreak: 'break-word', color: isMine ? 'var(--on-accent)' : ('var(--ink)') }}>
                        {msg.contenido}
                      </div>
                      <div style={{
                        display: 'flex',
                        justifyContent: 'flex-end',
                        alignItems: 'center',
                        gap: '5px',
                        marginTop: '5px',
                        color: isMine ? 'rgba(255,255,255,0.76)' : ('var(--muted)'),
                        fontSize: '0.68rem',
                        fontWeight: 600
                      }}>
                        {isMine && <span>Tú</span>}
                        {isMine && <span>·</span>}
                        <span>{shortTimeStr}</span>
                      </div>
                      {isExpanded && (
                        <div style={{
                          fontSize: '0.72rem',
                          color: isMine ? 'rgba(255,255,255,0.86)' : ('var(--muted)'),
                          marginTop: '6px',
                          paddingTop: '6px',
                          borderTop: `1px solid ${isMine ? 'rgba(255,255,255,0.3)' : `${senderVisual.accent}44`}`,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px'
                        }}>
                          <span>{dateStr}</span>
                          <span style={{ fontWeight: 600 }}>{timeStr}</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Chips de Respuestas Rápidas */}
          <div className="chat-quick-replies" style={{
            padding: '10px 24px',
            backgroundColor: 'var(--surface)',
            borderTop: `1px solid ${'var(--surface-soft)'}`,
            display: 'flex',
            gap: '8px',
            overflowX: 'auto',
            flexShrink: 0
          }}>
            {(chatMode === 'general'
              ? (user?.tipoRol === 'Piloto'
                  ? [
                      { label: 'Tráfico denso', text: 'Aviso de Piloto: Tráfico pesado en el tramo actual, avance lento.' },
                      { label: 'Parada momentánea', text: 'Aviso de Piloto: Realizando parada breve por tráfico/pasajeros.' },
                      { label: 'Falla mecánica', text: 'Precaución: Revisión técnica preventiva en curso en mi unidad.' },
                      { label: 'En ruta sin novedades', text: 'Reporte: En ruta normal y cumpliendo itinerario.' }
                    ]
                  : [
                      { label: 'Aviso General', text: 'Atención a todos los pilotos: Mantener velocidad moderada y precaución.' },
                      { label: 'Alerta Lluvia', text: 'Alerta Meteorológica: Reporte de lluvia en ruta, aumenten distancia de frenado.' },
                      { label: 'Desvío de Flota', text: 'Indicación General: Hay desvíos por trabajos en la vía principal.' },
                      { label: 'Enterado y recibido', text: 'Enterado del reporte de la flota. Buen turno y precaución.' }
                    ]
                )
              : (user?.tipoRol === 'Piloto'
                  ? [
                      { label: 'Consulta Directa', text: 'Buenos días central, solicito información sobre el siguiente horario de salida.' },
                      { label: 'Reporte Privado', text: 'Central, me detengo momentáneamente por inconveniente menor en la unidad.' },
                      { label: 'Turno Iniciado', text: 'Iniciando recorrido asignado con unidad en perfecto estado.' }
                    ]
                  : [
                      { label: 'Moderar Velocidad', text: 'Favor de reducir la velocidad en el siguiente tramo por seguridad vial.' },
                      { label: 'Nueva Indicación', text: 'Te asignamos un ajuste temporal de parada en la siguiente estación.' },
                      { label: 'Recibido Directo', text: 'Recibido y registrado en la bitácora de despacho.' }
                    ]
                )
            ).map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendChatMessage(chip.text, 'alerta')}
                disabled={user?.tipoRol === 'Supervisor'}
                style={{
                  backgroundColor: 'var(--surface-soft)',
                  color: 'var(--muted)',
                  border: `1.5px solid ${'var(--line)'}`,
                  borderRadius: '10px',
                  padding: '6px 14px',
                  fontSize: '0.8rem',
                  fontWeight: 600,
                  cursor: user?.tipoRol === 'Supervisor' ? 'not-allowed' : 'pointer',
                  opacity: user?.tipoRol === 'Supervisor' ? 0.48 : 1,
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease'
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = isDark ? '#374151' : '#f1f5f9';
                  e.currentTarget.style.color = 'var(--ink)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = 'var(--surface-soft)';
                  e.currentTarget.style.color = 'var(--muted)';
                }}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Formulario de Envío de Mensaje */}
          <form
            className="chat-composer"
            onSubmit={(e) => {
              e.preventDefault();
              handleSendChatMessage();
            }}
            style={{
              padding: '16px 24px',
              borderTop: `1px solid ${'var(--surface-soft)'}`,
              display: 'flex',
              gap: '12px',
              alignItems: 'center',
              backgroundColor: 'var(--surface)',
              flexShrink: 0
            }}
          >
            <input
              type="text"
              placeholder={user?.tipoRol === 'Supervisor' ? 'Canal disponible en modo auditoría' : chatMode === 'general' ? 'Escribe un mensaje al canal general de la flota...' : 'Visible para el piloto, administración y supervisión...'}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              disabled={user?.tipoRol === 'Supervisor'}
              style={{
                ...formInputStyle,
                backgroundColor: 'var(--surface-soft)',
                borderColor: 'var(--line)',
                color: 'var(--ink)',
                padding: '12px 18px',
                borderRadius: '14px',
                fontSize: '0.9rem',
                fontWeight: 500
              }}
            />
            <button
              type="submit"
              disabled={user?.tipoRol === 'Supervisor' || !chatInput.trim() || chatSending}
              style={{
                ...saveButtonStyle,
                backgroundColor: user?.tipoRol !== 'Supervisor' && chatInput.trim() && !chatSending ? 'var(--accent)' : ('var(--line-strong)'),
                padding: '12px 22px',
                borderRadius: '14px',
                opacity: user?.tipoRol !== 'Supervisor' && chatInput.trim() && !chatSending ? 1 : 0.6,
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                fontWeight: 600,
                fontSize: '0.88rem',
                boxShadow: user?.tipoRol !== 'Supervisor' && chatInput.trim() && !chatSending ? '0 7px 18px var(--accent-shadow)' : 'none'
              }}
            >
              <Send size={15} />
              <span>{chatSending ? 'Enviando...' : 'Enviar'}</span>
            </button>
          </form>
        </div>
      </div>
    )}
    </>
  );
};
