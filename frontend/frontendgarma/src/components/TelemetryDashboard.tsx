import React, { useState, useEffect, useRef, useCallback } from 'react';
import { isAxiosError } from 'axios';
import { useAuth } from '../context/useAuth';
import api, { buildWebSocketUrl } from '../services/api';
import { ConfirmationDialog } from './ConfirmationDialog';
import { Dialog, Field } from './Dialog';
import type { ConfirmationState } from './ConfirmationDialog';
import { AnimatedSelect } from './AnimatedSelect';
import { ToastViewport } from './ToastViewport';
import type { ToastNotification, ToastTone } from './ToastViewport';
import { DashboardHeader } from './DashboardHeader';
import { DashboardSidebar } from './DashboardSidebar';
import { PilotTrackingBar } from './PilotTrackingBar';
import { PassengerInbox } from './PassengerInbox';
import { BusQrModal } from './BusQrModal';
import { RouteStopsModal } from './RouteStopsModal';
import { usePilotTelemetry, type PilotNavigationState } from '../hooks/usePilotTelemetry';
import { getDashboardStyles } from '../styles/dashboardStyles';
import { hasValidCoordinates } from '../utils/mapSupport';
import QRCode from 'qrcode';
import type { Alerta, Autobus, ChatMessage, DashboardTab, LiveTelemetryData, ManagedUser, Ruta, Viaje } from '../types/dashboard';
import { 
  Navigation, 
  Bus, 
  Save,
  RefreshCw,
  Copy,
  ExternalLink,
  QrCode,
  MapPin,
  BookmarkPlus
} from 'lucide-react';
import { FleetMapView } from './dashboard/FleetMapView';
import { UsersView } from './dashboard/UsersView';
import { EntityFormModal } from './dashboard/EntityFormModal';
import { RoutesView } from './dashboard/RoutesView';
import { BusesView } from './dashboard/BusesView';
import { TripsView } from './dashboard/TripsView';
import { AlertsView } from './dashboard/AlertsView';
import { ActivityView } from './dashboard/ActivityView';
import { ChatView } from './dashboard/ChatView';
import { ChatContextMenu } from './dashboard/ChatContextMenu';

interface PublicTripAccess {
  activo: boolean;
  token?: string;
  fechaExpiracion?: string;
  chatHabilitado: boolean;
}

interface ApiErrorPayload {
  mensaje?: string;
  title?: string;
  errors?: Record<string, string[]>;
}

const getApiErrorMessage = (error: unknown, fallback: string): string => {
  if (isAxiosError<ApiErrorPayload>(error)) {
    const payload = error.response?.data;
    if (payload?.mensaje) return payload.mensaje;
    const validationMessage = payload?.errors
      ? Object.values(payload.errors).flat().find(Boolean)
      : undefined;
    return validationMessage ?? payload?.title ?? fallback;
  }
  return fallback;
};

const finiteNumber = (value: unknown, fallback = 0): number => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const normalizeLiveTelemetry = (item: LiveTelemetryData, receivedAt: number): LiveTelemetryData => {
  const latitud = finiteNumber(item.latitud);
  const longitud = finiteNumber(item.longitud);
  const isPrivacyMode = Boolean(item.isPrivacyMode);
  return {
    ...item,
    latitud,
    longitud,
    velocidadKmh: Math.max(0, finiteNumber(item.velocidadKmh)),
    destinoLat: item.destinoLat == null ? null : finiteNumber(item.destinoLat),
    destinoLng: item.destinoLng == null ? null : finiteNumber(item.destinoLng),
    destinoNombre: item.destinoNombre || null,
    isTripActive: Boolean(item.isTripActive),
    isPrivacyMode,
    locationStatus: isPrivacyMode ? 'privacy' : hasValidCoordinates(latitud, longitud) ? 'tracking' : 'unavailable',
    lastUpdated: receivedAt,
    lastObservedAt: Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(item.fechaHoraDispositivo) ? item.fechaHoraDispositivo : `${item.fechaHoraDispositivo}Z`) || 0,
  };
};

const createLiveSnapshot = (items: LiveTelemetryData[], receivedAt: number): Record<string, LiveTelemetryData> => {
  const snapshot: Record<string, LiveTelemetryData> = {};
  items.forEach((item) => {
    if (!item?.placaAutobus || item.isOffline) return;
    if (item.placaAutobus.toUpperCase() === 'PRUEBA' || item.nombrePiloto?.toLowerCase().includes('administrador')) return;
    snapshot[item.placaAutobus] = normalizeLiveTelemetry(item, receivedAt);
  });
  return snapshot;
};

const mergeLiveSnapshot = (
  current: Record<string, LiveTelemetryData>,
  items: LiveTelemetryData[],
  requestStartedAt: number,
  receivedAt: number,
) => {
  const snapshot = createLiveSnapshot(items, receivedAt);
  Object.entries(current).forEach(([plate, bus]) => {
    if (!bus.isOffline && (bus.lastUpdated ?? 0) > requestStartedAt) {
      snapshot[plate] = bus;
    }
  });
  return snapshot;
};

