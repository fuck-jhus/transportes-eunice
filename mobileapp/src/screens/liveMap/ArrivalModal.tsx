import { Modal, Text, TouchableOpacity, View } from 'react-native';
import { DialogViewport } from '../../components/MobileUI';
import { styles } from './styles';
import { Feather } from '@expo/vector-icons';
import { type NavigationPlace, type NavigationRoute } from '../../types/navigation';
import { type MobileTrackingSnapshot } from '../../types/telemetry';
import React from 'react';
import type { NavigationSessionHandle } from '../../hooks/useNavigationSession';

export interface ArrivalModalProps {
  active: boolean;
  finishingTrip: boolean;
  handleCancelArrivalModal: () => void;
  handleFinishTripFromArrivalModal: () => Promise<void>;
  isPrivacyMode: boolean;
  mapTheme: 'dark' | 'light';
  navigation: NavigationSessionHandle;
  selectedDestination: NavigationPlace | null;
  showArrivalModal: boolean;
  tracking: MobileTrackingSnapshot | undefined;
}

export const ArrivalModal: React.FC<ArrivalModalProps> = ({
  active,
  finishingTrip,
  handleCancelArrivalModal,
  handleFinishTripFromArrivalModal,
  isPrivacyMode,
  mapTheme,
  navigation,
  selectedDestination,
  showArrivalModal,
  tracking,
}) => {
  return (
    <Modal visible={active && !isPrivacyMode && showArrivalModal} transparent={true} animationType="fade" onRequestClose={() => !finishingTrip && handleCancelArrivalModal()}>
      <DialogViewport>
        <View style={[styles.arrivalModalCard, mapTheme === 'light' && styles.arrivalModalCardLight]}>
          <View style={styles.arrivalIconCircle}>
            <Feather name="check-circle" size={30} color="#1f9d55" />
          </View>

          <Text style={[styles.arrivalModalTitle, mapTheme === 'light' && styles.arrivalModalTitleLight]}>
            ¡Has llegado a tu destino!
          </Text>

          <Text style={[styles.arrivalModalQuestion, mapTheme === 'light' && styles.arrivalModalQuestionLight]}>
            {tracking?.assignedTrip ? '¿Deseas finalizar el viaje asignado?' : '¿Deseas terminar la guía local?'}
          </Text>

          {selectedDestination && (
            <View style={[styles.arrivalDestinationCard, mapTheme === 'light' && styles.arrivalDestinationCardLight]}>
              <View style={styles.arrivalPinSquare}>
                <Feather name="map-pin" size={16} color="#3b82f6" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.arrivalDestinationName, mapTheme === 'light' && styles.arrivalDestinationNameLight]} numberOfLines={1}>
                  {selectedDestination.name}
                </Text>
                <Text style={[styles.arrivalDestinationAddress, mapTheme === 'light' && styles.arrivalDestinationAddressLight]} numberOfLines={1}>
                  {selectedDestination.address}
                </Text>
              </View>
            </View>
          )}

          <Text style={[styles.arrivalModalHint, mapTheme === 'light' && styles.arrivalModalHintLight]}>
            Si cancelas por error, este aviso volverá a aparecer en 30 segundos mientras permanezcas en el destino.
          </Text>

          <View style={styles.arrivalModalButtonsRow}>
            <TouchableOpacity
              style={[styles.arrivalCancelBtn, mapTheme === 'light' && styles.arrivalCancelBtnLight]}
              onPress={handleCancelArrivalModal}
              activeOpacity={0.8}
            >
              <Text style={[styles.arrivalCancelBtnText, mapTheme === 'light' && styles.arrivalCancelBtnTextLight]}>
                Cancelar
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.arrivalFinishBtn}
              onPress={() => void handleFinishTripFromArrivalModal()}
              disabled={finishingTrip}
              activeOpacity={0.85}
            >
              <Feather name="check" size={15} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.arrivalFinishBtnText}>
                {finishingTrip ? 'Finalizando...' : tracking?.assignedTrip && navigation.state.assignedTripId === tracking.assignedTrip.idViaje ? 'Finalizar viaje asignado' : 'Terminar guía personal'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </DialogViewport>
    </Modal>
  );
};
