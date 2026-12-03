import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from './styles';
import { Feather } from '@expo/vector-icons';
import { DEFAULT_CENTER, formatRelativeTime, getDistanceKm } from './geo';
import { type NavigationPlace } from '../../types/navigation';
import React from 'react';
import type { SavedLocation } from '../LiveMapScreen';
import { fonts } from '../../theme/fonts';

export interface SavedPlacesModalProps {
  active: boolean;
  handleDeleteSavedLocation: (id: string) => Promise<void>;
  handleSelectDestination: (place: SavedLocation) => void;
  mapTheme: 'dark' | 'light';
  recentStartedTrips: NavigationPlace[];
  savedFavorites: NavigationPlace[];
  setIsAddingLocationToSaved: React.Dispatch<React.SetStateAction<boolean>>;
  setIsPinSelectMode: React.Dispatch<React.SetStateAction<boolean>>;
  setShowPlanModal: React.Dispatch<React.SetStateAction<boolean>>;
  setShowSavedPlacesModal: React.Dispatch<React.SetStateAction<boolean>>;
  showSavedPlacesModal: boolean;
  userLocation: { lat: number; lng: number; } | null;
}

export const SavedPlacesModal: React.FC<SavedPlacesModalProps> = ({
  active,
  handleDeleteSavedLocation,
  handleSelectDestination,
  mapTheme,
  recentStartedTrips,
  savedFavorites,
  setIsAddingLocationToSaved,
  setIsPinSelectMode,
  setShowPlanModal,
  setShowSavedPlacesModal,
  showSavedPlacesModal,
  userLocation,
}) => {
  return (
    <Modal visible={active && showSavedPlacesModal} animationType="slide" transparent={true} onRequestClose={() => setShowSavedPlacesModal(false)}>
      <SafeAreaView style={styles.planModalOverlay}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1, justifyContent: 'flex-end' }}
        >
          <View style={[styles.planModalCard, mapTheme === 'light' && styles.planModalCardLight]}>
            <View style={styles.planModalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.savedIconCircle, mapTheme === 'light' && styles.savedIconCircleLight]}>
                  <Feather name="bookmark" size={18} color="#f59e0b" />
                </View>
                <View>
                  <Text style={[styles.planModalTitle, mapTheme === 'light' && styles.planModalTitleLight]}>
                    Ubicaciones Guardadas
                  </Text>
                  <Text style={{ color: '#71717a', fontFamily: fonts.regular, fontSize: 12, marginTop: 1 }}>
                    Puntos frecuentes y paradas personalizadas
                  </Text>
                </View>
              </View>
              <TouchableOpacity onPress={() => setShowSavedPlacesModal(false)} style={styles.closeModalCircleBtn} activeOpacity={0.7}>
                <Feather name="x" size={16} color={mapTheme === 'light' ? '#7d8184' : '#a3a7aa'} />
              </TouchableOpacity>
            </View>

            {/* Botón Destacado: Agregar Ubicación Nueva en el Mapa */}
            <TouchableOpacity
              style={[styles.addNewSavedPlaceBtn, mapTheme === 'light' && styles.addNewSavedPlaceBtnLight]}
              onPress={() => {
                setShowSavedPlacesModal(false);
                setShowPlanModal(false);
                setIsAddingLocationToSaved(true);
                setIsPinSelectMode(true);
              }}
              activeOpacity={0.85}
            >
              <View style={styles.addNewPlacePlusCircle}>
                <Feather name="plus" size={16} color="#ffffff" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.addNewPlaceTitle}>Agregar ubicación nueva</Text>
                <Text style={styles.addNewPlaceSub}>Toca aquí para elegir el punto exacto en el mapa</Text>
              </View>
              <Feather name="chevron-right" size={16} color="#0d0d0d" />
            </TouchableOpacity>

            {/* Lista de Ubicaciones Guardadas */}
            <ScrollView style={{ maxHeight: 380, marginTop: 12 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              {/* SECCIÓN PRINCIPAL: TODAS LAS UBICACIONES GUARDADAS */}
              <View style={{ marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                  <Feather name="bookmark" size={14} color="#f59e0b" />
                  <Text style={[styles.sectionTitle, mapTheme === 'light' && styles.sectionTitleLight]}>
                    Ubicaciones Guardadas ({savedFavorites.length})
                  </Text>
                </View>

                {savedFavorites.length === 0 ? (
                  <View style={styles.emptySavedPlacesBox}>
                    <Feather name="map-pin" size={28} color="#7d8184" style={{ marginBottom: 8 }} />
                    <Text style={[styles.emptySavedPlacesText, mapTheme === 'light' && styles.emptySavedPlacesTextLight]}>
                      Aún no tienes ubicaciones guardadas
                    </Text>
                    <Text style={styles.emptySavedPlacesSub}>
                      Presiona "Agregar ubicación nueva" para marcar tus puntos en el mapa.
                    </Text>
                  </View>
                ) : (
                  <View style={{ gap: 8 }}>
                    {savedFavorites.map((fav) => {
                      const userLat = userLocation?.lat || DEFAULT_CENTER.lat;
                      const userLng = userLocation?.lng || DEFAULT_CENTER.lng;
                      const dist = getDistanceKm(userLat, userLng, fav.lat, fav.lng);

                      return (
                        <View
                          key={fav.id}
                          style={[styles.savedPlaceCardItem, mapTheme === 'light' && styles.savedPlaceCardItemLight]}
                        >
                          <TouchableOpacity
                            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }}
                            onPress={() => handleSelectDestination(fav)}
                            activeOpacity={0.75}
                          >
                            <View style={[styles.savedPlaceIconBox, mapTheme === 'light' && styles.savedPlaceIconBoxLight]}>
                              <Feather name="bookmark" size={16} color="#f59e0b" />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.savedPlaceNameText, mapTheme === 'light' && styles.savedPlaceNameTextLight]} numberOfLines={1}>
                                {fav.name}
                              </Text>
                              <Text style={[styles.savedPlaceAddressText, mapTheme === 'light' && styles.savedPlaceAddressTextLight]} numberOfLines={1}>
                                {fav.address}
                              </Text>
                              <Text style={styles.savedPlaceDistText}>
                                {dist < 1 ? `${Math.round(dist * 1000)} m` : `${dist} km`} de tu posición
                              </Text>
                            </View>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={styles.deleteSavedPlaceBtn}
                            onPress={() => handleDeleteSavedLocation(fav.id)}
                            activeOpacity={0.7}
                          >
                            <Feather name="trash-2" size={13} color="#ef4444" />
                          </TouchableOpacity>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* SECCIÓN SECUNDARIA: ÚLTIMOS VIAJES INICIADOS */}
              {recentStartedTrips.length > 0 && (
                <View style={{ marginBottom: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <Feather name="clock" size={14} color="#3b82f6" />
                      <Text style={[styles.sectionTitle, mapTheme === 'light' && styles.sectionTitleLight]}>
                        Últimos Viajes Iniciados ({recentStartedTrips.length} en 7 días)
                      </Text>
                    </View>
                    <View style={styles.topRoutesBadge}>
                      <Text style={styles.topRoutesBadgeText}>Últimos 7 días</Text>
                    </View>
                  </View>
                  <View style={{ gap: 6 }}>
                    {recentStartedTrips.slice(0, 3).map((trip, idx) => (
                      <TouchableOpacity
                        key={`modal-recent-${trip.id || idx}`}
                        style={[styles.savedPlaceCardItem, { borderColor: '#3b82f6', backgroundColor: 'rgba(59, 130, 246, 0.08)' }]}
                        onPress={() => handleSelectDestination(trip)}
                        activeOpacity={0.75}
                      >
                        <View style={[styles.savedPlaceIconBox, { backgroundColor: '#1d4ed8' }]}>
                          <Feather name="navigation" size={15} color="#ffffff" />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.savedPlaceNameText, mapTheme === 'light' && styles.savedPlaceNameTextLight]} numberOfLines={1}>
                            {trip.name}
                          </Text>
                          <Text style={[styles.savedPlaceAddressText, mapTheme === 'light' && styles.savedPlaceAddressTextLight]} numberOfLines={1}>
                            {trip.address}
                          </Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 }}>
                            <Feather name="clock" size={10} color="#60a5fa" />
                            <Text style={{ color: '#60a5fa', fontSize: 10, fontFamily: fonts.bold }}>
                              {formatRelativeTime(trip.timestamp || Date.now())}
                            </Text>
                          </View>
                        </View>
                        <View style={[styles.quickStartTripMiniBtn, { backgroundColor: '#2563eb' }]}>
                          <Text style={styles.quickStartTripMiniBtnText}>Trazar</Text>
                          <Feather name="arrow-right" size={11} color="#ffffff" />
                        </View>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};
