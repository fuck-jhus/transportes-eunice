import { Modal, Text, TouchableOpacity, View } from 'react-native';
import { DialogViewport } from '../../components/MobileUI';
import { styles } from './styles';
import { Feather } from '@expo/vector-icons';
import { type MobileTrackingSnapshot } from '../../types/telemetry';
import React from 'react';
import type { AppColors } from '../../theme/AppTheme';

export interface StopNavigationModalProps {
  active: boolean;
  colors: AppColors;
  handleConfirmCancelTrip: () => void;
  handleDismissCancelTrip: () => void;
  showCancelTripModal: boolean;
  tracking: MobileTrackingSnapshot | undefined;
}

export const StopNavigationModal: React.FC<StopNavigationModalProps> = ({
  active,
  colors,
  handleConfirmCancelTrip,
  handleDismissCancelTrip,
  showCancelTripModal,
  tracking,
}) => {
  return (
    <Modal visible={active && showCancelTripModal} transparent={true} animationType="fade" onRequestClose={handleDismissCancelTrip}>
      <DialogViewport>
        <View style={[styles.cancelTripModalCard, { backgroundColor: colors.surface, borderColor: colors.line }]}>
          <View style={styles.cancelTripIconCircle}>
            <Feather name="alert-octagon" size={26} color="#ef4444" />
          </View>
          <Text style={[styles.cancelTripModalTitle, { color: colors.ink }]}>¿Detener la guía de navegación?</Text>
          <Text style={[styles.cancelTripModalDescription, { color: colors.muted }]}>
            {tracking?.assignedTrip ? 'Se ocultará la guía. Tu viaje asignado seguirá compartiendo ubicación hasta que lo finalices en Telemetría.' : 'Se ocultará la guía local. Tu ubicación no se está compartiendo con despacho.'}
          </Text>
          <View style={styles.cancelTripModalButtonsRow}>
            <TouchableOpacity
              style={[styles.cancelTripModalKeepBtn, { backgroundColor: colors.surfaceSoft }]}
              onPress={handleDismissCancelTrip}
              activeOpacity={0.8}
            >
              <Text style={[styles.cancelTripModalKeepBtnText, { color: colors.ink }]}>Seguir navegando</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.cancelTripModalConfirmBtn}
              onPress={handleConfirmCancelTrip}
              activeOpacity={0.8}
            >
              <Text style={styles.cancelTripModalConfirmBtnText}>Detener guía</Text>
            </TouchableOpacity>
          </View>
        </View>
      </DialogViewport>
    </Modal>
  );
};
