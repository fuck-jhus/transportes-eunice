import { Modal, Text, TouchableOpacity, View } from 'react-native';
import { DialogViewport } from '../../components/MobileUI';
import { styles } from './styles';
import { Feather } from '@expo/vector-icons';
import React from 'react';

export interface PrivacyReminderModalProps {
  active: boolean;
  handleConfirmActivateFromReminder: () => Promise<void>;
  mapTheme: 'dark' | 'light';
  setShowPrivacyReminderModal: React.Dispatch<React.SetStateAction<boolean>>;
  showPrivacyReminderModal: boolean;
}

export const PrivacyReminderModal: React.FC<PrivacyReminderModalProps> = ({
  active,
  handleConfirmActivateFromReminder,
  mapTheme,
  setShowPrivacyReminderModal,
  showPrivacyReminderModal,
}) => {
  return (
    <Modal visible={active && showPrivacyReminderModal} transparent={true} animationType="fade" onRequestClose={() => setShowPrivacyReminderModal(false)}>
      <DialogViewport>
        <View style={[styles.reminderModalCard, mapTheme === 'light' && styles.reminderModalCardLight]}>
          <View style={styles.reminderIconCircle}>
            <Feather name="shield" size={30} color="#f59e0b" />
          </View>
          <Text style={[styles.reminderTitle, mapTheme === 'light' && styles.reminderTitleLight]}>
            Ubicación en Modo Privacidad
          </Text>
          <Text style={[styles.reminderDescription, mapTheme === 'light' && styles.reminderDescriptionLight]}>
            Tu GPS se encuentra desconectado para proteger tu privacidad. Para calcular la ruta y registrar tu viaje en tiempo real, necesitas activar tu ubicación laboral.
          </Text>
          <View style={styles.reminderButtonsCol}>
            <TouchableOpacity
              style={styles.reminderActivateBtn}
              onPress={handleConfirmActivateFromReminder}
              activeOpacity={0.85}
            >
              <Feather name="play" size={14} color="#ffffff" style={{ marginRight: 6 }} />
              <Text style={styles.reminderActivateBtnText}>Activar GPS e iniciar navegación</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.reminderDismissBtn, mapTheme === 'light' && styles.reminderDismissBtnLight]}
              onPress={() => setShowPrivacyReminderModal(false)}
              activeOpacity={0.8}
            >
              <Text style={[styles.reminderDismissBtnText, mapTheme === 'light' && styles.reminderDismissBtnTextLight]}>
                Continuar en Privado / Cancelar
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </DialogViewport>
    </Modal>
  );
};
