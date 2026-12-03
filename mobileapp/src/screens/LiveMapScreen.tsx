import React, { useEffect, useRef, useState, useMemo } from 'react';
import { isAxiosError } from 'axios';
import { arrivalEligible } from '../utils/arrivalEligibility';
import {
  Alert,
  Text,
  View,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
  TextInput,
  ScrollView,
  Modal,
  TouchableWithoutFeedback,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { placeStorageKey } from '../services/userPlaces';
import { useToast } from '../context/ToastContext';
import { useAppTheme } from '../theme/AppTheme';
import { fonts } from '../theme/fonts';
import { DialogViewport } from '../components/MobileUI';
import { Feather, Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import api from '../api/client';
import { LeafletNativeMap, type LeafletMapHandle } from '../components/LeafletNativeMap';
import { TrackingVehiclesFeed } from './TrackingVehiclesFeed';
import type { MobileTrackingSnapshot } from '../types/telemetry';
import { useFleetTelemetry } from '../hooks/useFleetTelemetry';
import { validHeading } from '../utils/navigationTelemetry';
import type { NavigationSessionHandle } from '../hooks/useNavigationSession';
import type { NavigationPlace, NavigationRoute, NavigationStep as RouteStep } from '../types/navigation';
import { remainingRouteInfo, nextRouteStep } from '../utils/routeProgress';
import type { FleetBus } from '../utils/fleetTelemetry';
import { fetchCompanyRoutes, type CompanyRoute } from '../services/companyRoutes';
import { DEFAULT_CENTER, formatDuration, formatRelativeTime, getDistanceKm, normalizeSearchText } from './liveMap/geo';
import { styles } from './liveMap/styles';
import { PlanTripModal } from './liveMap/PlanTripModal';
import { SavedPlacesModal } from './liveMap/SavedPlacesModal';
import { StopNavigationModal } from './liveMap/StopNavigationModal';
import { ArrivalModal } from './liveMap/ArrivalModal';
import { FleetModal } from './liveMap/FleetModal';
import { PrivacyReminderModal } from './liveMap/PrivacyReminderModal';

export interface LiveMapScreenProps {
  navigation: NavigationSessionHandle;
  active?: boolean;
  user?: any;
  onNavigateTab?: (tab: string) => void;
  isPrivacyMode?: boolean;
  onTogglePrivacyMode?: () => void;
  mapTheme?: 'dark' | 'light';
  tracking?: MobileTrackingSnapshot;
  onFinishAssignedTrip?: () => Promise<boolean>;
  finishingTrip?: boolean;
}

export type BusData = FleetBus;

export type SavedLocation = NavigationPlace;

export type NavigationStep = RouteStep;
export type RouteOption = NavigationRoute;

export const LiveMapScreen: React.FC<LiveMapScreenProps> = ({
  navigation,
  active = true,
  user,
  isPrivacyMode: propsPrivacyMode,
  onTogglePrivacyMode,
  mapTheme: propsMapTheme,
  tracking,
  onFinishAssignedTrip,
  finishingTrip = false,
}) => {
  const { showToast } = useToast();
  const { colors } = useAppTheme();
  const mapRef = useRef<LeafletMapHandle | null>(null);
  const insets = useSafeAreaInsets();
  const { height: viewportHeight } = useWindowDimensions();
  const [mapPanelHeight, setMapPanelHeight] = useState(viewportHeight);

  // Rol del usuario: Piloto vs Administrador / SuperAdministrador
  const isPilot = user?.tipoRol === 'Piloto';

  // 🛡️ Modo Privacidad del Piloto
  const [isPrivacyModeState, setIsPrivacyModeState] = useState<boolean>(propsPrivacyMode ?? false);
  const isPrivacyMode = propsPrivacyMode !== undefined ? propsPrivacyMode : isPrivacyModeState;
  const [showPrivacyReminderModal, setShowPrivacyReminderModal] = useState<boolean>(false);

  useEffect(() => {
    if (propsPrivacyMode === undefined) {
      AsyncStorage.getItem(`@pilot_privacy_mode_${user?.idUsuario}`).then((val) => {
        if (val !== null) {
          setIsPrivacyModeState(val === 'true');
        }
      });
    }
  }, [propsPrivacyMode]);

  const handleActivateGpsAndWork = async () => {
    if (onTogglePrivacyMode && isPrivacyMode) {
      onTogglePrivacyMode();
    } else {
      setIsPrivacyModeState(false);
      await AsyncStorage.setItem(`@pilot_privacy_mode_${user?.idUsuario}`, 'false').catch(() => {});
    }
  };

  // Tema del mapa (Modo Noche / Modo Normal Brillante)
  const [mapThemeState, setMapThemeState] = useState<'dark' | 'light'>('dark');
  const mapTheme = propsMapTheme || mapThemeState;

  // Estados del mapa y GPS en Tiempo Real
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [userAddress, setUserAddress] = useState<string>('Tu ubicación actual');
  const [originInputText, setOriginInputText] = useState<string>('Salida: Tu ubicación actual');
  const [gpsStatus, setGpsStatus] = useState<string>('Conectando satélites...');
  const [currentSpeed, setCurrentSpeed] = useState<number>(0);
  const [userHeading, setUserHeading] = useState<number | null>(null);
  const buses = useFleetTelemetry(!isPilot && Boolean(user), user?.idUsuario);
  const { destination: selectedDestination, routes: activeRoutesList, selectedRouteIndex: selectedRouteIdx,
    tripActive: isTripActive, followUser, calculating: isCalculatingRoute } = navigation.state;
  const { setDestination: setSelectedDestination, setSelectedRouteIdx, setIsTripActive, setFollowUser } = navigation;
  const [viewMode, setViewMode] = useState<'map' | 'feed'>('map');
  const [selectedFloatingBus, setSelectedFloatingBus] = useState<BusData | null>(null);

  // Estados para Administrador y SuperAdministrador
  const [showFleetModal, setShowFleetModal] = useState<boolean>(false);
  const [fleetSearchFilter, setFleetSearchFilter] = useState<string>('');
  const [isAdminHeaderCollapsed, setIsAdminHeaderCollapsed] = useState<boolean>(false);

  // Referencias de control de navegación y cálculo dinámico de salida
  const mapCenterCoordsRef = useRef<{ lat: number; lng: number }>(DEFAULT_CENTER);
  const lastGeocodedCoordsRef = useRef<{ lat: number; lng: number } | null>(null);
  const lastRouteCalculationOriginRef = useRef<{ lat: number; lng: number } | null>(null);

  // Estados de Modos de Pantalla
  const [showPlanModal, setShowPlanModal] = useState<boolean>(false);
  const [showMapOptions, setShowMapOptions] = useState(false);
  const [showSavedPlacesModal, setShowSavedPlacesModal] = useState<boolean>(false);
  const [isPinSelectMode, setIsPinSelectMode] = useState<boolean>(false);
  const [isAddingLocationToSaved, setIsAddingLocationToSaved] = useState<boolean>(false);
  const [customPinName, setCustomPinName] = useState<string>('');
  
  // Búsqueda de Destinos y Autocompletado en Vivo
  const [destinationSearch, setDestinationSearch] = useState<string>('');
  const [searchSuggestions, setSearchSuggestions] = useState<SavedLocation[]>([]);
  const [isSearchingPlaces, setIsSearchingPlaces] = useState<boolean>(false);
  const searchDebounceRef = useRef<any>(null);
  // Rutas reales de la empresa (tabla ruta) para sugerencias y accesos rápidos del buscador.
  const [companyRoutes, setCompanyRoutes] = useState<CompanyRoute[]>([]);
  useEffect(() => {
    if (!active || !user?.idUsuario) return;
    let cancelled = false;
    fetchCompanyRoutes()
      .then((routes) => { if (!cancelled) setCompanyRoutes(routes); })
      .catch(() => { /* Sin rutas, el buscador sigue funcionando con direcciones. */ });
    return () => { cancelled = true; };
  }, [active, user?.idUsuario]);

  // Rutas y Rutas Alternas Activas
  const [showServerRouteModal, setShowServerRouteModal] = useState(false);
  const [serverRouteName, setServerRouteName] = useState('');
  const [savingServerRoute, setSavingServerRoute] = useState(false);
  const [serverRouteError, setServerRouteError] = useState<string | null>(null);
  const selectedDestinationRef = useRef<SavedLocation | null>(null);
  const guideStartEpoch = useRef(0);
  useEffect(() => { guideStartEpoch.current++; return () => { guideStartEpoch.current++; }; }, [selectedDestination?.id, user?.idUsuario]);
  useEffect(() => {
    selectedDestinationRef.current = selectedDestination;
  }, [selectedDestination]);

  const userLocationRef = useRef<{ lat: number; lng: number } | null>(null);
  useEffect(() => {
    userLocationRef.current = userLocation;
  }, [userLocation]);

  const selectedRoute = activeRoutesList[selectedRouteIdx];
  const routeInfo = selectedRoute ? remainingRouteInfo(selectedRoute, navigation.geometry,
    isTripActive ? navigation.state.progress.distanceMeters : 0) : null;

  // 🚀 ESTADOS DE CICLO DE VIAJE: INICIAR VIAJE / CANCELAR VIAJE
  const isTripActiveRef = useRef<boolean>(false);
  useEffect(() => {
    isTripActiveRef.current = isTripActive;
  }, [isTripActive]);

  const [showCancelTripModal, setShowCancelTripModal] = useState<boolean>(false);

  // One arrival prompt per approach; dismissal cannot be undone by a timer.
  const [showArrivalModal, setShowArrivalModal] = useState<boolean>(false);
  const arrivalCooldownRef = useRef<boolean>(false);
  const arrivalSnoozeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // El rastreo vive en el nivel de sesión para continuar aunque el piloto cambie de pantalla.
  const streamTelemetryNow = tracking?.streamTelemetryNow ?? (() => {});

  const openServerRouteModal = () => {
    if (!selectedDestination) return;
    setServerRouteError(null);
    setServerRouteName(
      tracking?.assignedTrip?.nombreRuta && tracking.assignedTrip.nombreRuta !== 'N/D'
        ? tracking.assignedTrip.nombreRuta
        : `Ruta a ${selectedDestination.name}`
    );
    setShowServerRouteModal(true);
  };

  const saveServerRoute = async () => {
    const tripId = tracking?.assignedTrip?.idViaje;
    if (!tripId || !selectedDestination || serverRouteName.trim().length < 2 || savingServerRoute) return;

    try {
      setSavingServerRoute(true);
      setServerRouteError(null);
      await api.post(`/viajes/${tripId}/guardar-ruta`, {
        nombreRuta: serverRouteName.trim(),
        origen: (userAddress || 'Ubicación actual').slice(0, 100),
        destino: selectedDestination.name.slice(0, 100),
        origenLatitud: userLocation?.lat,
        origenLongitud: userLocation?.lng,
        destinoLatitud: selectedDestination.lat,
        destinoLongitud: selectedDestination.lng,
      });
      setShowServerRouteModal(false);
      tracking?.retry();
    } catch (error) {
      const payload = isAxiosError(error) ? error.response?.data as { mensaje?: string; title?: string } | undefined : undefined;
      setServerRouteError(payload?.mensaje || payload?.title || 'No se pudo guardar la ruta. Intenta de nuevo.');
    } finally {
      setSavingServerRoute(false);
    }
  };

  useEffect(() => {
    if (!isPilot || !tracking?.location) return;
    setUserLocation(tracking.displayLocation ?? tracking.location);
    userLocationRef.current = tracking.displayLocation ?? tracking.location;
    setCurrentSpeed(tracking.speedKmh);
    setUserHeading(tracking.heading);
    setGpsStatus(tracking.statusText);

    const { lat, lng } = tracking.location;
    if (
      !lastGeocodedCoordsRef.current
      || getDistanceKm(lastGeocodedCoordsRef.current.lat, lastGeocodedCoordsRef.current.lng, lat, lng) > 0.08
    ) {
      void reverseGeocodeUserLocation(lat, lng);
    }

    if (selectedDestinationRef.current && !isTripActiveRef.current) {
      const lastOrigin = lastRouteCalculationOriginRef.current;
      if (!lastOrigin || getDistanceKm(lastOrigin.lat, lastOrigin.lng, lat, lng) >= 0.03) {
        void drawRouteOnMap(
          selectedDestinationRef.current.lat,
          selectedDestinationRef.current.lng,
          selectedDestinationRef.current.name,
          { lat, lng },
          false,
        );
      }
    }

    if (selectedDestinationRef.current && isTripActiveRef.current) {
      const remainingKm = getDistanceKm(
        lat,
        lng,
        selectedDestinationRef.current.lat,
        selectedDestinationRef.current.lng,
      );
      if (remainingKm > 0.15 && tracking.locationFresh) arrivalCooldownRef.current = false;
      if (!arrivalCooldownRef.current && arrivalEligible({ distanceMeters: remainingKm * 1000,
        accuracy: tracking.accuracy, timestamp: tracking.locationTimestamp,
        matched: navigation.state.progress.matched, routeRemainingMeters: navigation.geometry.total - navigation.state.progress.distanceMeters })) setShowArrivalModal(true);
    }
  }, [isPilot, tracking?.heading, tracking?.location, tracking?.displayLocation, tracking?.speedKmh, tracking?.statusText]);

  // Historial de Ubicaciones y Lugares Guardados
  const [locationHistory, setLocationHistory] = useState<SavedLocation[]>([]);
  const [savedFavorites, setSavedFavorites] = useState<SavedLocation[]>([]);
  const [recentStartedTrips, setRecentStartedTrips] = useState<SavedLocation[]>([]);

  // Flota real de autobuses activos
  const realFleetBuses = buses.filter(b => Boolean(b && b.placaAutobus));

  // Filtrado de autobuses en el modal de Administrador
  const filteredBuses = realFleetBuses.filter(b => 
    b.placaAutobus.toLowerCase().includes(fleetSearchFilter.toLowerCase()) ||
    (b.nombrePiloto && b.nombrePiloto.toLowerCase().includes(fleetSearchFilter.toLowerCase())) ||
    (b.nombreRuta && b.nombreRuta.toLowerCase().includes(fleetSearchFilter.toLowerCase()))
  );

  // Cargar historial de ubicaciones semanales, favoritos y tema guardado
  useEffect(() => {
    loadStoredLocations();
    loadMapThemePreference();
  }, []);

  const loadMapThemePreference = async () => {
    try {
      const savedTheme = await AsyncStorage.getItem('@map_theme_preference');
      if (savedTheme === 'light' || savedTheme === 'dark') {
        setMapThemeState(savedTheme);
      }
    } catch (e) {
      console.warn('Error cargando tema del mapa:', e);
    }
  };

  // Alternar entre Modo Noche y Modo Normal Brillante
  const toggleMapTheme = async () => {
    const nextTheme = mapTheme === 'dark' ? 'light' : 'dark';
    setMapThemeState(nextTheme);
    try {
      await AsyncStorage.setItem('@map_theme_preference', nextTheme);
    } catch (e) {
      console.warn('Error guardando preferencia de tema:', e);
    }
  };

  const loadStoredLocations = async () => {
    try {
      const readPlaces = async (name: string): Promise<SavedLocation[]> => {
        const raw = await AsyncStorage.getItem(placeStorageKey(user?.idUsuario, name));
        const data: unknown = raw ? JSON.parse(raw) : [];
        return Array.isArray(data) ? data.filter(item => item && typeof item.name === 'string'
          && typeof item.address === 'string' && Number.isFinite(item.lat) && Number.isFinite(item.lng)) : [];
      };
      const [history, favorites, recent] = await Promise.all([
        readPlaces('history'), readPlaces('favorites'), readPlaces('trip-starts'),
      ]);
      setLocationHistory(history);
      setSavedFavorites(favorites);
      setRecentStartedTrips(recent.filter(item => item.timestamp >= Date.now() - 7 * 24 * 60 * 60 * 1000)
        .sort((left, right) => right.timestamp - left.timestamp).slice(0, 3));
    } catch {
      showToast('No se pudieron cargar tus lugares guardados. Intenta abrirlos de nuevo.', 'error', 'Lugares guardados');
    }
  };

  // Registrar inicio de viaje para mantener las 3 últimas ubicaciones de los últimos 7 días
  const recordTripStart = async (place: SavedLocation) => {
    try {
      const now = Date.now();
      const sevenDaysAgo = now - (7 * 24 * 60 * 60 * 1000);
      const newEntry: SavedLocation = {
        ...place,
        timestamp: now,
      };
      const filtered = recentStartedTrips.filter(
        t => t.name.toLowerCase() !== place.name.toLowerCase() && (t.timestamp || 0) >= sevenDaysAgo
      );
      const updated = [newEntry, ...filtered];
      setRecentStartedTrips(updated.slice(0, 3));
      await AsyncStorage.setItem(placeStorageKey(user?.idUsuario, 'trip-starts'), JSON.stringify(updated)).catch(() => {});
    } catch (e) {
      console.warn('Error guardando inicio de viaje:', e);
    }
  };

  const handleSaveCurrentPinLocation = async () => {
    Keyboard.dismiss();
    const lat = mapCenterCoordsRef.current.lat;
    const lng = mapCenterCoordsRef.current.lng;
    const name = customPinName.trim() || `Ubicación Guardada (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

    const newPlace: SavedLocation = {
      id: `fav-${Date.now()}`,
      name,
      address: `Lat: ${lat.toFixed(5)}, Lng: ${lng.toFixed(5)}`,
      lat,
      lng,
      icon: '',
      placeType: 'Punto Favorito',
      isFavorite: true,
      timestamp: Date.now()
    };

    const updated = [newPlace, ...savedFavorites];
    setSavedFavorites(updated);
    await AsyncStorage.setItem(placeStorageKey(user?.idUsuario, 'favorites'), JSON.stringify(updated)).catch(() => {});
    setIsPinSelectMode(false);
    setIsAddingLocationToSaved(false);
    setCustomPinName('');
    setShowSavedPlacesModal(true);
  };

  const handleDeleteSavedLocation = async (id: string) => {
    const updated = savedFavorites.filter(item => item.id !== id);
    setSavedFavorites(updated);
    await AsyncStorage.setItem(placeStorageKey(user?.idUsuario, 'favorites'), JSON.stringify(updated)).catch(() => {});
  };

  // Guardar un destino en el historial reciente
  const recordDestinationHistory = async (place: SavedLocation) => {
    try {
      const updated = [
        place,
        ...locationHistory.filter(item => item.name.toLowerCase() !== place.name.toLowerCase())
      ].slice(0, 15);
      setLocationHistory(updated);
      await AsyncStorage.setItem(placeStorageKey(user?.idUsuario, 'history'), JSON.stringify(updated));
    } catch (e) {
      console.warn('Error guardando destino en historial:', e);
    }
  };

  useEffect(() => { if (isPilot) setViewMode('map'); }, [isPilot]);

  // 🛰️ SEGUIMIENTO GPS CONTINUO EN TIEMPO REAL: ACTUALIZA LA SALIDA AL MOVERSE (CONTROLADO POR PRIVACIDAD)
  useEffect(() => {
    if (isPrivacyMode) {
      setUserLocation(null);
      setGpsStatus('Modo Privacidad: GPS Desconectado');
      setOriginInputText('Modo Privacidad (GPS Apagado)');
      setCurrentSpeed(0);
      return;
    }

    // El piloto ya comparte el único lector GPS de sesión; el mapa reutiliza esa señal
    // para evitar duplicar consumo de batería y suscripciones nativas.
    if (isPilot && tracking) return;

    let locationSub: Location.LocationSubscription | null = null;
    let headingSub: Location.LocationSubscription | null = null;
    let isCancelled = false;

    const startLocationService = async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || isCancelled) {
          setGpsStatus('Permiso de GPS denegado');
          return;
        }

        setGpsStatus('Satélites GPS conectados');

        const initialPos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });

        if (initialPos && initialPos.coords && !isCancelled) {
          const lat = initialPos.coords.latitude;
          const lng = initialPos.coords.longitude;
          setUserLocation({ lat, lng });
          reverseGeocodeUserLocation(lat, lng);
          if (mapRef.current) {
            mapRef.current.animateToRegion({
              latitude: lat,
              longitude: lng,
              latitudeDelta: 0.015,
              longitudeDelta: 0.015,
            }, 500);
          }
        }

        try {
          headingSub = await Location.watchHeadingAsync((h) => {
            if (isCancelled) return;
            const headingVal = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
            if (headingVal >= 0) {
              setUserHeading(Math.round(headingVal));
            }
          });
        } catch (e) {}

        locationSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 250, // 4 veces por segundo para fluidez absoluta sin saltos
            distanceInterval: 0.1, // Respuesta inmediata ante cualquier desplazamiento
          },
          (loc) => {
            if (loc && loc.coords && !isCancelled) {
              const { latitude, longitude, speed, heading } = loc.coords;
              const currentSpeedKmh = Math.max(0, Math.round((speed || 0) * 3.6));
              setCurrentSpeed(currentSpeedKmh);
              const newPos = { lat: latitude, lng: longitude };
              userLocationRef.current = newPos;
              setUserLocation(newPos);
              if (currentSpeedKmh >= 4 && validHeading(heading) != null) {
                setUserHeading(validHeading(heading));
              }
              setGpsStatus(`GPS Activo • ${currentSpeedKmh} km/h`);

              // Actualizar dirección de salida en tiempo real (umbral eficiente para no bloquear)
              if (
                !lastGeocodedCoordsRef.current ||
                getDistanceKm(lastGeocodedCoordsRef.current.lat, lastGeocodedCoordsRef.current.lng, latitude, longitude) > 0.08
              ) {
                reverseGeocodeUserLocation(latitude, longitude);
              }

              // 🔄 AL MOVERSE: Si no ha iniciado el viaje y cambió de posición, recalcular ruta
              if (selectedDestinationRef.current && !isTripActiveRef.current) {
                const lastOrigin = lastRouteCalculationOriginRef.current;
                if (
                  !lastOrigin ||
                  getDistanceKm(lastOrigin.lat, lastOrigin.lng, latitude, longitude) >= 0.03
                ) {
                  drawRouteOnMap(
                    selectedDestinationRef.current.lat,
                    selectedDestinationRef.current.lng,
                    selectedDestinationRef.current.name,
                    { lat: latitude, lng: longitude },
                    false
                  );
                }
              }

              // 🏁 COMPROBACIÓN DE LLEGADA AL DESTINO (Radio de ~50 metros)
              if (selectedDestinationRef.current && isTripActiveRef.current) {
                const distToDest = getDistanceKm(
                  latitude,
                  longitude,
                  selectedDestinationRef.current.lat,
                  selectedDestinationRef.current.lng
                );
                if (distToDest > 0.15 && Date.now() - loc.timestamp <= 15_000) arrivalCooldownRef.current = false;
                if (!arrivalCooldownRef.current && arrivalEligible({ distanceMeters: distToDest * 1000, accuracy: loc.coords.accuracy, timestamp: loc.timestamp,
                    matched: navigation.state.progress.matched, routeRemainingMeters: navigation.geometry.total - navigation.state.progress.distanceMeters })) {
                  setShowArrivalModal(true);
                }
              }
            }
          }
        );
      } catch (e) {
        console.warn('Error inicializando GPS móvil:', e);
        setGpsStatus('GPS en espera');
      }
    };

    startLocationService();

    return () => {
      isCancelled = true;
      if (locationSub) locationSub.remove();
      if (headingSub) headingSub.remove();
      if (arrivalSnoozeTimerRef.current) clearTimeout(arrivalSnoozeTimerRef.current);
    };
  }, [isPilot, isPrivacyMode]);

  // Geolocalización Inversa Dinámica
  const reverseGeocodeUserLocation = async (lat: number, lng: number) => {
    try {
      lastGeocodedCoordsRef.current = { lat, lng };
      const res = await api.get('/mapas/reversa', { params: { lat, lng }, timeout: 4_500 });
      if (res.data && res.data.address) {
        const a = res.data.address;
        const street = a.road || a.pedestrian || a.footway || a.building || '';
        const zone = a.neighbourhood || a.suburb || a.quarter || '';
        const city = a.city || a.town || a.village || 'Guatemala';
        const parts = [street, zone, city].filter(Boolean);
        if (parts.length > 0) {
          const formatted = parts.join(', ');
          setUserAddress(formatted);
          setOriginInputText(`Salida en vivo: ${formatted}`);
          return;
        }
      }
    } catch (e) {
      // Ignorar fallback
    }
    const fallback = `Salida GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
    setUserAddress(fallback);
    setOriginInputText(`Salida en vivo: ${fallback}`);
  };

  // 🔍 Búsqueda Inteligente Estilo Google Maps con Motor Dual (Nominatim GT + Photon)
  const handleDestinationSearchChange = (text: string) => {
    setDestinationSearch(text);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);

    if (!text || text.trim().length === 0) {
      setSearchSuggestions([]);
      setIsSearchingPlaces(false);
      return;
    }

    const normQuery = normalizeSearchText(text);
    const userLat = userLocation?.lat || DEFAULT_CENTER.lat;
    const userLng = userLocation?.lng || DEFAULT_CENTER.lng;

    // Filtrar las rutas registradas de la empresa instantáneamente.
    const routeMatches: SavedLocation[] = companyRoutes
      .filter(r => normalizeSearchText(r.name).includes(normQuery)
        || normalizeSearchText(r.destName).includes(normQuery)
        || normalizeSearchText(r.originName).includes(normQuery))
      .map(r => ({
        id: r.id,
        name: r.name,
        address: `${r.originName} → ${r.destName} • Ruta de la empresa`,
        lat: r.destLat,
        lng: r.destLng,
        distanceKm: getDistanceKm(userLat, userLng, r.destLat, r.destLng),
        isPredefinedRoute: true,
        icon: '',
        placeType: 'Ruta de Transporte',
        timestamp: Date.now(),
      }));

    const immediateResults = [...routeMatches];
    setSearchSuggestions(immediateResults);

    // La API de búsqueda exige al menos 3 caracteres.
    if (normQuery.length < 3) {
      setIsSearchingPlaces(false);
      return;
    }

    setIsSearchingPlaces(true);
    searchDebounceRef.current = setTimeout(async () => {
      try {
        const seen = new Set<string>();
        const geoSuggestions: SavedLocation[] = [];

        immediateResults.forEach(r => {
          seen.add(`${r.name.toLowerCase()}_${r.lat.toFixed(3)}_${r.lng.toFixed(3)}`);
        });

        const searchResponse = await api.get('/mapas/buscar', {
          params: { consulta: text.trim() },
          timeout: 5_000,
        });

        if (Array.isArray(searchResponse.data)) {
          searchResponse.data.forEach((item: any, idx: number) => {
            const lat = parseFloat(item.lat);
            const lng = parseFloat(item.lon);
            if (isNaN(lat) || isNaN(lng)) return;

            const addr = item.address || {};
            const mainName = item.name || addr.road || addr.suburb || addr.neighbourhood || addr.city || addr.town || addr.village || text;
            const key = `${mainName.toLowerCase()}_${lat.toFixed(3)}_${lng.toFixed(3)}`;

            if (!seen.has(key)) {
              seen.add(key);
              const dist = getDistanceKm(userLat, userLng, lat, lng);
              const secondaryParts = [
                addr.suburb || addr.neighbourhood || addr.city_district || addr.quarter,
                addr.city || addr.town || addr.village || addr.municipality,
                addr.state,
                addr.country || 'Guatemala'
              ].filter(Boolean);

              let placeType = 'Dirección';
              const type = (item.type || '').toLowerCase();
              const category = (item.category || '').toLowerCase();

              if (category === 'amenity' && (type.includes('restaurant') || type.includes('fast_food') || type.includes('cafe'))) {
                placeType = 'Restaurante';
              } else if (type.includes('hospital') || type.includes('clinic') || type.includes('pharmacy')) {
                placeType = 'Salud';
              } else if (type.includes('school') || type.includes('university') || type.includes('college')) {
                placeType = 'Educación';
              } else if (type.includes('mall') || type.includes('supermarket') || type.includes('shop')) {
                placeType = 'Comercio';
              } else if (type.includes('fuel')) {
                placeType = 'Gasolinera';
              } else if (type.includes('park') || type.includes('garden')) {
                placeType = 'Parque';
              } else if (type.includes('city') || type.includes('town') || type.includes('administrative')) {
                placeType = 'Municipio / Zona';
              } else if (type.includes('church') || type.includes('place_of_worship')) {
                placeType = 'Iglesia / Templo';
              }

              geoSuggestions.push({
                id: `nom-${item.place_id || idx}-${Date.now()}`,
                name: mainName,
                address: secondaryParts.slice(0, 3).join(', ') || item.display_name,
                lat,
                lng,
                distanceKm: dist,
                placeType,
                timestamp: Date.now(),
              });
            }
          });
        }


        const combined = [...immediateResults, ...geoSuggestions];
        combined.sort((a, b) => (a.distanceKm || 999) - (b.distanceKm || 999));
        setSearchSuggestions(combined);
      } catch (err) {
        console.warn('Error en búsqueda de lugares:', err);
      } finally {
        setIsSearchingPlaces(false);
      }
    }, 200);
  };

  // 🛣️ TRAZADO DINÁMICO DE RUTAS 100% REAL DESDE LA UBICACIÓN EXACTA DE SALIDA
  const drawRouteOnMap = async (
    destLat: number, destLng: number, destName: string,
    customOrigin?: { lat: number; lng: number }, autoFit = true,
  ) => {
    const destination = selectedDestinationRef.current;
    const origin = customOrigin ?? userLocation;
    if (!destination || !origin || destination.lat !== destLat || destination.lng !== destLng) return;
    lastRouteCalculationOriginRef.current = origin;
    const routes = await navigation.calculateRoutes({ ...destination, name: destName }, origin);
    if (routes && autoFit && !isTripActiveRef.current) {
      mapRef.current?.fitToCoordinates(routes[0].coords.map(p => ({ latitude: p[0], longitude: p[1] })),
        { edgePadding: { top: 30, right: 66, bottom: 80, left: 20 }, animated: true });
    }
  };

  // Limpiar Ruta
  const clearRouteOnMap = () => {
    selectedDestinationRef.current = null;
    navigation.clear();
    setShowArrivalModal(false);
    arrivalCooldownRef.current = false;
    if (arrivalSnoozeTimerRef.current) {
      clearTimeout(arrivalSnoozeTimerRef.current);
      arrivalSnoozeTimerRef.current = null;
    }
  };

  // 🏁 Manejo de Llegada a Destino
  const handleFinishTripFromArrivalModal = async () => {
    if (tracking?.assignedTrip && navigation.state.assignedTripId === tracking.assignedTrip.idViaje && onFinishAssignedTrip) {
      const finished = await onFinishAssignedTrip();
      if (!finished) return;
    }
    setShowArrivalModal(false);
    arrivalCooldownRef.current = false;
    if (arrivalSnoozeTimerRef.current) {
      clearTimeout(arrivalSnoozeTimerRef.current);
      arrivalSnoozeTimerRef.current = null;
    }
    clearRouteOnMap();
    setTimeout(() => {
      handleCenterOnUser();
    }, 150);
  };

  const handleCancelArrivalModal = () => {
    setShowArrivalModal(false);
    arrivalCooldownRef.current = true;

    // Suppress this approach until the driver leaves the arrival area.
    if (arrivalSnoozeTimerRef.current) {
      clearTimeout(arrivalSnoozeTimerRef.current);
    }
    arrivalSnoozeTimerRef.current = null;
  };

  // Manejo de inicio y cancelación de viaje
  const startGuide = async (tripId: number | null) => {
    const epoch = ++guideStartEpoch.current;
    let version = tracking?.assignedTrip?.version;
    let revision = navigation.state.assignedTripId === tripId ? navigation.state.assignedTripRevision : tracking?.assignedTrip?.revisionDestino;
    if (tripId && selectedDestination) {
      try {
        const response = await api.post<{ version: string; revisionDestino: number }>(`/viajes/${tripId}/destino`, {
          lat: selectedDestination.lat, lng: selectedDestination.lng, nombre: selectedDestination.name.slice(0, 150), revision: revision ?? 0,
        }, { headers: { 'X-Eunice-User': String(user?.idUsuario) } });
        if (epoch !== guideStartEpoch.current) return;
        version = response.data.version; revision = response.data.revisionDestino; tracking?.retry();
      } catch {
        tracking?.retry(); showToast('No se confirmó el destino del viaje. Actualiza la asignación y vuelve a iniciar la guía.', 'error', 'Destino pendiente'); return;
      }
    }
    if (epoch !== guideStartEpoch.current) return;
    navigation.bindTrip(tripId, version, revision);
    if (isPrivacyMode) {
      setShowPrivacyReminderModal(true);
      return;
    }
    setFollowUser(true);
    setIsTripActive(true);
    if (selectedDestination) {
      recordTripStart(selectedDestination);
      streamTelemetryNow(userLocation || undefined, tripId ? selectedDestination : null, Boolean(tripId));
    }
  };
  const handleStartTrip = () => {
    if (!selectedRoute || !userLocation || isCalculatingRoute) return;
    const assigned = tracking?.assignedTrip?.idViaje;
    if (assigned && navigation.state.assignedTripId !== assigned) {
      Alert.alert('¿Cómo usar esta guía?', 'La guía personal no cambia el destino ni finaliza el viaje asignado. El GPS del viaje conserva su configuración de privacidad.', [
        { text: 'Cancelar', style: 'cancel' }, { text: 'Guía personal', onPress: () => startGuide(null) },
        { text: 'Usar para mi viaje', onPress: () => startGuide(assigned) },
      ]);
    } else startGuide(navigation.state.assignedTripId ?? null);
  };

  const handleConfirmActivateFromReminder = async () => {
    setShowPrivacyReminderModal(false);
    await handleActivateGpsAndWork();
    setIsTripActive(true);
    if (selectedDestination) {
      recordTripStart(selectedDestination);
      streamTelemetryNow(userLocation || undefined, navigation.state.assignedTripId ? selectedDestination : null, Boolean(navigation.state.assignedTripId));
    }
  };

  // Redirigir a Waze con o sin ruta establecida
  const handleOpenWazeNavigation = async () => {
    let wazeAppUrl = 'waze://';
    let wazeWebUrl = 'https://www.waze.com';

    if (selectedDestination) {
      const destLat = selectedDestination.lat;
      const destLng = selectedDestination.lng;
      wazeAppUrl = `waze://?ll=${destLat},${destLng}&navigate=yes`;
      wazeWebUrl = `https://www.waze.com/ul?ll=${destLat},${destLng}&navigate=yes`;
    }

    try {
      const canOpen = await Linking.canOpenURL(wazeAppUrl);
      if (canOpen) {
        await Linking.openURL(wazeAppUrl);
      } else {
        await Linking.openURL(wazeWebUrl);
      }
    } catch (err) {
      console.warn('Error abriendo Waze:', err);
      Linking.openURL(wazeWebUrl).catch(() => {});
    }
  };

  const handlePressCancelTrip = () => {
    setShowCancelTripModal(true);
  };

  const handleConfirmCancelTrip = () => {
    setShowCancelTripModal(false);
    clearRouteOnMap();
    streamTelemetryNow(userLocation || undefined, null, false);
    setTimeout(() => {
      handleCenterOnUser();
    }, 150);
  };

  const handleDismissCancelTrip = () => {
    setShowCancelTripModal(false);
  };

  // Centrar en el usuario
  const handleCenterOnUser = async () => {
    setFollowUser(true);
    if (isPilot && userLocation) {
      const position = navigation.state.progress.matched && navigation.state.progress.point
        ? navigation.state.progress.point : userLocation;
      mapRef.current?.followCoordinate({ latitude: position.lat, longitude: position.lng });
      return;
    }
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status === 'granted') {
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (pos && pos.coords) {
          const newLoc = { lat: pos.coords.latitude, lng: pos.coords.longitude };
          setUserLocation(newLoc);
          reverseGeocodeUserLocation(newLoc.lat, newLoc.lng);
          if (mapRef.current) {
            mapRef.current.animateToRegion({
              latitude: newLoc.lat,
              longitude: newLoc.lng,
              latitudeDelta: 0.012,
              longitudeDelta: 0.012,
            }, 800);
          }
          return;
        }
      }
      if (userLocation && mapRef.current) {
        mapRef.current.animateToRegion({
          latitude: userLocation.lat,
          longitude: userLocation.lng,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        }, 800);
      }
    } catch (err) {
      if (userLocation && mapRef.current) {
        mapRef.current.animateToRegion({
          latitude: userLocation.lat,
          longitude: userLocation.lng,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        }, 800);
      }
    }
  };

  // Centrar en autobús específico (Admin)
  const closeFleetModal = () => {
    Keyboard.dismiss();
    setFleetSearchFilter('');
    setShowFleetModal(false);
  };

  const handleFocusBus = (bus: BusData) => {
    closeFleetModal();
    if (mapRef.current) {
      mapRef.current.animateToRegion({
        latitude: bus.latitud,
        longitude: bus.longitud,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      }, 800);
    }
  };

  // Centrar toda la flota (Admin)
  const handleRecenterFleet = () => {
    if (mapRef.current && buses.length > 0) {
      const coords = buses.map(b => ({ latitude: b.latitud, longitude: b.longitud }));
      mapRef.current.fitToCoordinates(coords, {
        edgePadding: { top: 80, right: 80, bottom: 80, left: 80 },
        animated: true,
      });
    }
  };

  // Seleccionar destino y asignar ruta
  const handleSelectDestination = (place: SavedLocation) => {
    Keyboard.dismiss();
    setSelectedDestination(place);
    selectedDestinationRef.current = place;
    setShowPlanModal(false);
    setShowSavedPlacesModal(false);
    setIsPinSelectMode(false);
    setSearchSuggestions([]);
    recordDestinationHistory(place);
    recordTripStart(place);
    drawRouteOnMap(place.lat, place.lng, place.name, userLocation || undefined, true);
  };

  // Confirmar destino desde pin central
  const handleConfirmPinDestination = () => {
    Keyboard.dismiss();
    const lat = mapCenterCoordsRef.current.lat;
    const lng = mapCenterCoordsRef.current.lng;
    const placeName = destinationSearch.trim() || `Destino Seleccionado (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

    const newDest: SavedLocation = {
      id: `custom-${Date.now()}`,
      name: placeName,
      address: `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`,
      lat,
      lng,
      timestamp: Date.now()
    };

    handleSelectDestination(newDest);
  };

  // Matching and progress live at session level, even while another tab is visible.
  const progress = navigation.state.progress;
  const currentNavProjection = isTripActive && progress.point ? {
    isSnappable: progress.matched, snappedCoord: progress.point, segmentBearing: progress.bearing ?? 0,
  } : null;
  const step = isTripActive && selectedRoute ? nextRouteStep(selectedRoute, progress.distanceMeters) : null;
  const currentLaneGuidance = step ? {
    instruction: step.instruction, distanceMeters: step.distanceMeters,
    maneuverIconName: step.type === 'arrive' ? 'flag-checkered'
      : step.type === 'roundabout' || step.type === 'rotary' ? 'rotate-right'
      : step.modifier?.includes('right') ? 'arrow-top-right'
      : step.modifier?.includes('left') ? 'arrow-top-left' : 'arrow-up',
  } : null;
  const effectiveHeading = (isTripActive && currentSpeed < 4 && progress.matched ? progress.bearing : null) ?? validHeading(userHeading)
    ?? (isTripActive && currentSpeed >= 4 && progress.matched ? progress.bearing : null);
  const mapRoutes = useMemo(() => activeRoutesList.map((route, idx) => ({
    id: String(route.id), selected: idx === selectedRouteIdx,
    coordinates: route.coords.map(p => ({ latitude: p[0], longitude: p[1] })),
  })), [activeRoutesList, selectedRouteIdx]);
  useEffect(() => {
    if (active) mapRef.current?.invalidateSize();
  }, [active]);

  return (
    <View style={[styles.container, mapTheme === 'light' && styles.containerLight]}
      onLayout={event => setMapPanelHeight(event.nativeEvent.layout.height)}>
        {/* 🧭 SEGMENTED TOGGLE SUPERIOR: EXCLUSIVO PARA ADMINISTRADOR / SUPERADMINISTRADOR */}
        {!isPilot && (
          <View style={styles.topSegmentedBarContainer}>
            <View style={[styles.topSegmentedBar, mapTheme === 'light' && styles.topSegmentedBarLight]}>
              <TouchableOpacity
                style={[styles.segmentBtn, viewMode === 'map' && styles.segmentBtnActive]}
                onPress={() => setViewMode('map')}
                activeOpacity={0.8}
              >
                <Feather name="navigation" size={13} color={viewMode === 'map' ? '#ffffff' : (mapTheme === 'light' ? '#7d8184' : '#a3a7aa')} />
                <Text style={[styles.segmentBtnText, mapTheme === 'light' && styles.segmentBtnTextLight, viewMode === 'map' && styles.segmentBtnTextActive]}>
                  Mapa GPS
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.segmentBtn, viewMode === 'feed' && styles.segmentBtnActive]}
                onPress={() => setViewMode('feed')}
                activeOpacity={0.8}
              >
                <Feather name="radio" size={13} color={viewMode === 'feed' ? '#ffffff' : (mapTheme === 'light' ? '#7d8184' : '#a3a7aa')} />
                <Text style={[styles.segmentBtnText, mapTheme === 'light' && styles.segmentBtnTextLight, viewMode === 'feed' && styles.segmentBtnTextActive]}>
                  Feed Unidades
                </Text>
              </TouchableOpacity>
            </View>

            {/* 🔽 Botón de Flechita para Ocultar / Mostrar el Panel del Mapa */}
            {viewMode === 'map' && (
              <TouchableOpacity
                style={[styles.collapseArrowBtn, mapTheme === 'light' && styles.collapseArrowBtnLight, isAdminHeaderCollapsed && styles.collapseArrowBtnCollapsed]}
                onPress={() => setIsAdminHeaderCollapsed(!isAdminHeaderCollapsed)}
                activeOpacity={0.7}
              >
                <Feather
                  name={isAdminHeaderCollapsed ? "chevron-down" : "chevron-up"}
                  size={18}
                  color={isAdminHeaderCollapsed ? "#ffffff" : "#ff4f00"}
                />
              </TouchableOpacity>
            )}
          </View>
        )}

        {!isPilot && viewMode === 'feed' ? (
          <TrackingVehiclesFeed
            selectedBusPlaca={selectedFloatingBus?.placaAutobus}
            onSelectBus={(bus) => {
              if (!Number.isFinite(bus.latitud) || !Number.isFinite(bus.longitud)) {
                setSelectedFloatingBus(null);
                setViewMode('map');
                return;
              }
              setSelectedFloatingBus({
                placaAutobus: bus.placaAutobus || bus.placa || 'Sin placa',
                nombrePiloto: bus.nombrePiloto || bus.conductor || 'Sin piloto en línea',
                nombreRuta: bus.nombreRuta || 'Sin ruta asignada',
                velocidadKmh: bus.velocidadKmh ?? 0,
                latitud: bus.latitud!,
                longitud: bus.longitud!,
                isTripActive: true,
              });
              setViewMode('map');
            }}
            onOpenMap={() => setViewMode('map')}
          />
        ) : (
          <>
            {/* 1. CABECERA SUPERIOR CONDICIONAL SEGÚN ROL */}
            {!isPilot ? (
              /* 👑 VISTA DE SUPERVISIÓN: ADMINISTRADOR / SUPERADMINISTRADOR */
              !isAdminHeaderCollapsed ? (
                <View style={[styles.adminHeaderBar, mapTheme === 'light' && styles.adminHeaderBarLight]}>
                  <View style={styles.adminHeaderTopRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.adminHeaderTitle, mapTheme === 'light' && styles.adminHeaderTitleLight]}>
                        Mapa de Monitoreo en Vivo
                      </Text>
                      <Text style={styles.adminHeaderCoordsText}>
                        GPS Activo: {userLocation ? `${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}` : `${DEFAULT_CENTER.lat.toFixed(4)}, ${DEFAULT_CENTER.lng.toFixed(4)}`}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.adminFleetBtn}
                      onPress={() => setShowFleetModal(true)}
                      activeOpacity={0.8}
                    >
                      <MaterialCommunityIcons name="bus" size={14} color="#ff4f00" style={{ marginRight: 4 }} />
                      <Text style={styles.adminFleetBtnText} numberOfLines={2}>
                        {realFleetBuses.length === 0 ? 'Sin ubicación reciente' : `${realFleetBuses.length} ${realFleetBuses.length === 1 ? 'unidad con señal' : 'unidades con señal'}`}
                      </Text>
                      <Feather name="chevron-down" size={12} color="#a3a7aa" style={{ marginLeft: 4 }} />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.adminHeaderActionsRow}>
                    <TouchableOpacity
                      style={[styles.adminActionPillBtn, mapTheme === 'light' && styles.adminActionPillBtnLight]}
                      onPress={handleCenterOnUser}
                    >
                      <Feather name="crosshair" size={13} color="#0d0d0d" style={{ marginRight: 4 }} />
                      <Text style={[styles.adminActionPillBtnText, mapTheme === 'light' && styles.adminActionPillBtnTextLight]}>Mi Ubicación GPS</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.adminActionPillBtn, mapTheme === 'light' && styles.adminActionPillBtnLight]}
                      onPress={handleRecenterFleet}
                    >
                      <Feather name="maximize-2" size={13} color="#0d0d0d" style={{ marginRight: 4 }} />
                      <Text style={[styles.adminActionPillBtnText, mapTheme === 'light' && styles.adminActionPillBtnTextLight]}>Centrar Flota</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.adminCollapseMiniBtn, mapTheme === 'light' && styles.adminCollapseMiniBtnLight]}
                      onPress={() => setIsAdminHeaderCollapsed(true)}
                      activeOpacity={0.7}
                    >
                      <Feather name="chevron-up" size={16} color={mapTheme === 'light' ? '#7d8184' : '#a3a7aa'} />
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null
            ) : (
              /* Pilot toolbar occupies real layout space; it never covers map controls. */
              !isPinSelectMode && (
                <ScrollView style={{ flexGrow: 0, maxHeight: Math.max(72, mapPanelHeight * .42) }} keyboardShouldPersistTaps="handled">
                <View style={[styles.pilotToolbar, mapTheme === 'light' && styles.pilotToolbarLight]}>
                  <View style={styles.pilotToolbarRow}>
                    {selectedDestination ? (
                      <View style={styles.pilotToolbarCopy}>
                        <Text style={[styles.pilotToolbarTitle, mapTheme === 'light' && styles.pilotToolbarTitleLight]}>
                          {isPrivacyMode ? 'GPS pausado · ruta conservada'
                            : isCalculatingRoute ? 'Calculando ruta…'
                            : currentLaneGuidance ? `En ${currentLaneGuidance.distanceMeters >= 1000
                              ? (currentLaneGuidance.distanceMeters / 1000).toFixed(1) + ' km'
                              : currentLaneGuidance.distanceMeters + ' m'}`
                            : selectedDestination.name}
                        </Text>
                        <Text style={[styles.pilotToolbarSubtitle, mapTheme === 'light' && styles.pilotToolbarSubtitleLight]}>
                          {isPrivacyMode ? 'Reanuda el GPS desde la barra superior.'
                            : currentLaneGuidance?.instruction ?? (routeInfo
                              ? `${routeInfo.distanceKm.toFixed(1)} km · ${formatDuration(routeInfo.durationMin)} estimados`
                              : 'Espera una posición GPS para calcular el recorrido.')}
                        </Text>
                      </View>
                    ) : (
                      <TouchableOpacity accessibilityRole="button" accessibilityLabel="Buscar destino"
                        style={styles.pilotSearchButton} onPress={() => setShowPlanModal(true)}>
                        <Feather name="search" size={20} color="#0d0d0d" />
                        <View style={styles.pilotToolbarCopy}>
                          <Text style={[styles.pilotToolbarTitle, mapTheme === 'light' && styles.pilotToolbarTitleLight]}>Buscar destino</Text>
                          <Text style={[styles.pilotToolbarSubtitle, mapTheme === 'light' && styles.pilotToolbarSubtitleLight]} numberOfLines={2}>{isPrivacyMode ? 'GPS pausado por privacidad' : originInputText}</Text>
                        </View>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Opciones del mapa"
                      accessibilityState={{ expanded: showMapOptions }} style={styles.pilotOptionsButton}
                      onPress={() => setShowMapOptions(value => !value)}>
                      <Feather name="more-horizontal" size={22} color={mapTheme === 'light' ? '#0d0d0d' : '#f2f3f3'} />
                    </TouchableOpacity>
                  </View>
                  {!isTripActive && activeRoutesList.length > 1 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.pilotRouteChoices}>
                      {activeRoutesList.map((route, index) => (
                        <TouchableOpacity key={route.id} accessibilityRole="button"
                          accessibilityState={{ selected: index === selectedRouteIdx }} style={styles.pilotTextButton}
                          onPress={() => setSelectedRouteIdx(index)}>
                          <Text style={[styles.pilotActionText, mapTheme === 'light' && styles.pilotActionTextLight, index === selectedRouteIdx && { textDecorationLine: 'underline' }]}>
                            Ruta {index + 1} · {route.distKm.toFixed(1)} km · {formatDuration(route.durationMin)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}
                  {selectedDestination && (
                    <View style={styles.pilotRouteActions}>
                      {isTripActive ? (
                        <>
                          <Text style={[styles.pilotRemaining, mapTheme === 'light' && styles.pilotToolbarSubtitleLight]}>
                            {routeInfo ? `${routeInfo.distanceKm.toFixed(1)} km · ${formatDuration(routeInfo.durationMin)} estimados` : selectedDestination.name}
                          </Text>
                          <TouchableOpacity accessibilityRole="button" style={styles.pilotTextButton} onPress={handlePressCancelTrip}>
                            <Text style={[styles.pilotStopText, mapTheme === 'light' && styles.pilotStopTextLight]}>Detener</Text>
                          </TouchableOpacity>
                        </>
                      ) : (
                        <>
                          {tracking?.assignedTrip && selectedRoute && <TouchableOpacity accessibilityRole="button"
                            style={styles.pilotTextButton} onPress={openServerRouteModal}><Text style={[styles.pilotActionText, mapTheme === 'light' && styles.pilotActionTextLight]}>Guardar</Text></TouchableOpacity>}
                          <TouchableOpacity accessibilityRole="button" style={styles.pilotTextButton} onPress={clearRouteOnMap}>
                            <Text style={[styles.pilotActionText, mapTheme === 'light' && styles.pilotActionTextLight]}>Cancelar</Text>
                          </TouchableOpacity>
                          <TouchableOpacity accessibilityRole="button" accessibilityState={{ disabled: !selectedRoute || isCalculatingRoute }}
                            style={[styles.pilotStartButton, (!selectedRoute || isCalculatingRoute) && { opacity: .45 }]}
                            disabled={!selectedRoute || isCalculatingRoute} onPress={handleStartTrip}>
                            <Text style={styles.pilotStartText}>Iniciar</Text>
                          </TouchableOpacity>
                        </>
                      )}
                    </View>
                  )}
                  {navigation.state.error && (
                    <View accessibilityRole="alert" style={styles.pilotErrorRow}>
                      <Text style={[styles.pilotToolbarSubtitle, mapTheme === 'light' && styles.pilotToolbarSubtitleLight, { flex: 1 }]}>{navigation.state.error}</Text>
                      <TouchableOpacity accessibilityRole="button" style={styles.pilotTextButton}
                        disabled={isPrivacyMode || isCalculatingRoute}
                        onPress={() => selectedDestination && void drawRouteOnMap(selectedDestination.lat, selectedDestination.lng, selectedDestination.name, userLocation ?? undefined, !isTripActive)}>
                        <Text style={[styles.pilotActionText, mapTheme === 'light' && styles.pilotActionTextLight]}>Reintentar</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                  {!isPrivacyMode && progress.offRouteCount >= 3 && (
                    <Text accessibilityLiveRegion="polite" style={[styles.pilotWarningText, mapTheme === 'light' && styles.pilotWarningTextLight]}>
                      {isCalculatingRoute ? 'Fuera de la ruta · recalculando…' : 'Fuera de la ruta · buscando un recorrido válido'}
                    </Text>
                  )}
                  {showMapOptions && (
                    <View style={styles.pilotRouteActions}>
                      <TouchableOpacity accessibilityRole="button" style={styles.pilotTextButton} onPress={handleOpenWazeNavigation}>
                        <Text style={[styles.pilotActionText, mapTheme === 'light' && styles.pilotActionTextLight]}>Abrir Waze</Text>
                      </TouchableOpacity>
                      <TouchableOpacity accessibilityRole="button" style={styles.pilotTextButton} onPress={() => { setShowPlanModal(true); setShowMapOptions(false); }}>
                        <Text style={[styles.pilotActionText, mapTheme === 'light' && styles.pilotActionTextLight]}>Cambiar destino</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
                </ScrollView>
              )
            )}

            {/* 2. MAPA LEAFLET COMPARTIDO CON LA EXPERIENCIA WEB, SIN CLAVE NATIVA */}
            <View style={styles.mapCard}>
              <LeafletNativeMap
                onUserGesture={() => setFollowUser(false)}
                ref={mapRef}
                style={styles.mapView}
                theme={mapTheme}
                initialRegion={{
                  latitude: navigation.state.camera?.latitude ?? userLocation?.lat ?? DEFAULT_CENTER.lat,
                  longitude: navigation.state.camera?.longitude ?? userLocation?.lng ?? DEFAULT_CENTER.lng,
                  latitudeDelta: navigation.state.camera?.latitudeDelta ?? 0.012,
                  longitudeDelta: navigation.state.camera?.longitudeDelta ?? 0.012,
                }}
                userMarker={!isPrivacyMode && userLocation ? {
                  latitude: isTripActive && currentNavProjection?.isSnappable
                    ? currentNavProjection.snappedCoord.lat
                    : userLocation.lat,
                  longitude: isTripActive && currentNavProjection?.isSnappable
                    ? currentNavProjection.snappedCoord.lng
                    : userLocation.lng,
                  title: isPilot ? (isTripActive ? 'En navegación' : 'Punto de salida') : 'Mi ubicación',
                  description: userAddress || `${userLocation.lat.toFixed(4)}, ${userLocation.lng.toFixed(4)}`,
                  heading: effectiveHeading,
                  navigating: isTripActive,
                  following: active && followUser && (isPilot || isTripActive) && !isPrivacyMode && !isPinSelectMode && tracking?.locationFresh !== false,
                  routeId: isTripActive && progress.matched ? String(selectedRoute?.id) : undefined,
                  progressMeters: progress.distanceMeters,
                  accuracyMeters: progress.matched ? undefined : tracking?.accuracy ?? undefined,
                } : undefined}
                buses={!isPilot ? realFleetBuses.map((bus) => ({
                  id: bus.placaAutobus,
                  latitude: bus.latitud,
                  longitude: bus.longitud,
                  plate: bus.placaAutobus,
                  driver: bus.nombrePiloto || 'Piloto asignado',
                  route: bus.nombreRuta || 'Ruta principal',
                  speedKmh: bus.velocidadKmh,
                  heading: bus.heading,
                  activeTrip: bus.isTripActive,
                })) : []}
                destination={selectedDestination ? {
                  latitude: selectedDestination.lat,
                  longitude: selectedDestination.lng,
                  title: selectedDestination.name,
                  description: selectedDestination.address,
                } : undefined}
                routes={mapRoutes}
                onBusPress={(plate) => {
                  const bus = realFleetBuses.find((item) => item.placaAutobus === plate);
                  if (bus) setSelectedFloatingBus(bus);
                }}
                onRegionChangeComplete={(region) => {
                  mapCenterCoordsRef.current = { lat: region.latitude, lng: region.longitude };
                  if (active) navigation.setCamera(region);
                }}
              />

              {/* TARJETA FLOTANTE DETALLE RÁPIDO EXACTA A LA WEB APP */}
              {selectedFloatingBus && (
                <View style={styles.floatingSaaSQuickCard}>
                  <View style={styles.quickCardTopRow}>
                    <View style={styles.quickCardAvatar}>
                      <Text style={styles.quickCardAvatarInitial}>
                        {selectedFloatingBus.nombrePiloto?.charAt(0) || 'S'}
                      </Text>
                    </View>

                    <View style={styles.quickCardMetaCol}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        <Text style={styles.quickCardNameText} numberOfLines={1}>
                          {selectedFloatingBus.nombrePiloto || 'Super Administrador del Sistema'}
                        </Text>
                        <View style={styles.quickCardPilotRoleBadge}>
                          <Text style={styles.quickCardPilotRoleText}>Piloto</Text>
                        </View>
                      </View>
                      <Text style={styles.quickCardRouteText} numberOfLines={1}>
                        Ruta: {selectedFloatingBus.nombreRuta || 'Ruta Principal'} • Autobús: {selectedFloatingBus.placaAutobus}
                      </Text>
                      <Text style={styles.quickCardSpeedText}>
                        Velocidad: {selectedFloatingBus.velocidadKmh || 0} km/h
                      </Text>
                    </View>

                    <TouchableOpacity
                      style={styles.quickCardCloseBtn}
                      onPress={() => setSelectedFloatingBus(null)}
                      activeOpacity={0.7}
                    >
                      <Feather name="x" size={16} color="#a3a7aa" />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.quickCardBottomRow}>
                    <View style={styles.quickCardStatusPillLive}>
                      <Feather name="radio" size={11} color="#1f9d55" style={{ marginRight: 4 }} />
                      <Text style={styles.quickCardStatusTextLive}>En Rastreo</Text>
                    </View>

                    <TouchableOpacity
                      style={styles.quickCardTraceRouteBtn}
                      onPress={() => {
                        const dLat = selectedFloatingBus.latitud;
                        const dLng = selectedFloatingBus.longitud;
                        handleSelectDestination({ id: `bus-${selectedFloatingBus.placaAutobus}`, lat: dLat, lng: dLng,
                          name: selectedFloatingBus.nombreRuta || `Ruta ${selectedFloatingBus.placaAutobus}`, address: '', timestamp: Date.now() });
                      }}
                      activeOpacity={0.85}
                    >
                      <Feather name="navigation" size={14} color="#ffffff" style={{ marginRight: 6 }} />
                      <Text style={styles.quickCardTraceRouteText}>Trazar Recorrido</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              )}

                  {/* 🎯 PIN FLOTANTE CENTRAL EN MODO 'FIJA TU DESTINO' */}
                  {isPinSelectMode && (
                    <View style={styles.centerPinContainer} pointerEvents="none">
                      <View style={styles.targetPin}>
                        <View style={styles.targetPinInnerSquare} />
                      </View>
                      <View style={styles.pinVerticalStick} />
                      <View style={styles.pinBlueDotBase} />
                    </View>
                  )}



                  {/* ⚡ CIRCULITO DE VELOCIDAD EN VIVO (ABAJO DEL BOTÓN DE DESACTIVAR UBICACIÓN) */}
                  {isPilot && !isPinSelectMode && (
                    <View style={styles.floatingSpeedometerContainer} pointerEvents="none">
                      <View style={[
                        styles.floatingSpeedometerOuter,
                        currentSpeed > 80 && styles.floatingSpeedometerDanger,
                        currentSpeed > 50 && currentSpeed <= 80 && styles.floatingSpeedometerWarning
                      ]}>
                        <View style={styles.floatingSpeedometerInner}>
                          <Text style={styles.speedometerValueText}>{isPrivacyMode || !userLocation || tracking?.locationFresh === false ? '—' : currentSpeed.toFixed(0)}</Text>
                          <Text style={styles.speedometerUnitText}>km/h</Text>
                        </View>
                      </View>
                    </View>
                  )}

                  {(isPilot || isAdminHeaderCollapsed) && !isPinSelectMode && (
                    <TouchableOpacity accessibilityRole="button" accessibilityLabel="Centrar mapa en mi ubicación"
                      disabled={isPrivacyMode}
                      style={[styles.floatingGpsCenterBtn, mapTheme === 'light' && styles.floatingGpsCenterBtnLight,
                        isPrivacyMode && { opacity: .45 }]} onPress={handleCenterOnUser}>
                      <Feather name="crosshair" size={23} color={mapTheme === 'light' ? '#0d0d0d' : '#f2f3f3'} />
                    </TouchableOpacity>
                  )}
                </View>

                {/* 3. BARRA INFERIOR DE CONFIRMACIÓN EN MODO 'FIJAR PIN EN EL MAPA' */}
                {isPinSelectMode && (
                  <View style={[styles.bottomPinConfirmContainer, mapTheme === 'light' && styles.bottomPinConfirmContainerLight]}>
                    <View style={styles.pinAddressPreviewRow}>
                      <View style={styles.pinIconSmall}>
                        <Feather
                          name={isAddingLocationToSaved ? "bookmark" : "map-pin"}
                          size={15}
                          color={isAddingLocationToSaved ? "#f59e0b" : "#0d0d0d"}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.pinConfirmTitle, mapTheme === 'light' && styles.pinConfirmTitleLight]} numberOfLines={1}>
                          {isAddingLocationToSaved ? 'Guardar Nueva Ubicación' : (destinationSearch.trim() || 'Punto fijado en el mapa')}
                        </Text>
                        <Text style={[styles.pinConfirmSubtitle, mapTheme === 'light' && styles.pinConfirmSubtitleLight]} numberOfLines={1}>
                          {isAddingLocationToSaved
                            ? 'Mueve el mapa para posicionar el pin y escribe el nombre'
                            : 'Mueve el mapa para ajustar la posición exacta'}
                        </Text>
                      </View>
                    </View>

                    {isAddingLocationToSaved && (
                      <TextInput
                        style={[styles.savedLocationNameInput, mapTheme === 'light' && styles.savedLocationNameInputLight]}
                        placeholder="Nombre del lugar (Ej: Taller Central, Parada Norte)..."
                        placeholderTextColor={mapTheme === 'light' ? '#71717a' : '#a3a7aa'}
                        value={customPinName}
                        onChangeText={setCustomPinName}
                        autoFocus={true}
                      />
                    )}

                    <View style={styles.pinConfirmButtonsRow}>
                      <TouchableOpacity
                        style={[styles.pinCancelBtn, mapTheme === 'light' && styles.pinCancelBtnLight]}
                        onPress={() => {
                          setIsPinSelectMode(false);
                          setIsAddingLocationToSaved(false);
                          setCustomPinName('');
                        }}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.pinCancelBtnText, mapTheme === 'light' && styles.pinCancelBtnTextLight]}>Cancelar</Text>
                      </TouchableOpacity>

                      {isAddingLocationToSaved ? (
                        <TouchableOpacity
                          style={[styles.pinConfirmBtn, { backgroundColor: '#eab308' }]}
                          onPress={handleSaveCurrentPinLocation}
                          activeOpacity={0.8}
                        >
                          <Text style={[styles.pinConfirmBtnText, { color: '#000000', fontFamily: fonts.extrabold }]}>⭐ Guardar Ubicación</Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          style={styles.pinConfirmBtn}
                          onPress={handleConfirmPinDestination}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.pinConfirmBtnText}>Fijar este Destino</Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                )}
              </>
            )}

        {/* 4. MODAL PRINCIPAL: PLANIFICA TU VIAJE (ROBUSTO Y SIN BLOQUEOS) */}
        <PlanTripModal
          active={active}
          companyRoutes={companyRoutes}
          destinationSearch={destinationSearch}
          handleDestinationSearchChange={handleDestinationSearchChange}
          handleSelectDestination={handleSelectDestination}
          isPilot={isPilot}
          isSearchingPlaces={isSearchingPlaces}
          locationHistory={locationHistory}
          mapTheme={mapTheme}
          originInputText={originInputText}
          savedFavorites={savedFavorites}
          searchSuggestions={searchSuggestions}
          setIsPinSelectMode={setIsPinSelectMode}
          setShowPlanModal={setShowPlanModal}
          setShowSavedPlacesModal={setShowSavedPlacesModal}
          showPlanModal={showPlanModal}
        />

        {/* MODAL EXCLUSIVO: UBICACIONES GUARDADAS / FAVORITOS */}
        <SavedPlacesModal
          active={active}
          handleDeleteSavedLocation={handleDeleteSavedLocation}
          handleSelectDestination={handleSelectDestination}
          mapTheme={mapTheme}
          recentStartedTrips={recentStartedTrips}
          savedFavorites={savedFavorites}
          setIsAddingLocationToSaved={setIsAddingLocationToSaved}
          setIsPinSelectMode={setIsPinSelectMode}
          setShowPlanModal={setShowPlanModal}
          setShowSavedPlacesModal={setShowSavedPlacesModal}
          showSavedPlacesModal={showSavedPlacesModal}
          userLocation={userLocation}
        />

        <Modal visible={active && showServerRouteModal} transparent={true} animationType="fade" onRequestClose={() => setShowServerRouteModal(false)}>
          <KeyboardAvoidingView style={styles.serverRouteModalOverlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
              <View style={[styles.serverRouteModalCard, mapTheme === 'light' && styles.serverRouteModalCardLight]}>
                <View style={styles.serverRouteModalHeader}>
                  <View style={styles.serverRouteModalIcon}>
                    <Feather name="bookmark" size={20} color="#0d0d0d" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.serverRouteModalEyebrow, mapTheme === 'light' && styles.serverRouteModalEyebrowLight]}>RUTA FRECUENTE</Text>
                    <Text style={[styles.serverRouteModalTitle, mapTheme === 'light' && styles.serverRouteModalTitleLight]}>Guardar recorrido</Text>
                  </View>
                  <TouchableOpacity onPress={() => setShowServerRouteModal(false)} style={styles.serverRouteModalClose} disabled={savingServerRoute}>
                    <Feather name="x" size={18} color={mapTheme === 'light' ? '#7d8184' : '#cbd5e1'} />
                  </TouchableOpacity>
                </View>

                <View style={[styles.serverRoutePathCard, mapTheme === 'light' && styles.serverRoutePathCardLight]}>
                  <View style={styles.serverRoutePathRow}>
                    <View style={styles.serverRouteOriginDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.serverRoutePathLabel}>DESDE</Text>
                      <Text style={[styles.serverRoutePathValue, mapTheme === 'light' && styles.serverRoutePathValueLight]} numberOfLines={2}>{userAddress || 'Ubicación actual'}</Text>
                    </View>
                  </View>
                  <View style={styles.serverRoutePathLine} />
                  <View style={styles.serverRoutePathRow}>
                    <View style={styles.serverRouteDestinationDot} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.serverRoutePathLabel}>HASTA</Text>
                      <Text style={[styles.serverRoutePathValue, mapTheme === 'light' && styles.serverRoutePathValueLight]} numberOfLines={2}>{selectedDestination?.name}</Text>
                    </View>
                  </View>
                </View>

                <Text style={[styles.serverRouteInputLabel, mapTheme === 'light' && styles.serverRouteInputLabelLight]}>Nombre de la ruta</Text>
                <TextInput
                  value={serverRouteName}
                  onChangeText={setServerRouteName}
                  maxLength={100}
                  autoFocus
                  placeholder="Ej. Terminal - Centro"
                  placeholderTextColor="#7d8184"
                  style={[styles.serverRouteInput, mapTheme === 'light' && styles.serverRouteInputLight]}
                />
                {serverRouteError && <Text style={styles.serverRouteErrorText}>{serverRouteError}</Text>}

                <View style={styles.serverRouteModalActions}>
                  <TouchableOpacity style={[styles.serverRouteCancelBtn, mapTheme === 'light' && styles.serverRouteCancelBtnLight]} onPress={() => setShowServerRouteModal(false)} disabled={savingServerRoute}>
                    <Text style={[styles.serverRouteCancelBtnText, mapTheme === 'light' && styles.serverRouteCancelBtnTextLight]}>Cancelar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.serverRouteSaveBtn, (savingServerRoute || serverRouteName.trim().length < 2) && styles.serverRouteSaveBtnDisabled]}
                    onPress={() => void saveServerRoute()}
                    disabled={savingServerRoute || serverRouteName.trim().length < 2}
                  >
                    {savingServerRoute ? <ActivityIndicator size="small" color="#ffffff" /> : <Feather name="save" size={14} color="#ffffff" />}
                    <Text style={styles.serverRouteSaveBtnText}>{savingServerRoute ? 'Guardando…' : 'Guardar ruta'}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </Modal>

        {/* 5. MODAL PARA DETENER SOLO LA NAVEGACIÓN; EL VIAJE SIGUE ACTIVO */}
        <StopNavigationModal
          active={active}
          colors={colors}
          handleConfirmCancelTrip={handleConfirmCancelTrip}
          handleDismissCancelTrip={handleDismissCancelTrip}
          showCancelTripModal={showCancelTripModal}
          tracking={tracking}
        />

        {/* 5.1 MODAL DE LLEGADA A DESTINO: ¿DESEAS TERMINAR EL VIAJE? */}
        <ArrivalModal
          active={active}
          finishingTrip={finishingTrip}
          handleCancelArrivalModal={handleCancelArrivalModal}
          handleFinishTripFromArrivalModal={handleFinishTripFromArrivalModal}
          isPrivacyMode={isPrivacyMode}
          mapTheme={mapTheme}
          navigation={navigation}
          selectedDestination={selectedDestination}
          showArrivalModal={showArrivalModal}
          tracking={tracking}
        />

        {/* 6. MODAL DE FLOTA COMPLETA (ADMINISTRADOR) */}
        <FleetModal
          active={active}
          closeFleetModal={closeFleetModal}
          filteredBuses={filteredBuses}
          fleetSearchFilter={fleetSearchFilter}
          handleFocusBus={handleFocusBus}
          insets={insets}
          mapTheme={mapTheme}
          realFleetBuses={realFleetBuses}
          setFleetSearchFilter={setFleetSearchFilter}
          showFleetModal={showFleetModal}
          viewportHeight={viewportHeight}
        />

        {/* 7. MODAL DE RECORDATORIO: ACTIVAR UBICACIÓN PARA SALIR A RUTA */}
        <PrivacyReminderModal
          active={active}
          handleConfirmActivateFromReminder={handleConfirmActivateFromReminder}
          mapTheme={mapTheme}
          setShowPrivacyReminderModal={setShowPrivacyReminderModal}
          showPrivacyReminderModal={showPrivacyReminderModal}
        />
    </View>
  );
};
