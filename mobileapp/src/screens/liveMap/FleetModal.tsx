import { KeyboardAvoidingView, Modal, Platform, ScrollView, Text, TextInput, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { SafeAreaView, type EdgeInsets } from 'react-native-safe-area-context';
import { styles } from './styles';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { type FleetBus } from '../../utils/fleetTelemetry';
import React from 'react';
import type { BusData } from '../LiveMapScreen';

export interface FleetModalProps {
  active: boolean;
  closeFleetModal: () => void;
  filteredBuses: FleetBus[];
  fleetSearchFilter: string;
  handleFocusBus: (bus: BusData) => void;
  insets: EdgeInsets;
  mapTheme: 'dark' | 'light';
  realFleetBuses: FleetBus[];
  setFleetSearchFilter: React.Dispatch<React.SetStateAction<string>>;
  showFleetModal: boolean;
  viewportHeight: number;
}

export const FleetModal: React.FC<FleetModalProps> = ({
  active,
  closeFleetModal,
  filteredBuses,
  fleetSearchFilter,
  handleFocusBus,
  insets,
  mapTheme,
  realFleetBuses,
  setFleetSearchFilter,
  showFleetModal,
  viewportHeight,
}) => {
  return (
    <Modal
      visible={active && showFleetModal}
      transparent={true}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={closeFleetModal}
    >
      <SafeAreaView style={styles.fleetModalOverlay} edges={['left', 'right']}>
        <TouchableWithoutFeedback onPress={closeFleetModal} accessibilityRole="button" accessibilityLabel="Cerrar flota">
          <View style={styles.fleetModalDismissArea} />
        </TouchableWithoutFeedback>

        <KeyboardAvoidingView
          style={styles.fleetModalKeyboardArea}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          pointerEvents="box-none"
        >
          <View style={[
            styles.fleetModalCard,
            mapTheme === 'light' && styles.fleetModalCardLight,
            {
              maxHeight: Math.min(viewportHeight - insets.top - 12, 620),
              paddingBottom: Math.max(18, insets.bottom + 12),
            },
          ]}>
            <View style={[styles.fleetModalHandle, mapTheme === 'light' && styles.fleetModalHandleLight]} />

            <View style={styles.fleetModalHeader}>
              <View style={[styles.fleetModalHeaderIcon, mapTheme === 'light' && styles.fleetModalHeaderIconLight]}>
                <MaterialCommunityIcons name="bus" size={20} color="#0d0d0d" />
              </View>
              <View style={styles.fleetModalHeaderCopy}>
                <Text numberOfLines={1} style={[styles.fleetModalTitle, mapTheme === 'light' && styles.fleetModalTitleLight]}>
                  Autobuses en ruta
                </Text>
                <Text numberOfLines={1} style={[styles.fleetModalSubtitle, mapTheme === 'light' && styles.fleetModalSubtitleLight]}>
                  {realFleetBuses.length === 0
                    ? 'No hay unidades transmitiendo'
                    : `${realFleetBuses.length} ${realFleetBuses.length === 1 ? 'unidad activa' : 'unidades activas'}`}
                </Text>
              </View>
              <View style={[styles.fleetModalCountBadge, mapTheme === 'light' && styles.fleetModalCountBadgeLight]}>
                <Text style={styles.fleetModalCountText}>{realFleetBuses.length}</Text>
              </View>
              <TouchableOpacity
                onPress={closeFleetModal}
                style={[styles.fleetModalCloseButton, mapTheme === 'light' && styles.fleetModalCloseButtonLight]}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel="Cerrar flota"
              >
                <Feather name="x" size={20} color={mapTheme === 'light' ? '#333638' : '#ffffff'} />
              </TouchableOpacity>
            </View>

            {realFleetBuses.length > 0 ? (
              <>
                <View style={[styles.fleetSearchBox, mapTheme === 'light' && styles.fleetSearchBoxLight]}>
                  <Feather name="search" size={17} color={mapTheme === 'light' ? '#7d8184' : '#a3a7aa'} />
                  <TextInput
                    style={[styles.fleetSearchInput, mapTheme === 'light' && styles.fleetSearchInputLight]}
                    placeholder="Buscar placa, piloto o ruta"
                    placeholderTextColor={mapTheme === 'light' ? '#7d8184' : '#a3a7aa'}
                    value={fleetSearchFilter}
                    onChangeText={setFleetSearchFilter}
                    returnKeyType="search"
                  />
                  {fleetSearchFilter.length > 0 ? (
                    <TouchableOpacity
                      onPress={() => setFleetSearchFilter('')}
                      style={styles.fleetSearchClearButton}
                      accessibilityRole="button"
                      accessibilityLabel="Limpiar búsqueda"
                    >
                      <Feather name="x" size={15} color={mapTheme === 'light' ? '#7d8184' : '#a3a7aa'} />
                    </TouchableOpacity>
                  ) : null}
                </View>

                {filteredBuses.length === 0 ? (
                  <View style={[styles.fleetEmptyState, styles.fleetSearchEmptyState, mapTheme === 'light' && styles.fleetEmptyStateLight]}>
                    <View style={[styles.fleetEmptyIcon, mapTheme === 'light' && styles.fleetEmptyIconLight]}>
                      <Feather name="search" size={23} color="#0d0d0d" />
                    </View>
                    <Text style={[styles.fleetEmptyTitle, mapTheme === 'light' && styles.fleetEmptyTitleLight]}>
                      No encontramos coincidencias
                    </Text>
                    <Text style={[styles.fleetEmptyMessage, mapTheme === 'light' && styles.fleetEmptyMessageLight]}>
                      Prueba con otra placa, nombre de piloto o ruta.
                    </Text>
                  </View>
                ) : (
                  <>
                    <ScrollView
                      style={[styles.fleetModalList, { maxHeight: Math.min(viewportHeight * 0.48, 420) }]}
                      contentContainerStyle={styles.fleetModalListContent}
                      showsVerticalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                    >
                      {filteredBuses.map((bus) => {
                        const spdColor = bus.velocidadKmh > 80 ? '#ef4444' : (bus.velocidadKmh > 50 ? '#f59e0b' : '#1f9d55');
                        return (
                          <TouchableOpacity
                            key={bus.placaAutobus}
                            style={[styles.fleetBusItemCard, mapTheme === 'light' && styles.fleetBusItemCardLight]}
                            onPress={() => handleFocusBus(bus)}
                            activeOpacity={0.78}
                          >
                            <View style={[styles.fleetBusItemIcon, mapTheme === 'light' && styles.fleetBusItemIconLight]}>
                              <MaterialCommunityIcons name="bus" size={20} color="#0d0d0d" />
                            </View>
                            <View style={styles.fleetBusItemCopy}>
                              <Text numberOfLines={1} style={[styles.fleetBusItemPlate, mapTheme === 'light' && styles.fleetBusItemPlateLight]}>
                                {bus.placaAutobus}
                              </Text>
                              <Text numberOfLines={1} style={[styles.fleetBusItemPilot, mapTheme === 'light' && styles.fleetBusItemPilotLight]}>
                                {bus.nombrePiloto || 'Sin piloto identificado'}
                              </Text>
                              <Text numberOfLines={1} style={[styles.fleetBusItemRoute, mapTheme === 'light' && styles.fleetBusItemRouteLight]}>
                                {bus.nombreRuta || 'Sin ruta asignada'}
                              </Text>
                            </View>
                            <View style={styles.fleetBusItemAside}>
                              <View style={[styles.fleetBusItemSpeedBadge, { backgroundColor: spdColor }]}>
                                <Text style={styles.fleetBusItemSpeedText}>{Math.max(0, Math.round(bus.velocidadKmh || 0))} km/h</Text>
                              </View>
                              <Feather name="chevron-right" size={18} color={mapTheme === 'light' ? '#a3a7aa' : '#7d8184'} />
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                    <Text style={[styles.fleetModalHint, mapTheme === 'light' && styles.fleetModalHintLight]}>
                      Toca una unidad para centrarla en el mapa
                    </Text>
                  </>
                )}
              </>
            ) : (
              <View style={[styles.fleetEmptyState, mapTheme === 'light' && styles.fleetEmptyStateLight]}>
                <View style={[styles.fleetEmptyIcon, mapTheme === 'light' && styles.fleetEmptyIconLight]}>
                  <MaterialCommunityIcons name="bus-stop" size={28} color="#0d0d0d" />
                </View>
                <Text style={[styles.fleetEmptyTitle, mapTheme === 'light' && styles.fleetEmptyTitleLight]}>
                  Sin ubicaciones recientes
                </Text>
                <Text style={[styles.fleetEmptyMessage, mapTheme === 'light' && styles.fleetEmptyMessageLight]}>
                  Cuando un piloto inicie su recorrido, la unidad aparecerá aquí en tiempo real.
                </Text>
              </View>
            )}
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
};
