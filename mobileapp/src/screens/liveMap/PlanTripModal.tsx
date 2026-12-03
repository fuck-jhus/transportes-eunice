import { ActivityIndicator, Keyboard, KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from './styles';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { type CompanyRoute } from '../../services/companyRoutes';
import { type NavigationPlace } from '../../types/navigation';
import React from 'react';
import type { SavedLocation } from '../LiveMapScreen';

export interface PlanTripModalProps {
  active: boolean;
  companyRoutes: CompanyRoute[];
  destinationSearch: string;
  handleDestinationSearchChange: (text: string) => void;
  handleSelectDestination: (place: SavedLocation) => void;
  isPilot: boolean;
  isSearchingPlaces: boolean;
  locationHistory: NavigationPlace[];
  mapTheme: 'dark' | 'light';
  originInputText: string;
  savedFavorites: NavigationPlace[];
  searchSuggestions: NavigationPlace[];
  setIsPinSelectMode: React.Dispatch<React.SetStateAction<boolean>>;
  setShowPlanModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowSavedPlacesModal: React.Dispatch<React.SetStateAction<boolean>>;
  showPlanModal: boolean;
}

export const PlanTripModal: React.FC<PlanTripModalProps> = ({
  active,
  companyRoutes,
  destinationSearch,
  handleDestinationSearchChange,
  handleSelectDestination,
  isPilot,
  isSearchingPlaces,
  locationHistory,
  mapTheme,
  originInputText,
  savedFavorites,
  searchSuggestions,
  setIsPinSelectMode,
  setShowPlanModal,
  setShowSavedPlacesModal,
  showPlanModal,
}) => {
  return (
    <Modal visible={active && showPlanModal} animationType="slide" transparent={true} onRequestClose={() => setShowPlanModal(false)}>
      <SafeAreaView style={styles.planModalOverlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1, justifyContent: 'flex-end' }}
        >
          {/* Tocar el fondo superior translúcido oculta el teclado */}
          <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            <View style={{ flex: 1 }} />
          </TouchableWithoutFeedback>

          <View style={[styles.planModalCard, mapTheme === 'light' && styles.planModalCardLight]}>
            {/* Tocar cabecera, tirador o títulos del panel oculta el teclado */}
            <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
              <View>
                {/* Tirador visual superior */}
                <View style={styles.modalDragIndicatorWrapper}>
                  <View style={[styles.modalDragIndicator, mapTheme === 'light' && styles.modalDragIndicatorLight]} />
                </View>
                
                {/* Banner Superior en Vivo del Destino Ingresado (Para Piloto) */}
                {isPilot && destinationSearch.trim().length > 0 && (
                  <View style={styles.pilotLiveInputBanner}>
                    <View style={styles.pilotLiveInputBadge}>
                      <View style={styles.pilotLiveInputDot} />
                      <Text style={styles.pilotLiveInputBadgeText}>ENTRADA EN VIVO</Text>
                    </View>
                    <Text style={styles.pilotLiveInputText} numberOfLines={1}>
                      Destino actual: "{destinationSearch.trim()}"
                    </Text>
                  </View>
                )}

                <View style={styles.planModalHeader}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={styles.planModalHeaderIconSquare}>
                      <Feather name="navigation" size={16} color="#0d0d0d" />
                    </View>
                    <Text style={[styles.planModalTitle, mapTheme === 'light' && styles.planModalTitleLight]}>
                      Planifica tu viaje
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setShowPlanModal(false)} style={styles.closeModalCircleBtn} activeOpacity={0.7}>
                    <Feather name="x" size={16} color={mapTheme === 'light' ? '#7d8184' : '#a3a7aa'} />
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>

            {/* Caja Dinámica de Salida (En Vivo) y Destino */}
            <View style={[styles.routeInputsBox, mapTheme === 'light' && styles.routeInputsBoxLight]}>
              <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
                <View style={styles.inputWithDotRow}>
                  <View style={styles.originBlueDot} />
                  <TextInput
                    style={[styles.originTextInput, mapTheme === 'light' && styles.originTextInputLight]}
                    value={originInputText.replace(/^📍\s*/, '')}
                    editable={false}
                  />
                </View>
              </TouchableWithoutFeedback>

              <View style={styles.verticalInputConnector} />

              <View style={styles.inputWithDotRow}>
                <View style={styles.destPurpleSquare} />
                <TextInput
                  style={[styles.destTextInput, mapTheme === 'light' && styles.destTextInputLight]}
                  placeholder="Busca una ruta, destino o dirección..."
                  placeholderTextColor={mapTheme === 'light' ? '#71717a' : '#7d8184'}
                  value={destinationSearch}
                  onChangeText={handleDestinationSearchChange}
                  autoFocus={true}
                  returnKeyType="search"
                  onSubmitEditing={Keyboard.dismiss}
                />
                {destinationSearch.length > 0 && (
                  <TouchableOpacity onPress={() => handleDestinationSearchChange('')} style={styles.clearSearchInputBtn}>
                    <Feather name="x" size={14} color="#a3a7aa" />
                  </TouchableOpacity>
                )}
              </View>
            </View>

            {/* Botón rápido: Fijar en el mapa */}
            <TouchableOpacity
              style={[styles.fixOnMapQuickBtn, mapTheme === 'light' && styles.fixOnMapQuickBtnLight]}
              onPress={() => {
                setShowPlanModal(false);
                setIsPinSelectMode(true);
              }}
              activeOpacity={0.8}
            >
              <View style={styles.fixOnMapIconBox}>
                <Feather name="crosshair" size={16} color="#0d0d0d" />
              </View>
              <Text style={[styles.fixOnMapQuickText, mapTheme === 'light' && styles.fixOnMapQuickTextLight]}>
                Fijar ubicación personalizada en el mapa
              </Text>
              <Feather name="chevron-right" size={15} color="#7d8184" style={{ marginLeft: 'auto' }} />
            </TouchableOpacity>

            {/* Botón rápido: Ubicaciones Guardadas */}
            <TouchableOpacity
              style={[styles.savedLocationsQuickBtn, mapTheme === 'light' && styles.savedLocationsQuickBtnLight]}
              onPress={() => {
                setShowPlanModal(false);
                setShowSavedPlacesModal(true);
              }}
              activeOpacity={0.85}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                <View style={[styles.savedIconCircle, mapTheme === 'light' && styles.savedIconCircleLight]}>
                  <Feather name="bookmark" size={16} color="#f59e0b" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.savedLocationsQuickTitle, mapTheme === 'light' && styles.savedLocationsQuickTitleLight]}>
                    Ubicaciones Guardadas ({savedFavorites.length})
                  </Text>
                  <Text style={[styles.savedLocationsQuickSub, mapTheme === 'light' && styles.savedLocationsQuickSubLight]} numberOfLines={1}>
                    Tus paradas, terminales y puntos frecuentes
                  </Text>
                </View>
              </View>
              <Feather name="chevron-right" size={16} color="#0d0d0d" />
            </TouchableOpacity>

            {/* Contenido del Modal: Rutas Top, Coincidencias de Búsqueda o Historial */}
            <ScrollView
              style={styles.placesScrollView}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              onScrollBeginDrag={Keyboard.dismiss}
              showsVerticalScrollIndicator={false}
            >
              {isSearchingPlaces ? (
                <View style={styles.searchingBox}>
                  <ActivityIndicator size="small" color="#0d0d0d" />
                  <Text style={styles.searchingText}>Buscando rutas y direcciones...</Text>
                </View>
              ) : searchSuggestions.length > 0 ? (
                <View style={{ gap: 8 }}>
                  <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
                    <View>
                      <Text style={[styles.sectionTitle, mapTheme === 'light' && styles.sectionTitleLight]}>
                        Ubicaciones y Rutas Encontradas
                      </Text>
                    </View>
                  </TouchableWithoutFeedback>
                  {searchSuggestions.map((place) => (
                    <TouchableOpacity
                      key={place.id}
                      style={[
                        styles.suggestionItemRow,
                        place.isPredefinedRoute && styles.suggestionItemRouteHighlight,
                        mapTheme === 'light' && styles.suggestionItemRowLight
                      ]}
                      onPress={() => handleSelectDestination(place)}
                      activeOpacity={0.75}
                    >
                      <View style={[styles.placeIconSquare, place.isPredefinedRoute && styles.placeIconSquareRoute, mapTheme === 'light' && styles.placeIconSquareLight]}>
                        {place.isPredefinedRoute ? (
                          <MaterialCommunityIcons name="bus" size={18} color="#ff4f00" />
                        ) : (
                          <Feather name="map-pin" size={16} color="#3b82f6" />
                        )}
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                          <Text style={[styles.suggestionName, mapTheme === 'light' && styles.suggestionNameLight, { flex: 1 }]} numberOfLines={1}>
                            {place.name}
                          </Text>
                          {place.distanceKm !== undefined && (
                            <View style={styles.placeDistanceBadge}>
                              <Text style={styles.placeDistanceBadgeText}>
                                {place.distanceKm < 1 ? `${Math.round(place.distanceKm * 1000)} m` : `${place.distanceKm} km`}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Text style={[styles.suggestionAddress, mapTheme === 'light' && styles.suggestionAddressLight]} numberOfLines={1}>
                          {place.placeType ? `${place.placeType} • ` : ''}{place.address}
                        </Text>
                      </View>
                      <Feather name="chevron-right" size={16} color="#0d0d0d" />
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <View>
                  {/* SECCIÓN: RUTAS REGISTRADAS DE LA EMPRESA */}
                  {companyRoutes.length > 0 && (
                  <View style={styles.topRoutesSection}>
                    <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
                      <View style={styles.topRoutesSectionHeader}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <MaterialCommunityIcons name="bus" size={14} color="#0d0d0d" />
                          <Text style={styles.topRoutesSectionTitle}>Rutas de la empresa</Text>
                        </View>
                        <View style={styles.topRoutesBadge}>
                          <Text style={styles.topRoutesBadgeText}>{companyRoutes.length} {companyRoutes.length === 1 ? 'ruta' : 'rutas'}</Text>
                        </View>
                      </View>
                    </TouchableWithoutFeedback>

                    <View style={styles.topRoutesList}>
                      {companyRoutes.slice(0, 4).map((route) => (
                        <TouchableOpacity
                          key={route.id}
                          style={[styles.topRouteCard, mapTheme === 'light' && styles.topRouteCardLight]}
                          onPress={() => handleSelectDestination({
                            id: route.id,
                            name: route.name,
                            address: `${route.originName} → ${route.destName}`,
                            lat: route.destLat,
                            lng: route.destLng,
                            distanceKm: route.straightKm,
                            isPredefinedRoute: true,
                            timestamp: Date.now(),
                          })}
                          activeOpacity={0.75}
                        >
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.topRouteCardName, mapTheme === 'light' && styles.topRouteCardNameLight]} numberOfLines={1}>
                              {route.name}
                            </Text>
                            <View style={styles.topRouteMetricsRow}>
                              <View style={styles.metricPill}>
                                <Feather name="map-pin" size={10} color="#a3a7aa" style={{ marginRight: 3 }} />
                                <Text style={styles.topRouteMetricItem} numberOfLines={1}>{route.destName}</Text>
                              </View>
                              {route.straightKm !== undefined && (
                                <View style={styles.metricPill}>
                                  <Feather name="navigation" size={10} color="#60a5fa" style={{ marginRight: 3 }} />
                                  <Text style={styles.topRouteMetricItem}>≈ {route.straightKm} km</Text>
                                </View>
                              )}
                            </View>
                          </View>
                          <Feather name="chevron-right" size={16} color="#0d0d0d" />
                        </TouchableOpacity>
                      ))}
                    </View>
                  </View>
                  )}

                  {/* Lugares Recientes */}
                  {locationHistory.length > 0 && (
                    <View style={styles.historySection}>
                      <Text style={[styles.sectionTitle, mapTheme === 'light' && styles.sectionTitleLight]}>
                        Búsquedas Recientes
                      </Text>
                      {locationHistory.map((item) => (
                        <TouchableOpacity
                          key={item.id}
                          style={[styles.suggestionItemRow, mapTheme === 'light' && styles.suggestionItemRowLight]}
                          onPress={() => handleSelectDestination(item)}
                          activeOpacity={0.75}
                        >
                          <View style={[styles.placeIconSquare, mapTheme === 'light' && styles.placeIconSquareLight]}>
                            <Feather name="clock" size={15} color="#a3a7aa" />
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={[styles.suggestionName, mapTheme === 'light' && styles.suggestionNameLight]} numberOfLines={1}>
                              {item.name}
                            </Text>
                            <Text style={[styles.suggestionAddress, mapTheme === 'light' && styles.suggestionAddressLight]} numberOfLines={1}>
                              {item.address}
                            </Text>
                          </View>
                          <Feather name="chevron-right" size={14} color="#7d8184" />
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};