export const TelemetryDashboard: React.FC = () => {
  const { user, logout } = useAuth();
  const canManageOperations = user?.tipoRol === 'Administrador' || user?.tipoRol === 'SuperAdministrador';
  const canMonitorOperations = canManageOperations || user?.tipoRol === 'Supervisor';

  // Estado y sincronización de Tema Oscuro / Claro
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('garma_theme');
    return (saved === 'dark' || saved === 'light') ? saved : 'light';
  });
  const isDark = theme === 'dark';
  const [freshnessTimestamp, setFreshnessTimestamp] = useState(() => Date.now());
  const [lastTelemetrySyncAt, setLastTelemetrySyncAt] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<ToastNotification[]>([]);
  const toastIdRef = useRef(0);
  const historicalRequestIdRef = useRef(0);

  const dismissNotification = useCallback((id: number) => {
    setNotifications((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = ++toastIdRef.current;
    setNotifications((current) => [...current.slice(-3), { id, message, tone }]);
  }, []);

  const toggleTheme = () => {
    const nextTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(nextTheme);
    localStorage.setItem('garma_theme', nextTheme);
  };

  useEffect(() => {
    if (theme === 'dark') {
      document.body.classList.add('dark-theme');
    } else {
      document.body.classList.remove('dark-theme');
    }
  }, [theme]);

  useEffect(() => {
    const timer = window.setInterval(() => setFreshnessTimestamp(Date.now()), 5000);
    return () => window.clearInterval(timer);
  }, []);

  // Generación de estilos dinámicos para modo claro/oscuro
  const {
    containerStyle,
    mainContentWrapperStyle,
    cardTitleStyle,
    usersContainerStyle,
    tableHeaderStyle,
    addButtonStyle,
    loadingTableStyle,
    tableWrapperStyle,
    tableStyle,
    thStyle,
    trStyle,
    tdStyle,
    activateButtonStyle,
    statusBadgeStyle,
    errorBannerStyle,
    formInputStyle,
    saveButtonStyle
  } = getDashboardStyles(isDark);

  // Estados de Flota en Vivo y Rutas
  const [liveBuses, setLiveBuses] = useState<Record<string, LiveTelemetryData>>({});
  const [activeLiveRoutePlaca, setActiveLiveRoutePlaca] = useState<string | null>(null);

  const handleToggleLiveRoute = (placa: string) => {
    setActiveLiveRoutePlaca((prev) => (prev === placa ? null : placa));
  };

  // Desduplicar por placa: dos unidades distintas no deben desaparecer por compartir nombre de piloto.
  const getDeduplicatedLiveBuses = (busesRecord: Record<string, LiveTelemetryData>) => {
    const rawList = Object.values(busesRecord);
    const plateMap = new Map<string, LiveTelemetryData>();

    rawList.forEach((b) => {
      if (
        b.placaAutobus?.toUpperCase() === 'PRUEBA' ||
        b.nombrePiloto?.toLowerCase().includes('administrador')
      ) {
        return;
      }
      const plateKey = b.placaAutobus.trim().toUpperCase();
      const existing = plateMap.get(plateKey);
      if (!existing) {
        plateMap.set(plateKey, b);
      } else {
        const existingHasCoords = hasValidCoordinates(existing.latitud, existing.longitud);
        const bHasCoords = hasValidCoordinates(b.latitud, b.longitud);
        if (!existingHasCoords && bHasCoords) {
          plateMap.set(plateKey, b);
        } else if ((b.lastUpdated || 0) > (existing.lastUpdated || 0)) {
          plateMap.set(plateKey, b);
        }
      }
    });

    return Array.from(plateMap.values());
  };

  // Une telemetría y catálogo: la pestaña "Flota" también debe mostrar unidades
  // registradas que todavía no hayan enviado una ubicación.
  const getTrackingFleet = () => {
    const fleetMap = new Map<string, LiveTelemetryData>();

    getDeduplicatedLiveBuses(liveBuses).forEach((liveBus) => {
      fleetMap.set(liveBus.placaAutobus.trim().toUpperCase(), liveBus);
    });

    buses.forEach((registeredBus) => {
      const plateKey = registeredBus.placa.trim().toUpperCase();
      if (!plateKey || plateKey === 'PRUEBA') return;

      const existingLiveBus = fleetMap.get(plateKey);
      if (existingLiveBus) {
        fleetMap.set(plateKey, {
          ...existingLiveBus,
          marcaModelo: registeredBus.marcaModelo,
          registeredStatus: registeredBus.estado,
        });
        return;
      }

      const assignedTrip = trips.find((trip) => (
        trip.estadoViaje === 'En Curso' && (
          trip.idAutobus === registeredBus.idAutobus ||
          trip.placaAutobus?.trim().toUpperCase() === plateKey
        )
      ));

      fleetMap.set(plateKey, {
        placaAutobus: registeredBus.placa,
        nombrePiloto: assignedTrip?.nombrePiloto || 'Sin piloto en turno',
        nombreRuta: assignedTrip?.nombreRuta || 'Sin ruta asignada',
        velocidadKmh: 0,
        latitud: 0,
        longitud: 0,
        fechaHoraDispositivo: '',
        locationStatus: 'unavailable',
        isOffline: true,
        marcaModelo: registeredBus.marcaModelo,
        registeredStatus: registeredBus.estado,
      });
    });

    return Array.from(fleetMap.values());
  };

  // Estados para Vista SaaS Tracking Split-Screen
  const [trackingSearchQuery, setTrackingSearchQuery] = useState<string>('');
  const [directoryQuery, setDirectoryQuery] = useState<string>('');
  const [directoryFilter, setDirectoryFilter] = useState<string>('all');
  const [trackingTabFilter, setTrackingTabFilter] = useState<'active' | 'all'>('active');
  const [focusedBusPlaca, setFocusedBusPlaca] = useState<string | null>(null);

  // Estados para Navegación del Panel
  const [activeTab, setActiveTab] = useState<DashboardTab>('map');
  // Cada pantalla de directorio tiene sus propios filtros: al cambiar de pantalla se empieza limpio.
  const [directoryTab, setDirectoryTab] = useState(activeTab);
  if (directoryTab !== activeTab) {
    setDirectoryTab(activeTab);
    setDirectoryQuery('');
    setDirectoryFilter('all');
  }

  // Estados para el Módulo de Chat en Tiempo Real (General & Privado)
  const [chatMode, setChatMode] = useState<'general' | 'private'>('general');
  const [showPassengerInbox, setShowPassengerInbox] = useState(false);
  const [qrBus, setQrBus] = useState<Autobus | null>(null);
  const [stopsRoute, setStopsRoute] = useState<Ruta | null>(null);
  const [selectedChatPilotId, setSelectedChatPilotId] = useState<number>(0);
  const [selectedChatPilotName, setSelectedChatPilotName] = useState<string>('Piloto');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatDraftKey = chatMode === 'general' ? 'general' : `pilot:${user?.tipoRol === 'Piloto' ? user.idUsuario : selectedChatPilotId}`;
  const [chatDrafts, setChatDrafts] = useState<Record<string, string>>({});
  const chatInput = chatDrafts[chatDraftKey] ?? '';
  const setChatInput = (value: string) => setChatDrafts(previous => ({ ...previous, [chatDraftKey]: value }));
  const chatSendIds = useRef(new Map<string, { content: string; id: string }>());
  const [chatSending, setChatSending] = useState<boolean>(false);
  const [chatLoading, setChatLoading] = useState<boolean>(false);
  const [expandedMessageTimestamps, setExpandedMessageTimestamps] = useState<Record<string, boolean>>({});
  const chatModeRef = useRef(chatMode);
  const selectedChatPilotIdRef = useRef(selectedChatPilotId);

  useEffect(() => {
    chatModeRef.current = chatMode;
    selectedChatPilotIdRef.current = selectedChatPilotId;
  }, [chatMode, selectedChatPilotId]);

  const [chatContextMenu, setChatContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
    idMensaje: string;
  } | null>(null);

  const handleMessageContextMenu = (e: React.MouseEvent, msg: ChatMessage) => {
    if (user?.tipoRol !== 'Administrador' && user?.tipoRol !== 'SuperAdministrador') return;
    e.preventDefault();
    e.stopPropagation();
    setChatContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
      idMensaje: msg.idMensaje,
    });
  };

  useEffect(() => {
    const handleGlobalClose = () => {
      if (chatContextMenu) setChatContextMenu(null);
    };
    window.addEventListener('click', handleGlobalClose);
    return () => window.removeEventListener('click', handleGlobalClose);
  }, [chatContextMenu]);

  // Modal de Confirmación Personalizado con la estética de la Web App
  const [customConfirm, setCustomConfirm] = useState<ConfirmationState>({
    isOpen: false,
    title: '',
    message: '',
    confirmText: 'Confirmar',
    cancelText: 'Cancelar',
    isDanger: true,
    onConfirm: () => {},
  });

  const requestConfirmation = (params: {
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    isDanger?: boolean;
    onConfirm: () => void;
  }) => {
    setCustomConfirm({
      isOpen: true,
      title: params.title,
      message: params.message,
      confirmText: params.confirmText || 'Confirmar',
      cancelText: params.cancelText || 'Cancelar',
      isDanger: params.isDanger !== undefined ? params.isDanger : true,
      onConfirm: params.onConfirm,
    });
  };

  const closeCustomConfirm = () => {
    setCustomConfirm((prev) => ({ ...prev, isOpen: false }));
  };

  const handleLogout = () => {
    requestConfirmation({
      title: 'Cerrar Sesión',
      message: '¿Estás seguro de que deseas cerrar sesión en el sistema? Tendrás que ingresar tus credenciales nuevamente para acceder.',
      confirmText: 'Cerrar Sesión',
      cancelText: 'Cancelar',
      isDanger: true,
      onConfirm: async () => {
        try {
          await logout();
        } catch (error) {
          notify(error instanceof Error ? error.message : 'No se pudo cerrar la sesión.', 'error');
        }
      }
    });
  };

  const toggleMessageTimestamp = (idMensaje: string) => {
    setExpandedMessageTimestamps((prev) => ({
      ...prev,
      [idMensaje]: !prev[idMensaje]
    }));
  };

  const handleDeleteChatMessage = (idMensaje: string) => {
    requestConfirmation({
      title: 'Eliminar Mensaje',
      message: '¿Estás seguro de que deseas eliminar permanentemente este mensaje? Esta acción no se puede deshacer y se sincronizará con toda la flota.',
      confirmText: 'Eliminar Mensaje',
      cancelText: 'Cancelar',
      isDanger: true,
      onConfirm: async () => {
        try {
          await api.delete(`/chat/${idMensaje}`);
          setChatMessages((prev) => prev.filter((m) => m.idMensaje !== idMensaje));
        } catch (err) {
          console.warn('Error al eliminar mensaje de chat:', err);
        }
      }
    });
  };

  const handleClearChatChannel = () => {
    const channelId = getActiveChatChannelId();
    const chanName = chatMode === 'general' ? 'el Canal General de Operaciones' : `la conversación privada con ${selectedChatPilotName}`;
    requestConfirmation({
      title: 'Vaciar Conversación Completa',
      message: `¿Estás totalmente seguro de que deseas vaciar TODOS los mensajes de ${chanName}? Se eliminará el historial de forma permanente.`,
      confirmText: 'Vaciar Todo',
      cancelText: 'Cancelar',
      isDanger: true,
      onConfirm: async () => {
        try {
          await api.delete(`/chat/canal/${channelId}`);
          setChatMessages([]);
        } catch (err) {
          console.warn('Error al vaciar canal:', err);
        }
      }
    });
  };

  // Referencias para el control de scroll y posición de lectura del Chat
  const chatMessagesContainerRef = useRef<HTMLDivElement | null>(null);
  const channelScrollPositionsRef = useRef<Record<string, number>>({});
  const chatRequestIdRef = useRef(0);

  const scrollToChatBottom = (behavior: ScrollBehavior = 'auto') => {
    if (chatMessagesContainerRef.current) {
      chatMessagesContainerRef.current.scrollTo({
        top: chatMessagesContainerRef.current.scrollHeight,
        behavior
      });
    }
  };

  const handleChatScroll = () => {
    if (chatMessagesContainerRef.current) {
      const channelKey = chatMode === 'general' ? 'general' : `pilot_${selectedChatPilotId}`;
      channelScrollPositionsRef.current[channelKey] = chatMessagesContainerRef.current.scrollTop;
    }
  };

  // Estados para el Módulo de Actividad / Historial de Viajes (Estilo Uber)
  const [selectedTripDetail, setSelectedTripDetail] = useState<Viaje | null>(null);
  const [showTripDetailModal, setShowTripDetailModal] = useState<boolean>(false);
  const [activitySearchQuery, setActivitySearchQuery] = useState<string>('');
  const [activityFilterPilot, setActivityFilterPilot] = useState<string>('');
  const [activityFilterStatus, setActivityFilterStatus] = useState<string>('');
  const [activityFilterDate, setActivityFilterDate] = useState<string>('');
  const [activityTimeRange, setActivityTimeRange] = useState<'week' | 'all'>('week');
  const [publicTripLink, setPublicTripLink] = useState<string | null>(null);
  const [publicTripQr, setPublicTripQr] = useState<string | null>(null);
  const [creatingPublicLink, setCreatingPublicLink] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setPublicTripLink(null);
      setPublicTripQr(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [selectedTripDetail?.idViaje]);

  // Estados para CRUD de Usuarios
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const removedUserIdsRef = useRef(new Set<number>());
  const [loadingUsers, setLoadingUsers] = useState<boolean>(false);
  const [crudError, setCrudError] = useState<string | null>(null);
  
  // Estado para Formulario/Modal de Usuario
  const [showModal, setShowModal] = useState<boolean>(false);
  const [editingUserId, setEditingUserId] = useState<number | null>(null); // null = Crear, número = Editar
  const userEditingVersion = useRef<string | undefined>(undefined);
  const [formNombre, setFormNombre] = useState('');
  const [formLogin, setFormLogin] = useState('');
  const [formRol, setFormRol] = useState<'Piloto' | 'Administrador' | 'Supervisor' | 'SuperAdministrador'>('Piloto');
  const [formContrasena, setFormContrasena] = useState('');
  const [formEstado, setFormEstado] = useState<'Activo' | 'Inactivo'>('Activo');

  // Estados para CRUD de Autobuses
  const [buses, setBuses] = useState<Autobus[]>([]);
  const [loadingBuses, setLoadingBuses] = useState<boolean>(false);
  const [showBusModal, setShowBusModal] = useState<boolean>(false);
  const [editingBusId, setEditingBusId] = useState<number | null>(null);
  const [formPlaca, setFormPlaca] = useState('');
  const [formMarcaModelo, setFormMarcaModelo] = useState('');
  const [formEstadoBus, setFormEstadoBus] = useState<'Activo' | 'Inactivo' | 'En Taller'>('Activo');
  const [formPilotoAsignado, setFormPilotoAsignado] = useState<number>(0);
  const [formRutaAsignadaBus, setFormRutaAsignadaBus] = useState<number>(0);
  const [manageBusAssignment, setManageBusAssignment] = useState(false);
  const busEditingSnapshot = useRef<Autobus | null>(null);
  const [busSaving, setBusSaving] = useState(false);
  const busSaveInFlightRef = useRef(false);
  const dispatchOperation = useRef<{ signature: string; id: string } | null>(null);
  const dispatchBusy = useRef(false);

  // Catálogo de Rutas para Despacho
  const [routes, setRoutes] = useState<Ruta[]>([]);
  const [showRouteModal, setShowRouteModal] = useState(false);
  const [routeSaving, setRouteSaving] = useState(false);
  const [formRouteName, setFormRouteName] = useState('');
  const [formRouteOrigin, setFormRouteOrigin] = useState('');
  const [formRouteDestination, setFormRouteDestination] = useState('');
  const [routeTripContext, setRouteTripContext] = useState<{ idViaje: number; destinoLatitud: number; destinoLongitud: number } | null>(null);

  // Estados para CRUD de Viajes Diarios
  const [trips, setTrips] = useState<Viaje[]>([]);
  const [loadingTrips, setLoadingTrips] = useState<boolean>(false);
  const [showTripModal, setShowTripModal] = useState<boolean>(false);
  const [formTripPiloto, setFormTripPiloto] = useState<number>(0);
  const [formTripBus, setFormTripBus] = useState<number>(0);
  const [formTripRoute, setFormTripRoute] = useState<number>(0);

  const [activeTrip, setActiveTrip] = useState<Viaje | null>(null);
  const [loadingActiveTrip, setLoadingActiveTrip] = useState<boolean>(false);
  const [pilotNavigation, setPilotNavigation] = useState<PilotNavigationState | null>(null);
  const activeTripRef = useRef<Viaje | null>(null);
  const activeTripFetchFailedRef = useRef(false);

  const fetchActiveTripForPilot = useCallback(async () => {
    try {
      if (!activeTripRef.current) setLoadingActiveTrip(true);
      const response = await api.get<Viaje>('/viajes/activo-piloto', {
        params: { permitirVacio: true },
      });
      activeTripFetchFailedRef.current = false;
      if (response.status === 204 || !response.data) {
        activeTripRef.current = null;
        setActiveTrip(null);
        setPilotNavigation(null);
        return;
      }
      activeTripRef.current = response.data;
      setActiveTrip((current) => JSON.stringify(current) === JSON.stringify(response.data) ? current : response.data);
    } catch (error) {
      if (isAxiosError(error) && error.response?.status === 404) {
        activeTripRef.current = null;
        setActiveTrip(null);
        setPilotNavigation(null);
      } else if (navigator.onLine && !activeTripFetchFailedRef.current) {
        activeTripFetchFailedRef.current = true;
        notify('No se pudo verificar el despacho. Se conservará el rastreo actual y se reintentará.', 'warning');
      }
    } finally {
      setLoadingActiveTrip(false);
    }
  }, [notify]);

  const liveSocketRef = useRef<WebSocket | null>(null);
  const pilotTracking = usePilotTelemetry({
    enabled: user?.tipoRol === 'Piloto',
    userId: user?.idUsuario,
    activeTrip,
    activeTripLoading: loadingActiveTrip,
    navigation: pilotNavigation,
    onTripInvalidated: fetchActiveTripForPilot,
    onNotify: notify,
    onLiveTelemetry: payload => {
      const socket = liveSocketRef.current;
      if (!socket || socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 64_000) return false;
      try { socket.send(JSON.stringify({ tipo: 'telemetria', ...payload })); return true; }
      catch { return false; }
    },
  });

  // Estados para Alertas de Riesgo y WebSockets
  const [alerts, setAlerts] = useState<Alerta[]>([]);
  const [loadingAlerts, setLoadingAlerts] = useState<boolean>(false);
  const [wsConnected, setWsConnected] = useState<boolean>(false);

  // Estados para el Módulo de Historial y Reportes (Fase 5)
  const [historicalAlerts, setHistoricalAlerts] = useState<Alerta[]>([]);
  const [loadingHistorical, setLoadingHistorical] = useState<boolean>(false);
  const [loadingStats, setLoadingStats] = useState<boolean>(false);
  const [exportingReport, setExportingReport] = useState<'pdf' | 'excel' | null>(null);
  const [statTotalAlerts, setStatTotalAlerts] = useState<number>(0);
  const [statAlertsByTipo, setStatAlertsByTipo] = useState<Record<string, number>>({});
  const [statPilotosMasInfracciones, setStatPilotosMasInfracciones] = useState<{ nombrePiloto: string; cantidadAlertas: number }[]>([]);
  // Paginación para Historial de Alertas
  const [alertsPage, setAlertsPage] = useState<number>(1);
  const [alertsPageSize, setAlertsPageSize] = useState<number>(10);

  // Estados de Filtros
  const [filterFechaInicio, setFilterFechaInicio] = useState<string>('');
  const [filterFechaFin, setFilterFechaFin] = useState<string>('');
  const [filterPiloto, setFilterPiloto] = useState<string>('');
  const [filterTipoAlerta, setFilterTipoAlerta] = useState<string>('');

  const loadHistoricalAlerts = useCallback(async (params: Record<string, string | number>) => {
    const requestId = ++historicalRequestIdRef.current;
    try {
      setAlertsPage(1);
      setLoadingHistorical(true);
      const response = await api.get<Alerta[]>('/alertas/historico', { params });
      if (historicalRequestIdRef.current === requestId) {
        setHistoricalAlerts(response.data);
      }
      return true;
    } catch (error) {
      console.error('Error al cargar historial de alertas:', error);
      if (historicalRequestIdRef.current === requestId) {
        notify('No se pudo actualizar el historial de alertas.', 'error');
      }
      return false;
    } finally {
      if (historicalRequestIdRef.current === requestId) {
        setLoadingHistorical(false);
      }
    }
  }, [notify]);

  const fetchHistoricalAlerts = useCallback(async () => {
    const params: Record<string, string | number> = {};
    if (filterFechaInicio) params.fechaInicio = filterFechaInicio;
    if (filterFechaFin) params.fechaFin = filterFechaFin;
    if (filterPiloto) params.idUsuario = Number(filterPiloto);
    if (filterTipoAlerta) params.tipoAlerta = filterTipoAlerta;

    await loadHistoricalAlerts(params);
  }, [filterFechaInicio, filterFechaFin, filterPiloto, filterTipoAlerta, loadHistoricalAlerts]);

  const fetchUsers = useCallback(async () => {
    await Promise.resolve();
    try {
      setLoadingUsers(true);
      setCrudError(null);
      const response = await api.get<ManagedUser[]>('/usuarios');
      setUsers(response.data.filter((item) => !removedUserIdsRef.current.has(item.idUsuario)));
      if (activeTab === 'chat' && user?.tipoRol !== 'Piloto' && selectedChatPilotId === 0) {
        const firstPilot = response.data.find((candidate) => candidate.tipoRol === 'Piloto');
        if (firstPilot) {
          setSelectedChatPilotId(firstPilot.idUsuario);
          setSelectedChatPilotName(firstPilot.nombreCompleto);
        }
      }
    } catch (error) {
      console.error(error);
      setCrudError(getApiErrorMessage(error, 'No se pudieron cargar los usuarios. Verifica tus permisos.'));
    } finally {
      setLoadingUsers(false);
    }
  }, [activeTab, selectedChatPilotId, user?.tipoRol]);

  // Cargar datos al cambiar de pestaña
  useEffect(() => {
    if (activeTab === 'users' && canManageOperations) {
      queueMicrotask(() => void fetchUsers());
    } else if (activeTab === 'buses' && canMonitorOperations) {
      fetchBuses();
      queueMicrotask(() => void fetchUsers());
      fetchRoutes();
      fetchTrips();
    } else if ((activeTab === 'map' || activeTab === 'telemetry') && canMonitorOperations) {
      fetchTrips();
      fetchBuses();
      const controller = new AbortController();
      let requestInFlight = false;
      const syncActivas = async () => {
        if (document.hidden || requestInFlight) return;
        requestInFlight = true;
        const requestStartedAt = Date.now();
        try {
          const res = await api.get('/telemetria/activas', { signal: controller.signal });
          if (res?.data && Array.isArray(res.data)) {
            const updatedAt = Date.now();
            setLiveBuses((current) => mergeLiveSnapshot(current, res.data, requestStartedAt, updatedAt));
            setLastTelemetrySyncAt(updatedAt);
          }
        } catch (error) {
          if (!(isAxiosError(error) && error.code === 'ERR_CANCELED')) {
            console.warn('No se pudo sincronizar la telemetría activa:', error);
          }
        } finally {
          requestInFlight = false;
        }
      };
      const handleVisibilityChange = () => {
        if (!document.hidden) void syncActivas();
      };
      void syncActivas();
      const activasTimer = window.setInterval(() => void syncActivas(), 15000);
      document.addEventListener('visibilitychange', handleVisibilityChange);
      return () => {
        controller.abort();
        window.clearInterval(activasTimer);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    } else if ((activeTab === 'map' || activeTab === 'telemetry') && user?.tipoRol === 'Piloto') {
      // El piloto consulta solamente sus viajes. La flota completa y la telemetría
      // activa pertenecen al centro de control y requieren permisos de supervisión.
      fetchTrips();
    } else if (activeTab === 'routes' && canMonitorOperations) {
      fetchRoutes();
    } else if (activeTab === 'trips' && canMonitorOperations) {
      fetchTrips();
      queueMicrotask(() => void fetchUsers());
      fetchBuses();
      fetchRoutes();
    } else if (activeTab === 'alerts' && canMonitorOperations) {
      queueMicrotask(() => void fetchHistoricalAlerts());
      fetchAlertStats();
      queueMicrotask(() => void fetchUsers()); // Para el selector de pilotos
    } else if (activeTab === 'activity' && canMonitorOperations) {
      fetchTrips();
      queueMicrotask(() => void fetchUsers());
      fetchBuses();
      fetchRoutes();
      queueMicrotask(() => void fetchHistoricalAlerts());
    } else if (activeTab === 'activity' && user?.tipoRol === 'Piloto') {
      // El historial del piloto ya viene filtrado por el backend según el usuario
      // autenticado; no se solicitan catálogos ni alertas de otros operadores.
      fetchTrips();
    }
  }, [activeTab, canManageOperations, canMonitorOperations, fetchHistoricalAlerts, fetchUsers, user?.tipoRol]);

  // Cargar viaje activo para Pilotos
  useEffect(() => {
    if (user?.tipoRol !== 'Piloto') return;

    const syncActiveTrip = () => void fetchActiveTripForPilot();
    const handleVisibilityChange = () => {
      if (!document.hidden) syncActiveTrip();
    };
    syncActiveTrip();
    const timer = window.setInterval(syncActiveTrip, 30_000);
    window.addEventListener('online', syncActiveTrip);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', syncActiveTrip);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [fetchActiveTripForPilot, user?.tipoRol]);

  // Conectar WebSocket para todos los usuarios autenticados. Los permisos del backend
  // determinan qué eventos recibe cada rol.
  useEffect(() => {
    if (!user) return;
    const canMonitorOperations = user.tipoRol === 'Administrador' || user.tipoRol === 'SuperAdministrador' || user.tipoRol === 'Supervisor';

    if (canMonitorOperations) fetchAlerts();

    let ws: WebSocket | null = null;
    let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
    let heartbeatInterval: number | null = null;
    let shouldReconnect = true;
    let reconnectAttempt = 0;
    let lastSocketMessageAt = Date.now();

    const scheduleReconnect = () => {
      if (!shouldReconnect || reconnectTimeout) return;
      const baseDelay = Math.min(30000, 1500 * (2 ** reconnectAttempt));
      const delay = baseDelay + Math.round(Math.random() * 500);
      reconnectAttempt = Math.min(reconnectAttempt + 1, 5);
      reconnectTimeout = setTimeout(() => {
        reconnectTimeout = null;
        connectWebSocket();
      }, delay);
    };

    const connectWebSocket = () => {
      if (!shouldReconnect || ws?.readyState === WebSocket.OPEN || ws?.readyState === WebSocket.CONNECTING) return;
      const apiBase = api.defaults.baseURL || (import.meta.env.PROD ? '/api' : 'http://localhost:5059/api');
      const wsUrl = buildWebSocketUrl(apiBase);

      try {
        const socket = new WebSocket(wsUrl);
        ws = socket;
        liveSocketRef.current = socket;

        socket.onopen = () => {
          lastSocketMessageAt = Date.now();
          reconnectAttempt = 0;
          setWsConnected(true);
          // Consultar inmediatamente telemetría activa almacenada en memoria en el backend
          if (canMonitorOperations) {
            // Recover deletions missed while this browser was disconnected.
            api.get<ManagedUser[]>('/usuarios').then((res) => {
              if (shouldReconnect && ws === socket) {
                setUsers(res.data.filter((item) => !removedUserIdsRef.current.has(item.idUsuario)));
              }
            }).catch(() => {});
            const requestStartedAt = Date.now();
            api.get('/telemetria/activas').then((res) => {
              if (shouldReconnect && res?.data && Array.isArray(res.data)) {
                const updatedAt = Date.now();
                setLiveBuses((current) => mergeLiveSnapshot(current, res.data, requestStartedAt, updatedAt));
                setLastTelemetrySyncAt(updatedAt);
              }
            }).catch(() => {});
          }
        };

        socket.onmessage = (event) => {
          lastSocketMessageAt = Date.now();
          try {
            const parsed = JSON.parse(event.data);
            if (parsed.tipoMensaje === 'usuario_eliminado') {
              const removedId = parsed.data?.idUsuario;
              if (Number.isSafeInteger(removedId) && removedId > 0) {
                removedUserIdsRef.current.add(removedId);
                setUsers((current) => current.filter((item) => item.idUsuario !== removedId));
              }
            } else if (parsed.tipoMensaje === 'telemetria' || parsed.tipo === 'telemetria') {
              const liveData = (parsed.data || parsed) as LiveTelemetryData;
              if (liveData && liveData.placaAutobus) {
                if (
                  liveData.placaAutobus.toUpperCase() === 'PRUEBA' ||
                  liveData.nombrePiloto?.toLowerCase().includes('administrador')
                ) {
                  return;
                }
                const receivedAt = Date.now();
                setLastTelemetrySyncAt(receivedAt);
                if (liveData.isOffline) {
                  setLiveBuses((prev) => {
                    const next = { ...prev };
                    delete next[liveData.placaAutobus];
                    return next;
                  });
                } else {
                  setLiveBuses((prev) => {
                    const next = { ...prev };
                    next[liveData.placaAutobus] = normalizeLiveTelemetry(liveData, receivedAt);
                    return next;
                  });
                }
              }
            } else if (parsed.tipoMensaje === 'piloto_offline' || parsed.tipo === 'piloto_offline' || parsed.tipo === 'logout') {
              const offData = parsed.data || parsed;
              const placa = offData?.placaAutobus;
              const pilotoNombre = offData?.nombrePiloto;
              const idUser = offData?.idUsuario;

              setLiveBuses((prev) => {
                const next = { ...prev };
                Object.keys(next).forEach((k) => {
                  const b = next[k];
                  const matchesOfflineUnit = placa
                    ? k.toLowerCase() === placa.toLowerCase()
                    : idUser
                      ? b?.idUsuario === idUser
                      : Boolean(pilotoNombre && b?.nombrePiloto?.toLowerCase() === pilotoNombre.toLowerCase());
                  if (matchesOfflineUnit) {
                    delete next[k];
                  }
                });
                return next;
              });
              setLastTelemetrySyncAt(Date.now());
            } else if (parsed.tipoMensaje === 'alerta' || parsed.tipo === 'alerta' || parsed.tipoAlerta || parsed.idAlerta) {
              const newAlert = (parsed.data || parsed) as Alerta;
              setAlerts((prev) => prev.some((alert) => alert.idAlerta === newAlert.idAlerta)
                ? prev
                : [newAlert, ...prev].slice(0, 200));
              playBeepAlert();
            } else if (parsed.tipoMensaje === 'chat' || parsed.tipo === 'chat') {
              const newMsg = parsed.data || parsed;
              const targetChannel = chatModeRef.current === 'general' ? 0 : (user?.tipoRol === 'Piloto' ? user.idUsuario : selectedChatPilotIdRef.current);
              if (newMsg && newMsg.idPilotoCanal === targetChannel) {
                setChatMessages((prev) => {
                  if (prev.some((m) => m.idMensaje === newMsg.idMensaje)) return prev;
                  return [...prev, newMsg];
                });
                setTimeout(() => {
                  if (chatMessagesContainerRef.current) {
                    const { scrollTop, scrollHeight, clientHeight } = chatMessagesContainerRef.current;
                    const isNearBottom = scrollHeight - scrollTop - clientHeight < 250;
                    if (isNearBottom) {
                      scrollToChatBottom('smooth');
                    }
                  }
                }, 60);
              }
            } else if (parsed.tipoMensaje === 'chat_delete' || parsed.tipo === 'chat_delete') {
              const deletedId = parsed.idMensaje || parsed.data?.idMensaje;
              if (deletedId) {
                setChatMessages((prev) => prev.filter((m) => m.idMensaje !== deletedId));
              }
            } else if (parsed.tipoMensaje === 'chat_clear' || parsed.tipo === 'chat_clear') {
              const clearedChan = parsed.idPilotoCanal !== undefined ? parsed.idPilotoCanal : parsed.data?.idPilotoCanal;
              const targetChannel = chatModeRef.current === 'general' ? 0 : (user?.tipoRol === 'Piloto' ? user.idUsuario : selectedChatPilotIdRef.current);
              if (clearedChan === -1 || clearedChan === targetChannel) {
                setChatMessages([]);
              }
            }
          } catch (e) {
            console.error("Error al recibir datos del WebSocket", e);
          }
        };

        socket.onerror = () => {
          socket.close();
        };

        socket.onclose = () => {
          if (liveSocketRef.current === socket) liveSocketRef.current = null;
          if (ws !== socket) return;
          ws = null;
          setWsConnected(false);
          scheduleReconnect();
        };
      } catch (err) {
        console.warn("Fallo al inicializar WebSocket:", err);
        scheduleReconnect();
      }
    };

    const handleOnline = () => {
      reconnectAttempt = 0;
      if (reconnectTimeout) {
        clearTimeout(reconnectTimeout);
        reconnectTimeout = null;
      }
      connectWebSocket();
    };

    connectWebSocket();
    heartbeatInterval = window.setInterval(() => {
      if (ws?.readyState === WebSocket.OPEN) {
        if (Date.now() - lastSocketMessageAt > 60_000) { ws.close(); return; }
        try { ws.send(JSON.stringify({ tipo: 'ping' })); } catch { ws.close(); }
      }
    }, 20_000);
    window.addEventListener('online', handleOnline);

    return () => {
      shouldReconnect = false;
      liveSocketRef.current = null;
      if (reconnectTimeout) clearTimeout(reconnectTimeout);
      if (heartbeatInterval) clearInterval(heartbeatInterval);
      if (ws) ws.close();
      window.removeEventListener('online', handleOnline);
    };
  }, [user]);

  // Obtener ID del canal activo
  const getActiveChatChannelId = useCallback((): number => {
    if (chatMode === 'general') return 0;
    return user?.tipoRol === 'Piloto' ? user.idUsuario : selectedChatPilotId;
  }, [chatMode, selectedChatPilotId, user?.idUsuario, user?.tipoRol]);

  // Cargar historial de chat según modo
  const fetchChatMessages = useCallback(async (explicitChannelId?: number, silent = false) => {
    const requestId = ++chatRequestIdRef.current;
    const isPilot = user?.tipoRol === 'Piloto';
    const channelId = explicitChannelId !== undefined ? explicitChannelId : getActiveChatChannelId();

    // Si es modo privado y es Admin pero aún no hay piloto seleccionado, limpiar mensajes
    if (chatMode === 'private' && !isPilot && channelId === 0) {
      setChatMessages([]);
      setChatLoading(false);
      return;
    }

    try {
      if (!silent) setChatLoading(true);
      const url = (chatMode === 'general' || channelId === 0) ? '/chat/general' : `/chat/canal/${channelId}`;
      const res = await api.get(url);
      if (chatRequestIdRef.current === requestId && Array.isArray(res.data)) {
        setChatMessages(res.data);
      }
    } catch (e) {
      console.warn('Error cargando historial de chat:', e);
      if (!silent && chatRequestIdRef.current === requestId) {
        notify('No se pudo cargar la conversación seleccionada.', 'error');
      }
    } finally {
      if (!silent && chatRequestIdRef.current === requestId) {
        setChatLoading(false);
      }
    }
  }, [chatMode, getActiveChatChannelId, notify, user?.tipoRol]);

  // Cargar usuarios al entrar a chat
  useEffect(() => {
    if (activeTab === 'chat' && user?.tipoRol !== 'Piloto') {
      queueMicrotask(() => void fetchUsers());
    }
  }, [activeTab, user, fetchUsers]);

  useEffect(() => {
    if (activeTab !== 'chat') return;

    const sync = () => void fetchChatMessages(undefined, true);
    const handleVisibility = () => {
      if (!document.hidden) sync();
    };
    queueMicrotask(() => void fetchChatMessages());
    const timer = window.setInterval(sync, 10_000);
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', sync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [activeTab, fetchChatMessages]);

  // Auto-scroll al fondo al cargar mensajes o cambiar de canal / pestaña
  useEffect(() => {
    if (activeTab === 'chat' && chatMessages.length > 0) {
      const channelKey = chatMode === 'general' ? 'general' : `pilot_${selectedChatPilotId}`;
      const savedScroll = channelScrollPositionsRef.current[channelKey];

      const timer = setTimeout(() => {
        if (chatMessagesContainerRef.current) {
          if (typeof savedScroll === 'number' && savedScroll > 0) {
            chatMessagesContainerRef.current.scrollTop = savedScroll;
          } else {
            chatMessagesContainerRef.current.scrollTop = chatMessagesContainerRef.current.scrollHeight;
          }
        }
      }, 50);

      return () => clearTimeout(timer);
    }
  }, [chatMessages, chatMode, selectedChatPilotId, activeTab]);

  const handleSendChatMessage = async (textToSend?: string, tipo: string = 'texto') => {
    if (user?.tipoRol === 'Supervisor') {
      notify('El perfil Supervisor puede auditar el chat, pero no enviar mensajes.', 'warning');
      return;
    }
    const content = (textToSend || chatInput).trim();
    if (!content) return;

    const channelId = getActiveChatChannelId();
    const isPilot = user?.tipoRol === 'Piloto';

    if (chatMode === 'private' && !isPilot && channelId === 0) {
      notify('Selecciona un piloto para abrir su canal con despacho.', 'warning');
      return;
    }

    const targetName = channelId === 0
      ? 'Canal General de la Flota'
      : (isPilot ? user.nombreCompleto : selectedChatPilotName);

    try {
      setChatSending(true);
      const previousSend = chatSendIds.current.get(chatDraftKey);
      const idCliente = previousSend?.content === content ? previousSend.id : crypto.randomUUID();
      chatSendIds.current.set(chatDraftKey, { content, id: idCliente });
      const res = await api.post('/chat', {
        idCliente,
        idPilotoCanal: channelId,
        nombrePilotoCanal: targetName,
        contenido: content,
        tipoContenido: tipo
      });
      chatSendIds.current.delete(chatDraftKey);
      if (!textToSend) setChatDrafts(previous => ({ ...previous, [chatDraftKey]: previous[chatDraftKey]?.trim() === content ? '' : previous[chatDraftKey] }));
      const visibleChannel = chatModeRef.current === 'general' ? 0 : user?.tipoRol === 'Piloto' ? user.idUsuario : selectedChatPilotIdRef.current;
      if (res.data && visibleChannel === channelId) {
        setChatMessages((prev) => {
          if (prev.some((m) => m.idMensaje === res.data.idMensaje)) return prev;
          return [...prev, res.data];
        });
        setTimeout(() => scrollToChatBottom('smooth'), 50);
      }
    } catch (e) {
      const detail = isAxiosError<{ mensaje?: string }>(e) ? e.response?.data?.mensaje : undefined;
      notify(detail || 'No se confirmó el envío. El borrador se conserva para reintentar.', 'error');
    } finally {
      setChatSending(false);
    }
  };

  // Pitido acústico nativo (Web Audio API)
  function playBeepAlert() {
    try {
      const AudioContextConstructor = window.AudioContext ??
        (window as Window & typeof globalThis & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextConstructor) return;
      const audioCtx = new AudioContextConstructor();
      const emitTone = (timeOffset: number, frequency: number, duration: number) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = frequency;
        gain.gain.setValueAtTime(0.35, audioCtx.currentTime + timeOffset);
        gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + timeOffset + duration);
        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + timeOffset);
        osc.stop(audioCtx.currentTime + timeOffset + duration);
      };
      emitTone(0, 880, 0.15);
      emitTone(0.2, 880, 0.15);
    } catch (e) {
      console.warn("No se pudo reproducir audio de alerta.", e);
    }
  }



  // Consultar Autobuses (GET)
  async function fetchBuses() {
    try {
      setLoadingBuses(true);
      setCrudError(null);
      const response = await api.get<Autobus[]>('/autobuses');
      setBuses(response.data);
    } catch (error) {
      console.error(error);
      setCrudError(getApiErrorMessage(error, 'No se pudieron cargar los autobuses.'));
    } finally {
      setLoadingBuses(false);
    }
  }

  // Abrir modal de creación de Autobús
  const openCreateBusModal = () => {
    setManageBusAssignment(true);
    busEditingSnapshot.current = null;
    void Promise.all([fetchUsers(), fetchTrips()]);
    setEditingBusId(null);
    setFormPlaca('');
    setFormMarcaModelo('');
    setFormEstadoBus('Activo');
    setFormPilotoAsignado(0);
    setFormRutaAsignadaBus(0);
    setCrudError(null);
    setShowBusModal(true);
  };

  // Abrir modal de edición de Autobús
  const openEditBusModal = async (bus: Autobus) => {
    setManageBusAssignment(false);
    let freshBus: Autobus;
    try {
      const [response] = await Promise.all([api.get<Autobus>(`/autobuses/${bus.idAutobus}`), fetchUsers(), fetchTrips()]);
      freshBus = response.data;
    } catch {
      setCrudError('No se pudo verificar la unidad. Vuelve a abrirla cuando recuperes conexión.');
      return;
    }
    busEditingSnapshot.current = freshBus;
    bus = freshBus;
    setEditingBusId(bus.idAutobus);
    setFormPlaca(bus.placa);
    setFormMarcaModelo(bus.marcaModelo || '');
    setFormEstadoBus(bus.estado);
    setFormPilotoAsignado(bus.idPilotoAsignado ?? 0);
    setFormRutaAsignadaBus(bus.idRutaAsignada ?? 0);
    setCrudError(null);
    setShowBusModal(true);
  };

  // Guardar Autobús (Crear/Editar) y Asignar Piloto
  const handleSaveBus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busSaveInFlightRef.current) return;
    if (!formPlaca || !formEstadoBus) {
      setCrudError('La placa y el estado son requeridos.');
      return;
    }

    if (formPilotoAsignado > 0 && formEstadoBus !== 'Activo') {
      setCrudError('Solo puedes asignar un piloto a un autobús activo.');
      return;
    }

    busSaveInFlightRef.current = true;
    if (editingBusId != null && manageBusAssignment && busEditingSnapshot.current?.idViajeActivo
      && busEditingSnapshot.current.idPilotoAsignado !== (formPilotoAsignado || null)
      && !window.confirm('Cambiar o retirar al conductor finalizará el viaje actual y cerrará su chat público. ¿Continuar con el relevo?')) {
      busSaveInFlightRef.current = false;
      return;
    }
    setBusSaving(true);
    try {
      setCrudError(null);

      // La disponibilidad puede cambiar mientras el modal permanece abierto. Se valida
      // contra el servidor justo antes de guardar para no depender de datos obsoletos.
      if (formPilotoAsignado > 0) {
        const [usersResponse, tripsResponse] = await Promise.all([
          api.get<ManagedUser[]>('/usuarios'),
          api.get<Viaje[]>('/viajes')
        ]);
        setUsers(usersResponse.data.filter((item) => !removedUserIdsRef.current.has(item.idUsuario)));
        setTrips(tripsResponse.data);

        const selectedPilot = usersResponse.data.find(
          candidate => candidate.idUsuario === formPilotoAsignado
        );
        if (!selectedPilot) {
          setCrudError('El piloto seleccionado ya no existe o no está disponible.');
          return;
        }
        if (selectedPilot.estado !== 'Activo') {
          setCrudError('El piloto seleccionado está inactivo. Actívalo antes de asignarle una unidad.');
          return;
        }

        const pilotActiveTrip = tripsResponse.data.find(
          trip => trip.idUsuario === formPilotoAsignado && trip.estadoViaje === 'En Curso'
        );
        if (pilotActiveTrip && pilotActiveTrip.idAutobus !== editingBusId) {
          setCrudError(`El piloto ya está asignado a la unidad ${pilotActiveTrip.placaAutobus}. Finaliza ese viaje antes de reasignarlo.`);
          return;
        }
      }

      const assignmentPayload = {
        idPilotoAsignado: formPilotoAsignado > 0 ? formPilotoAsignado : null,
        idRutaAsignada: formPilotoAsignado > 0 && formRutaAsignadaBus > 0 ? formRutaAsignadaBus : null
      };

      if (editingBusId === null) {
        await api.post('/autobuses', {
          placa: formPlaca,
          marcaModelo: formMarcaModelo || null,
          estado: formEstadoBus,
          ...assignmentPayload
        });
      } else {
        await api.put(`/autobuses/${editingBusId}`, {
          placa: formPlaca,
          marcaModelo: formMarcaModelo || null,
          estado: formEstadoBus,
          gestionarAsignacion: manageBusAssignment,
          version: busEditingSnapshot.current?.version,
          idViajeEsperado: busEditingSnapshot.current?.idViajeActivo ?? null,
          ...assignmentPayload
        });
      }

      setShowBusModal(false);
      await Promise.all([fetchBuses(), fetchTrips()]);
    } catch (error) {
      const saveError = getApiErrorMessage(error, 'Error al guardar el autobús.');
      await Promise.allSettled([fetchBuses(), fetchTrips(), fetchUsers()]);
      setCrudError(saveError);
    } finally {
      busSaveInFlightRef.current = false;
      setBusSaving(false);
    }
  };

  // Eliminar Autobús (DELETE)
  const handleDeleteBus = (id: number) => {
    requestConfirmation({
      title: 'Eliminar Autobús',
      message: '¿Estás seguro de que deseas eliminar permanentemente este autobús de la flota? Se borrarán sus datos asociados.',
      confirmText: 'Eliminar Autobús',
      cancelText: 'Cancelar',
      isDanger: true,
      onConfirm: async () => {
        try {
          setCrudError(null);
          await api.delete(`/autobuses/${id}`);
          fetchBuses();
        } catch (error) {
          setCrudError(getApiErrorMessage(error, 'Error al eliminar el autobús.'));
        }
      }
    });
  };

  // Consultar Rutas para Despacho (GET)
  async function fetchRoutes() {
    try {
      const response = await api.get<Ruta[]>('/rutas');
      setRoutes(response.data);
    } catch (error) {
      console.warn('No se pudieron cargar las rutas para despacho:', error);
    }
  }

  const openCreateRouteModal = () => {
    setCrudError(null);
    setRouteTripContext(null);
    setFormRouteName('');
    setFormRouteOrigin('');
    setFormRouteDestination('');
    setShowRouteModal(true);
  };

  const openSaveTripAsRouteModal = (trip: Viaje) => {
    if (trip.destinoLatitud == null || trip.destinoLongitud == null) {
      notify('Este viaje todavía no tiene un destino GPS que se pueda guardar.', 'warning');
      return;
    }
    const destination = trip.destinoRuta || trip.destinoNombre || 'Destino del viaje';
    setCrudError(null);
    setRouteTripContext({
      idViaje: trip.idViaje,
      destinoLatitud: trip.destinoLatitud,
      destinoLongitud: trip.destinoLongitud,
    });
    setFormRouteName(`Ruta a ${destination}`.slice(0, 100));
    setFormRouteOrigin(trip.origenRuta || 'Punto de salida');
    setFormRouteDestination(destination.slice(0, 100));
    setShowTripDetailModal(false);
    setShowRouteModal(true);
  };

  const handleSaveAdminRoute = async (event: React.FormEvent) => {
    event.preventDefault();
    if (routeSaving) return;
    try {
      setRouteSaving(true);
      setCrudError(null);
      const routePayload = {
        nombreRuta: formRouteName.trim(),
        origen: formRouteOrigin.trim(),
        destino: formRouteDestination.trim(),
      };
      if (routeTripContext) {
        const response = await api.post<Viaje>(`/viajes/${routeTripContext.idViaje}/guardar-ruta`, {
          ...routePayload,
          destinoLatitud: routeTripContext.destinoLatitud,
          destinoLongitud: routeTripContext.destinoLongitud,
        });
        setTrips((current) => current.map((trip) => trip.idViaje === response.data.idViaje ? response.data : trip));
        setSelectedTripDetail(response.data);
      } else {
        await api.post('/rutas', routePayload);
      }
      await Promise.all([fetchRoutes(), fetchTrips()]);
      setShowRouteModal(false);
      setRouteTripContext(null);
      notify(`Ruta "${formRouteName.trim()}" guardada y disponible para despachos.`, 'success');
    } catch (error) {
      const message = getApiErrorMessage(error, 'No se pudo guardar la ruta.');
      setCrudError(message);
      notify(message, 'error');
    } finally {
      setRouteSaving(false);
    }
  };

  const handleSavePilotRoute = useCallback(async (route: {
    nombreRuta: string;
    origen: string;
    destino: string;
    origenLatitud?: number;
    origenLongitud?: number;
    destinoLatitud: number;
    destinoLongitud: number;
  }) => {
    const currentTrip = activeTripRef.current;
    if (!currentTrip) {
      const message = 'Necesitas un viaje activo para guardar y asociar esta ruta.';
      notify(message, 'warning');
      throw new Error(message);
    }

    try {
      const response = await api.post<Viaje>(`/viajes/${currentTrip.idViaje}/guardar-ruta`, route);
      activeTripRef.current = response.data;
      setActiveTrip(response.data);
      setTrips((current) => current.map((trip) => trip.idViaje === response.data.idViaje ? response.data : trip));
      notify(`Ruta "${response.data.nombreRuta || route.nombreRuta}" guardada en el viaje actual.`, 'success');
    } catch (error) {
      const message = getApiErrorMessage(error, 'No se pudo guardar la ruta del viaje.');
      notify(message, 'error');
      throw error;
    }
  }, [notify]);

  // Consultar Viajes (GET)
  async function fetchTrips() {
    try {
      setLoadingTrips(true);
      setCrudError(null);
      const response = await api.get<Viaje[]>('/viajes');
      setTrips(response.data);
    } catch (error) {
      console.error(error);
      setCrudError(getApiErrorMessage(error, 'No se pudieron cargar los viajes.'));
    } finally {
      setLoadingTrips(false);
    }
  }

  // Abrir Modal de Despacho de Viajes
  const openCreateTripModal = async () => {
    setCrudError(null);
    setFormTripPiloto(0);
    setFormTripBus(0);
    setFormTripRoute(0);
    try {
      setLoadingTrips(true);
      await Promise.all([fetchUsers(), fetchBuses(), fetchRoutes()]);
      setShowTripModal(true);
    } catch {
      setCrudError('Error al cargar datos maestros para el despacho.');
    } finally {
      setLoadingTrips(false);
    }
  };

  // Guardar/Registrar Despacho de Viaje (POST)
  const handleSaveTrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (dispatchBusy.current) return;
    if (!formTripPiloto || !formTripBus) {
      setCrudError('El Piloto y el Autobús son obligatorios para el despacho.');
      return;
    }
    const signature = `${formTripPiloto}:${formTripBus}:${formTripRoute}`;
    if (dispatchOperation.current?.signature !== signature) dispatchOperation.current = { signature, id: crypto.randomUUID() };
    dispatchBusy.current = true;
    try {
      setCrudError(null);
      await api.post('/viajes', {
        idOperacion: dispatchOperation.current.id,
        idUsuario: Number(formTripPiloto),
        idAutobus: Number(formTripBus),
        idRuta: formTripRoute && Number(formTripRoute) > 0 ? Number(formTripRoute) : null
      });
      dispatchOperation.current = null;
      setShowTripModal(false);
      fetchTrips();
    } catch (error) {
      setCrudError(getApiErrorMessage(error, 'Error al despachar el viaje.'));
    } finally {
      dispatchBusy.current = false;
    }
  };

  // Finalizar Viaje (POST)
  const handleFinalizeTrip = async (id: number) => {
    requestConfirmation({
      title: 'Finalizar viaje',
      message: 'Se cerrará el recorrido activo y quedará registrado en el historial. ¿Deseas continuar?',
      confirmText: 'Finalizar viaje',
      cancelText: 'Mantener activo',
      isDanger: false,
      onConfirm: async () => {
        try {
          setCrudError(null);
          await api.post(`/viajes/${id}/finalizar`);
          notify('El viaje se finalizó correctamente.', 'success');
          if (user?.tipoRol === 'Piloto') {
            activeTripRef.current = null;
            setActiveTrip(null);
            setPilotNavigation(null);
            await fetchActiveTripForPilot();
          }
          await fetchTrips();
        } catch (error) {
          const message = getApiErrorMessage(error, 'Error al finalizar el viaje.');
          setCrudError(message);
          notify(message, 'error');
        }
      },
    });
  };

  const createPublicTripLink = async (trip: Viaje, rotate = false) => {
    if (creatingPublicLink) return;
    if (rotate && !window.confirm('El enlace anterior dejará de funcionar. Su historial interno se conserva. ¿Rotar enlace?')) return;
    try {
      setCreatingPublicLink(true);
      const response = await api.post<PublicTripAccess>(`/viajes/${trip.idViaje}/acceso-publico`, { chatHabilitado: true, rotar: rotate });
      if (!response.data.token) throw new Error('El servidor no devolvió el código público.');
      const link = `${window.location.origin}/viaje/${response.data.token}`;
      const qr = await QRCode.toDataURL(link, {
        width: 260,
        margin: 2,
        color: { dark: '#0d2026', light: '#ffffff' },
        errorCorrectionLevel: 'M',
      });
      setPublicTripLink(link);
      setPublicTripQr(qr);
      notify(rotate ? 'Enlace rotado. El anterior quedó revocado.' : 'Enlace preparado sin interrumpir los accesos existentes.', 'success');
    } catch (error) {
      notify(getApiErrorMessage(error, 'No se pudo generar el enlace del viaje.'), 'error');
    } finally {
      setCreatingPublicLink(false);
    }
  };

  const copyPublicTripLink = async () => {
    if (!publicTripLink) return;
    try {
      await navigator.clipboard.writeText(publicTripLink);
      notify('Enlace copiado al portapapeles.', 'success');
    } catch {
      notify('No fue posible copiar automáticamente. Selecciona el enlace manualmente.', 'warning');
    }
  };

  // Consultar Alertas de Riesgo Recientes (GET)
  async function fetchAlerts() {
    try {
      setLoadingAlerts(true);
      const response = await api.get<Alerta[]>('/alertas');
      setAlerts(response.data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoadingAlerts(false);
    }
  }


  // Cargar estadísticas agregadas (Fase 5)
  async function fetchAlertStats() {
    try {
      setLoadingStats(true);
      const response = await api.get('/alertas/estadisticas');
      const data = response.data;
      setStatTotalAlerts(data.totalAlertas);
      setStatAlertsByTipo(data.alertasPorTipo);
      setStatPilotosMasInfracciones(data.pilotosMasInfracciones);
    } catch (error) {
      console.error('Error al cargar estadísticas:', error);
    } finally {
      setLoadingStats(false);
    }
  }

  // Limpiar filtros del historial
  const handleClearFilters = async () => {
    setFilterFechaInicio('');
    setFilterFechaFin('');
    setFilterPiloto('');
    setFilterTipoAlerta('');
    setAlertsPage(1);
    const refreshed = await loadHistoricalAlerts({});
    if (refreshed) {
      notify('Filtros eliminados. Se muestra todo el historial.', 'success');
    }
  };

  const downloadAlertReport = async (format: 'pdf' | 'excel') => {
    const params: Record<string, string | number> = {};
    if (filterFechaInicio) params.fechaInicio = filterFechaInicio;
    if (filterFechaFin) params.fechaFin = filterFechaFin;
    if (filterPiloto) params.idUsuario = Number(filterPiloto);
    if (filterTipoAlerta) params.tipoAlerta = filterTipoAlerta;

    try {
      setExportingReport(format);
      const response = await api.get<Blob>(`/alertas/exportar/${format}`, {
        params,
        responseType: 'blob',
      });
      const fallbackName = `alertas-${new Date().toISOString().slice(0, 10)}.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
      const disposition = String(response.headers['content-disposition'] || '');
      const serverName = disposition.match(/filename\*?=(?:UTF-8''|")?([^";]+)/i)?.[1];
      const fileName = decodeURIComponent(serverName || fallbackName).replace(/[\\/:*?"<>|]/g, '-');
      const objectUrl = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
      notify(`Reporte ${format.toUpperCase()} generado correctamente.`, 'success');
    } catch (error) {
      console.error(`Error al exportar ${format}:`, error);
      notify(`No se pudo generar el reporte ${format.toUpperCase()}.`, 'error');
    } finally {
      setExportingReport(null);
    }
  };

  const handleExportPdf = () => downloadAlertReport('pdf');
  const handleExportExcel = () => downloadAlertReport('excel');


  // Activar/Desactivar Usuario (PATCH)
  const handleToggleEstado = async (targetUser: ManagedUser) => {
    const nuevoEstado = targetUser.estado === 'Activo' ? 'Inactivo' : 'Activo';
    try {
      setCrudError(null);
      await api.patch(`/usuarios/${targetUser.idUsuario}/estado`, { estado: nuevoEstado });
      setUsers((prev) =>
        prev.map((u) => (u.idUsuario === targetUser.idUsuario ? { ...u, estado: nuevoEstado } : u))
      );
    } catch (error) {
      setCrudError(getApiErrorMessage(error, 'Error al cambiar el estado del usuario.'));
    }
  };

  // Eliminar Usuario (DELETE)
  const handleDeleteUser = (targetUser: ManagedUser) => {
    if (targetUser.usuarioLogin === 'superadmin' || targetUser.usuarioLogin === 'admin') {
      requestConfirmation({
        title: 'Acción No Permitida',
        message: 'No es posible eliminar las cuentas maestras de Administración del sistema.',
        confirmText: 'Entendido',
        cancelText: 'Cerrar',
        isDanger: false,
        onConfirm: () => {}
      });
      return;
    }
    requestConfirmation({
      title: 'Eliminar Usuario',
      message: `¿Estás seguro de que deseas eliminar permanentemente al usuario "${targetUser.nombreCompleto}" (${targetUser.usuarioLogin})? Se borrarán sus accesos y datos vinculados.`,
      confirmText: 'Eliminar Usuario',
      cancelText: 'Cancelar',
      isDanger: true,
      onConfirm: async () => {
        try {
          setCrudError(null);
          await api.delete(`/usuarios/${targetUser.idUsuario}`);
          fetchUsers();
        } catch (error) {
          setCrudError(getApiErrorMessage(error, 'Error al eliminar el usuario.'));
        }
      }
    });
  };

  // Abrir Modal para Crear
  const openCreateModal = () => {
    setEditingUserId(null);
    setFormNombre('');
    setFormLogin('');
    setFormRol('Piloto');
    setFormContrasena('');
    setFormEstado('Activo');
    setCrudError(null);
    setShowModal(true);
  };

  // Abrir Modal para Editar
  const openEditModal = (targetUser: ManagedUser) => {
    setEditingUserId(targetUser.idUsuario);
    userEditingVersion.current = targetUser.version;
    setFormNombre(targetUser.nombreCompleto);
    setFormLogin(targetUser.usuarioLogin);
    setFormRol(targetUser.tipoRol);
    setFormContrasena(''); // Se deja vacío para que solo se cambie si escriben
    setFormEstado(targetUser.estado);
    setCrudError(null);
    setShowModal(true);
  };

  // Procesar Guardado (Crear/Editar)
  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNombre || !formLogin || !formRol) {
      setCrudError('Nombre, Usuario y Rol son requeridos.');
      return;
    }

    try {
      setCrudError(null);
      if (editingUserId === null) {
        // Crear Usuario
        if (!formContrasena) {
          setCrudError('La contraseña es obligatoria para nuevos usuarios.');
          return;
        }
        await api.post('/usuarios', {
          nombreCompleto: formNombre,
          usuarioLogin: formLogin,
          tipoRol: formRol,
          contrasena: formContrasena,
          estado: formEstado,
        });
      } else {
        // Editar Usuario
        await api.put(`/usuarios/${editingUserId}`, {
          version: userEditingVersion.current,
          nombreCompleto: formNombre,
          usuarioLogin: formLogin,
          tipoRol: formRol,
          contrasena: formContrasena || null, // Opcional
          estado: formEstado,
        });
      }
      setShowModal(false);
      fetchUsers(); // Recargar lista
    } catch (error) {
      setCrudError(getApiErrorMessage(error, 'Error al guardar el usuario.'));
    }
  };

  return (
    <div className={`app-shell mp-shell${activeTab === 'map' || activeTab === 'telemetry' ? ' is-map' : ''}`} style={containerStyle}>
      <DashboardSidebar
        activeTab={activeTab}
        isDark={isDark}
        role={user?.tipoRol}
        userName={user?.nombreCompleto}
        onTabChange={setActiveTab}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
      />


      {/* ÁREA DE CONTENIDO PRINCIPAL */}
      <main className="main-content" style={mainContentWrapperStyle}>
        {!['map', 'telemetry', 'alerts', 'activity', 'users', 'routes', 'buses', 'chat'].includes(activeTab) && (
          <DashboardHeader activeTab={activeTab} isDark={isDark} />
        )}

        {user?.tipoRol === 'Piloto' && (
          <PilotTrackingBar
            activeTrip={activeTrip}
            loading={loadingActiveTrip}
            tracking={pilotTracking}
          />
        )}


        {/* VISTA DE TRACKING SPLIT-SCREEN (MAPA + LISTA DE UNIDADES SAAS) */}
        <FleetMapView
          activeLiveRoutePlaca={activeLiveRoutePlaca}
          activeTab={activeTab}
          activeTrip={activeTrip}
          activeTripRef={activeTripRef}
          canMonitorOperations={canMonitorOperations}
          focusedBusPlaca={focusedBusPlaca}
          freshnessTimestamp={freshnessTimestamp}
          getDeduplicatedLiveBuses={getDeduplicatedLiveBuses}
          getTrackingFleet={getTrackingFleet}
          handleSavePilotRoute={handleSavePilotRoute}
          handleToggleLiveRoute={handleToggleLiveRoute}
          lastTelemetrySyncAt={lastTelemetrySyncAt}
          liveBuses={liveBuses}
          notify={notify}
          pilotTracking={pilotTracking}
          setFocusedBusPlaca={setFocusedBusPlaca}
          setPilotNavigation={setPilotNavigation}
          setTrackingSearchQuery={setTrackingSearchQuery}
          setTrackingTabFilter={setTrackingTabFilter}
          theme={theme}
          trackingSearchQuery={trackingSearchQuery}
          trackingTabFilter={trackingTabFilter}
          trips={trips}
          user={user}
        />

      {/* VISTA DE GESTIÓN DE USUARIOS (Solo Administrador y SuperAdministrador) */}
      <UsersView
        activeTab={activeTab}
        crudError={crudError}
        directoryFilter={directoryFilter}
        directoryQuery={directoryQuery}
        handleDeleteUser={handleDeleteUser}
        handleToggleEstado={handleToggleEstado}
        loadingUsers={loadingUsers}
        openCreateModal={openCreateModal}
        openEditModal={openEditModal}
        setDirectoryFilter={setDirectoryFilter}
        setDirectoryQuery={setDirectoryQuery}
        user={user}
        users={users}
      />

      {/* MODAL / FORMULARIO FLOTANTE (GLASSMORPHISM) */}
      <EntityFormModal
        crudError={crudError}
        editingUserId={editingUserId}
        formContrasena={formContrasena}
        formEstado={formEstado}
        formLogin={formLogin}
        formNombre={formNombre}
        formRol={formRol}
        handleSaveUser={handleSaveUser}
        setFormContrasena={setFormContrasena}
        setFormEstado={setFormEstado}
        setFormLogin={setFormLogin}
        setFormNombre={setFormNombre}
        setFormRol={setFormRol}
        setShowModal={setShowModal}
        showModal={showModal}
      />

      <RoutesView
        activeTab={activeTab}
        canManageOperations={canManageOperations}
        canMonitorOperations={canMonitorOperations}
        crudError={crudError}
        directoryQuery={directoryQuery}
        openCreateRouteModal={openCreateRouteModal}
        routes={routes}
        setDirectoryQuery={setDirectoryQuery}
        setStopsRoute={setStopsRoute}
      />

      {showRouteModal && (
        <Dialog
          kicker="Rutas"
          icon={<MapPin size={20} />}
          title={routeTripContext ? 'Guardar ruta del viaje' : 'Nueva ruta'}
          description={routeTripContext
            ? 'Nombra este recorrido. Quedará asociado al viaje y disponible para futuros despachos.'
            : 'Define un trayecto frecuente. Después podrás marcar sus paradas en el mapa.'}
          busy={routeSaving}
          onClose={() => { setShowRouteModal(false); setRouteTripContext(null); }}
          footer={(
            <>
              <button type="button" className="pill-button is-ghost" onClick={() => { setShowRouteModal(false); setRouteTripContext(null); }} disabled={routeSaving}>Cancelar</button>
              <button type="submit" form="route-form" className="pill-button" disabled={routeSaving}><Save size={16} aria-hidden="true" /> {routeSaving ? 'Guardando…' : 'Guardar ruta'}</button>
            </>
          )}
        >
          {crudError && <div role="alert" className="auth-alert">{crudError}</div>}
          <form id="route-form" className="dlg-form" onSubmit={handleSaveAdminRoute}>
            <Field label="Nombre de la ruta" htmlFor="route-name" wide>
              <input id="route-name" className="dlg-input" value={formRouteName} onChange={(event) => setFormRouteName(event.target.value)} minLength={2} maxLength={100} required autoFocus placeholder="Ej. Melchor de Mencos - Flores" />
            </Field>
            <Field label="Origen" htmlFor="route-origin">
              <input id="route-origin" className="dlg-input" value={formRouteOrigin} onChange={(event) => setFormRouteOrigin(event.target.value)} minLength={2} maxLength={100} required placeholder="Ej. Barrio El Campito, Melchor de Mencos" />
            </Field>
            <Field label="Destino" htmlFor="route-destination">
              <input id="route-destination" className="dlg-input" value={formRouteDestination} onChange={(event) => setFormRouteDestination(event.target.value)} minLength={2} maxLength={100} required placeholder="Ej. Flores, Petén" />
            </Field>
          </form>
        </Dialog>
      )}

      {/* La supervisión puede consultar la flota; solo administración puede modificarla. */}
      <BusesView
        activeTab={activeTab}
        buses={buses}
        canManageOperations={canManageOperations}
        canMonitorOperations={canMonitorOperations}
        crudError={crudError}
        directoryFilter={directoryFilter}
        directoryQuery={directoryQuery}
        handleDeleteBus={handleDeleteBus}
        loadingBuses={loadingBuses}
        openCreateBusModal={openCreateBusModal}
        openEditBusModal={openEditBusModal}
        setActiveTab={setActiveTab}
        setDirectoryFilter={setDirectoryFilter}
        setDirectoryQuery={setDirectoryQuery}
        setFocusedBusPlaca={setFocusedBusPlaca}
        setQrBus={setQrBus}
        trips={trips}
      />


      {showBusModal && (
        <Dialog
          kicker="Flota"
          icon={<Bus size={20} />}
          title={editingBusId === null ? 'Agregar autobús' : 'Editar autobús'}
          description={editingBusId === null
            ? 'Registra la unidad. Si eliges piloto, el viaje empieza al guardar.'
            : 'Cambia los datos de la unidad o, si lo necesitas, su operación actual.'}
          busy={busSaving}
          onClose={() => setShowBusModal(false)}
          footer={(
            <>
              <button type="button" className="pill-button is-ghost" onClick={() => setShowBusModal(false)} disabled={busSaving}>Cancelar</button>
              <button type="submit" form="bus-form" className="pill-button" disabled={busSaving}><Save size={16} aria-hidden="true" /> {busSaving ? 'Guardando…' : 'Guardar'}</button>
            </>
          )}
        >
          {crudError && <div role="alert" className="auth-alert">{crudError}</div>}
          <form id="bus-form" className="dlg-form" onSubmit={handleSaveBus}>
            <Field label="Placa" htmlFor="bus-plate">
              <input id="bus-plate" className="dlg-input" type="text" value={formPlaca} onChange={(e) => setFormPlaca(e.target.value)} required autoFocus placeholder="Ej. P-123ABC" />
            </Field>
            <Field label="Marca y modelo" htmlFor="bus-model">
              <input id="bus-model" className="dlg-input" type="text" value={formMarcaModelo} onChange={(e) => setFormMarcaModelo(e.target.value)} placeholder="Ej. Mercedes-Benz 2024" />
            </Field>
            <Field label="Estado" wide>
              <div className="dlg-segment" role="radiogroup" aria-label="Estado del autobús">
                {(['Activo', 'En Taller', 'Inactivo'] as Autobus['estado'][]).map((estado) => (
                  <button
                    key={estado}
                    type="button"
                    role="radio"
                    aria-checked={formEstadoBus === estado}
                    className={formEstadoBus === estado ? 'is-active' : ''}
                    onClick={() => setFormEstadoBus(estado)}
                  >
                    {estado}
                  </button>
                ))}
              </div>
            </Field>

            <div className="dlg-section is-wide">
              <div className="dlg-section-head">
                <div>
                  <strong>Operación</strong>
                  <span>Cambiar el piloto finaliza el viaje anterior de esta unidad.</span>
                </div>
                {editingBusId !== null && (
                  <label className="dlg-switch">
                    <input type="checkbox" checked={manageBusAssignment} onChange={(e) => setManageBusAssignment(e.target.checked)} />
                    <span aria-hidden="true" />
                    Modificar
                  </label>
                )}
              </div>
              <div className="dlg-form">
                <Field label="Piloto">
                  <AnimatedSelect
                    aria-label="Piloto asignado"
                    disabled={!manageBusAssignment}
                    value={formPilotoAsignado}
                    onChange={(e) => {
                      const pilotId = Number(e.target.value);
                      setFormPilotoAsignado(pilotId);
                      if (pilotId === 0) setFormRutaAsignadaBus(0);
                    }}
                  >
                    <option value={0}>Sin piloto (en base)</option>
                    {users.filter(u => u.tipoRol === 'Piloto').map(u => {
                      const activeAssignment = trips.find(
                        trip => trip.idUsuario === u.idUsuario && trip.estadoViaje === 'En Curso'
                      );
                      const assignedElsewhere = Boolean(
                        activeAssignment && activeAssignment.idAutobus !== editingBusId
                      );
                      const unavailable = u.estado !== 'Activo' || assignedElsewhere;
                      const availabilityLabel = u.estado !== 'Activo'
                        ? 'Inactivo'
                        : assignedElsewhere
                          ? `Asignado a ${activeAssignment?.placaAutobus ?? 'otra unidad'}`
                          : null;

                      return (
                        <option key={u.idUsuario} value={u.idUsuario} disabled={unavailable}>
                          {u.nombreCompleto} ({u.usuarioLogin})
                          {availabilityLabel ? ` — ${availabilityLabel}` : ''}
                        </option>
                      );
                    })}
                  </AnimatedSelect>
                </Field>
                <Field label="Ruta (opcional)">
                  <AnimatedSelect
                    aria-label="Ruta asignada"
                    value={formRutaAsignadaBus}
                    onChange={(e) => setFormRutaAsignadaBus(Number(e.target.value))}
                    disabled={!manageBusAssignment || formPilotoAsignado === 0}
                  >
                    <option value={0}>Sin ruta fija</option>
                    {routes.map(r => (
                      <option key={r.idRuta} value={r.idRuta}>
                        {r.nombreRuta} ({r.origen} a {r.destino})
                      </option>
                    ))}
                  </AnimatedSelect>
                </Field>
              </div>
            </div>
          </form>
        </Dialog>
      )}


      {/* Supervisión consulta los viajes; administración gestiona despachos. */}
      <TripsView
        activateButtonStyle={activateButtonStyle}
        activeTab={activeTab}
        addButtonStyle={addButtonStyle}
        canManageOperations={canManageOperations}
        canMonitorOperations={canMonitorOperations}
        cardTitleStyle={cardTitleStyle}
        crudError={crudError}
        errorBannerStyle={errorBannerStyle}
        handleFinalizeTrip={handleFinalizeTrip}
        loadingTableStyle={loadingTableStyle}
        loadingTrips={loadingTrips}
        openCreateTripModal={openCreateTripModal}
        statusBadgeStyle={statusBadgeStyle}
        tableHeaderStyle={tableHeaderStyle}
        tableStyle={tableStyle}
        tableWrapperStyle={tableWrapperStyle}
        tdStyle={tdStyle}
        thStyle={thStyle}
        trips={trips}
        trStyle={trStyle}
        usersContainerStyle={usersContainerStyle}
      />

      {/* VISTA DE HISTORIAL Y REPORTES DE ALERTAS (Administradores/Supervisores) */}
      <AlertsView
        activeTab={activeTab}
        alerts={alerts}
        alertsPage={alertsPage}
        alertsPageSize={alertsPageSize}
        exportingReport={exportingReport}
        fetchHistoricalAlerts={fetchHistoricalAlerts}
        filterFechaFin={filterFechaFin}
        filterFechaInicio={filterFechaInicio}
        filterPiloto={filterPiloto}
        filterTipoAlerta={filterTipoAlerta}
        handleClearFilters={handleClearFilters}
        handleExportExcel={handleExportExcel}
        handleExportPdf={handleExportPdf}
        historicalAlerts={historicalAlerts}
        loadingAlerts={loadingAlerts}
        loadingHistorical={loadingHistorical}
        loadingStats={loadingStats}
        setAlertsPage={setAlertsPage}
        setAlertsPageSize={setAlertsPageSize}
        setFilterFechaFin={setFilterFechaFin}
        setFilterFechaInicio={setFilterFechaInicio}
        setFilterPiloto={setFilterPiloto}
        setFilterTipoAlerta={setFilterTipoAlerta}
        statAlertsByTipo={statAlertsByTipo}
        statPilotosMasInfracciones={statPilotosMasInfracciones}
        statTotalAlerts={statTotalAlerts}
        user={user}
        users={users}
        wsConnected={wsConnected}
      />


      {showTripModal && (
        <Dialog
          kicker="Despacho"
          icon={<Navigation size={20} />}
          title="Iniciar un viaje"
          description="Solo aparecen pilotos y unidades activos que no están en ruta."
          onClose={() => setShowTripModal(false)}
          footer={(
            <>
              <button type="button" className="pill-button is-ghost" onClick={() => setShowTripModal(false)}>Cancelar</button>
              <button type="submit" form="trip-form" className="pill-button"><Navigation size={16} aria-hidden="true" /> Despachar</button>
            </>
          )}
        >
          <form id="trip-form" className="dlg-form" onSubmit={handleSaveTrip}>
            <Field label="Piloto">
              <AnimatedSelect aria-label="Piloto disponible" value={formTripPiloto} onChange={(e) => setFormTripPiloto(Number(e.target.value))} required>
                <option value="">Elige un piloto</option>
                {users
                  .filter(u => u.tipoRol === 'Piloto' && u.estado === 'Activo' && !trips.some(t => t.idUsuario === u.idUsuario && t.estadoViaje === 'En Curso'))
                  .map(u => (
                    <option key={u.idUsuario} value={u.idUsuario}>{u.nombreCompleto}</option>
                  ))}
              </AnimatedSelect>
            </Field>
            <Field label="Autobús">
              <AnimatedSelect aria-label="Autobús disponible" value={formTripBus} onChange={(e) => setFormTripBus(Number(e.target.value))} required>
                <option value="">Elige una unidad</option>
                {buses
                  .filter(b => b.estado === 'Activo' && !trips.some(t => t.idAutobus === b.idAutobus && t.estadoViaje === 'En Curso'))
                  .map(b => (
                    <option key={b.idAutobus} value={b.idAutobus}>{b.placa} ({b.marcaModelo || 'Sin marca'})</option>
                  ))}
              </AnimatedSelect>
            </Field>
            <Field label="Ruta (opcional)" wide>
              <AnimatedSelect aria-label="Ruta del viaje" value={formTripRoute} onChange={(e) => setFormTripRoute(Number(e.target.value))}>
                <option value={0}>Sin ruta fija</option>
                {routes.map(r => (
                  <option key={r.idRuta} value={r.idRuta}>{r.nombreRuta} ({r.origen} a {r.destino})</option>
                ))}
              </AnimatedSelect>
            </Field>
          </form>
        </Dialog>
      )}

      {/* VISTA DE ACTIVIDAD / HISTORIAL DE VIAJES (Inspirada en Uber Activity & Trip Details) */}
      <ActivityView
        activeTab={activeTab}
        activeTrip={activeTrip}
        activityFilterDate={activityFilterDate}
        activityFilterPilot={activityFilterPilot}
        activityFilterStatus={activityFilterStatus}
        activitySearchQuery={activitySearchQuery}
        activityTimeRange={activityTimeRange}
        handleFinalizeTrip={handleFinalizeTrip}
        loadingActiveTrip={loadingActiveTrip}
        loadingTrips={loadingTrips}
        openCreateTripModal={openCreateTripModal}
        setActiveLiveRoutePlaca={setActiveLiveRoutePlaca}
        setActiveTab={setActiveTab}
        setActivityFilterDate={setActivityFilterDate}
        setActivityFilterPilot={setActivityFilterPilot}
        setActivityFilterStatus={setActivityFilterStatus}
        setActivitySearchQuery={setActivitySearchQuery}
        setActivityTimeRange={setActivityTimeRange}
        setFocusedBusPlaca={setFocusedBusPlaca}
        setSelectedTripDetail={setSelectedTripDetail}
        setShowTripDetailModal={setShowTripDetailModal}
        trips={trips}
        user={user}
        users={users}
      />

      {showTripDetailModal && selectedTripDetail && (() => {
        const detail = selectedTripDetail;
        const tripAlerts = historicalAlerts.filter(a => a.idViaje === detail.idViaje);
        const started = new Date(detail.fechaInicio);
        const inProgress = detail.estadoViaje === 'En Curso';
        const closeDetail = () => setShowTripDetailModal(false);
        return (
          <Dialog
            kicker={`Viaje #${detail.idViaje}`}
            icon={<Bus size={20} />}
            title={`Viaje con ${detail.nombrePiloto}`}
            description={`${started.toLocaleDateString('es-GT', { day: 'numeric', month: 'short' })} · ${started.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · Unidad ${detail.placaAutobus}`}
            onClose={closeDetail}
            footer={(
              <>
                {canManageOperations && !detail.idRuta && detail.destinoLatitud != null && detail.destinoLongitud != null && (
                  <button type="button" className="pill-button is-ghost dlg-foot-start" onClick={() => openSaveTripAsRouteModal(detail)}>
                    <BookmarkPlus size={16} aria-hidden="true" /> Guardar como ruta
                  </button>
                )}
                <button type="button" className="pill-button is-ghost" onClick={closeDetail}>Cerrar</button>
                <button
                  type="button"
                  className="pill-button"
                  onClick={() => {
                    closeDetail();
                    setActiveLiveRoutePlaca(detail.placaAutobus);
                    setFocusedBusPlaca(detail.placaAutobus);
                    setActiveTab('map');
                  }}
                >
                  <Navigation size={16} aria-hidden="true" /> Ver en el mapa
                </button>
              </>
            )}
          >
            <div className="dlg-chips">
              <span className={`dlg-chip${inProgress ? ' is-live' : ''}`}>{inProgress ? 'En ruta' : detail.estadoViaje}</span>
              <span className={`dlg-chip${tripAlerts.length ? ' is-danger' : ' is-ok'}`}>
                {tripAlerts.length ? `${tripAlerts.length} ${tripAlerts.length === 1 ? 'alerta' : 'alertas'}` : 'Conducción segura'}
              </span>
            </div>

            <ol className="dlg-timeline">
              <li>
                <span className="dlg-dot" aria-hidden="true" />
                <div>
                  <strong>{detail.origenRuta || 'Punto de salida'}</strong>
                  <span>Salida · {started.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                </div>
              </li>
              <li>
                <span className="dlg-dot is-end" aria-hidden="true" />
                <div>
                  <strong>{detail.destinoRuta || detail.destinoNombre || 'Destino por confirmar'}</strong>
                  <span>{detail.fechaFin
                    ? `Llegada · ${new Date(detail.fechaFin).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : 'En camino'}</span>
                </div>
              </li>
            </ol>

            {canManageOperations && inProgress && (
              <section className="dlg-section">
                <div className="dlg-section-head">
                  <div>
                    <strong>Enlace para pasajeros</strong>
                    <span>Compartir reutiliza el enlace vigente. Rotarlo invalida el anterior.</span>
                  </div>
                  <button type="button" className="pill-button is-ghost is-small" onClick={() => void createPublicTripLink(detail, true)} disabled={creatingPublicLink}>
                    <RefreshCw size={14} aria-hidden="true" /> Rotar
                  </button>
                </div>
                {!publicTripLink ? (
                  <button type="button" className="pill-button is-ghost" onClick={() => void createPublicTripLink(detail)} disabled={creatingPublicLink}>
                    <QrCode size={16} aria-hidden="true" /> {creatingPublicLink ? 'Generando…' : 'Generar enlace y QR'}
                  </button>
                ) : (
                  <div className="dlg-share">
                    {publicTripQr && <img src={publicTripQr} alt="Código QR del viaje" />}
                    <div>
                      <input aria-label="Enlace público del viaje" className="dlg-input" readOnly value={publicTripLink} onFocus={(event) => event.currentTarget.select()} />
                      <div className="dlg-share-actions">
                        <button type="button" className="pill-button is-ghost is-small" onClick={() => void copyPublicTripLink()}><Copy size={14} aria-hidden="true" /> Copiar</button>
                        <button type="button" className="pill-button is-ghost is-small" onClick={() => window.open(publicTripLink, '_blank', 'noopener,noreferrer')}><ExternalLink size={14} aria-hidden="true" /> Abrir</button>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            <section className="dlg-section">
              <div className="dlg-section-head">
                <div>
                  <strong>Seguridad</strong>
                  <span>{tripAlerts.length
                    ? 'Eventos registrados durante este recorrido.'
                    : 'Sin excesos de velocidad ni maniobras bruscas en este recorrido.'}</span>
                </div>
              </div>
              {tripAlerts.length > 0 && (
                <ul className="dlg-alerts">
                  {tripAlerts.map((alt) => (
                    <li key={alt.idAlerta}>
                      <strong>{alt.tipoAlerta}</strong>
                      <span>{alt.valorRegistrado}</span>
                      <time>{new Date(alt.fechaHora).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </Dialog>
        );
      })()}

      {/* VISTA DE CHAT OPERATIVO EN TIEMPO REAL - CANAL GENERAL Y PRIVADO */}
      <ChatView
        activeTab={activeTab}
        chatInput={chatInput}
        chatLoading={chatLoading}
        chatMessages={chatMessages}
        chatMessagesContainerRef={chatMessagesContainerRef}
        chatMode={chatMode}
        chatSending={chatSending}
        expandedMessageTimestamps={expandedMessageTimestamps}
        fetchUsers={fetchUsers}
        formInputStyle={formInputStyle}
        handleChatScroll={handleChatScroll}
        handleClearChatChannel={handleClearChatChannel}
        handleMessageContextMenu={handleMessageContextMenu}
        handleSendChatMessage={handleSendChatMessage}
        isDark={isDark}
        loadingUsers={loadingUsers}
        saveButtonStyle={saveButtonStyle}
        selectedChatPilotId={selectedChatPilotId}
        selectedChatPilotName={selectedChatPilotName}
        setChatInput={setChatInput}
        setChatMode={setChatMode}
        setSelectedChatPilotId={setSelectedChatPilotId}
        setSelectedChatPilotName={setSelectedChatPilotName}
        setShowPassengerInbox={setShowPassengerInbox}
        toggleMessageTimestamp={toggleMessageTimestamp}
        user={user}
        users={users}
      />

      {qrBus && <BusQrModal idAutobus={qrBus.idAutobus} placa={qrBus.placa} onClose={() => setQrBus(null)} />}
      {stopsRoute && (
        <RouteStopsModal
          route={stopsRoute}
          onClose={() => setStopsRoute(null)}
          onSaved={(count) => { setStopsRoute(null); notify(count ? `Ruta con ${count} paradas guardada.` : 'La ruta quedó sin paradas.', 'success'); }}
        />
      )}
      {showPassengerInbox && <PassengerInbox readOnly={user?.tipoRol === 'Supervisor'} onClose={() => setShowPassengerInbox(false)} />}

      {/* Menú Contextual Flotante de Click Derecho en Mensajes */}
      <ChatContextMenu
        chatContextMenu={chatContextMenu}
        handleDeleteChatMessage={handleDeleteChatMessage}
        isDark={isDark}
        setChatContextMenu={setChatContextMenu}
        toggleMessageTimestamp={toggleMessageTimestamp}
        user={user}
      />

      <ToastViewport notifications={notifications} onDismiss={dismissNotification} />
      <ConfirmationDialog
        confirmation={customConfirm}
        onClose={closeCustomConfirm}
      />
      </main>
    </div>
  );
};

// --- Generador de Estilos de Dashboard Dinámicos para Modo Claro y Oscuro ---
