import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { type AppColors, useAppTheme } from '../theme/AppTheme';
import { fonts } from '../theme/fonts';

type FeatherName = React.ComponentProps<typeof Feather>['name'];

export interface GuideStep {
  icon: FeatherName;
  title: string;
  body: string;
  /** Sección de la app a la que lleva el botón «Ver ahora». */
  tab?: string;
  tip?: string;
}

const pilotSteps = (name: string): GuideStep[] => [
  { icon: 'smile', title: `Hola, ${name}`, body: 'Esta app le dice a la central dónde va tu bus mientras manejas. Te mostramos lo básico en un minuto.' },
  { icon: 'activity', title: 'Mi viaje', tab: 'telemetry', body: 'Aquí ves la unidad y la ruta que te asignó la central, y tu velocidad en grande.', tip: 'Si pasas de 80 km/h la velocidad se pone roja y suena una alerta.' },
  { icon: 'pause', title: 'Pausar ubicación', tab: 'telemetry', body: 'El botón naranja pausa o reanuda tu ubicación. Úsalo solo en descansos: en pausa, la central y los pasajeros no te ven.' },
  { icon: 'navigation', title: 'Mapa', tab: 'map', body: 'Busca tu destino, mira la ruta y el tiempo de llegada. La central también puede fijarte el destino.' },
  { icon: 'smartphone', title: 'Ubicación «siempre»', body: 'Para seguir compartiendo con el teléfono bloqueado, permite la ubicación «siempre» cuando la app lo pida o en Ajustes.' },
  { icon: 'flag', title: 'Al llegar', tab: 'telemetry', body: 'Toca «Llegué» en Mi viaje para terminar el recorrido. Así se cierra el seguimiento de los pasajeros.' },
  { icon: 'message-square', title: 'Hablar con la central', tab: 'chat', body: 'En «Más › Chat» escribes a la central y ves sus avisos.', tip: 'No escribas mientras manejas: detente primero.' },
];

const operationsSteps = (name: string, isAdmin: boolean): GuideStep[] => [
  { icon: 'smile', title: `Hola, ${name}`, body: 'Desde aquí sigues a toda la flota en vivo. Te mostramos dónde está cada cosa.' },
  { icon: 'navigation', title: 'Monitoreo', tab: 'map', body: 'El mapa muestra cada bus que está en ruta. Toca uno para ver piloto, velocidad y destino.' },
  { icon: 'bar-chart-2', title: 'Alertas', tab: 'alerts', body: 'Excesos de velocidad, frenados y giros bruscos, ordenados por mes y por piloto.' },
  { icon: 'clipboard', title: 'Viajes', tab: 'trips', body: 'Con «Despachar» eliges piloto, unidad y ruta. El piloto lo ve al instante en su app.' },
  { icon: 'truck', title: 'Autobuses y rutas', tab: 'buses', body: 'En «Más» están la flota y las rutas. Cada autobús tiene su código QR para que los pasajeros sigan el viaje.' },
  ...(isAdmin ? [{ icon: 'users' as FeatherName, title: 'Personal', tab: 'users', body: 'Crea las cuentas de pilotos y supervisores, y activa o desactiva su acceso.' }] : []),
  { icon: 'message-square', title: 'Chat', tab: 'chat', body: 'Canal general con todos los pilotos, mensajes privados y las consultas de los pasajeros.' },
];

export const guideStepsFor = (role: string | undefined, fullName: string): GuideStep[] => {
  const name = fullName.trim().split(/\s+/)[0] || 'equipo';
  if (role === 'Piloto') return pilotSteps(name);
  return operationsSteps(name, role === 'Administrador' || role === 'SuperAdministrador');
};

interface OnboardingGuideProps {
  visible: boolean;
  steps: GuideStep[];
  onClose: () => void;
  onOpenTab?: (tab: string) => void;
}

export const OnboardingGuide: React.FC<OnboardingGuideProps> = ({ visible, steps, onClose, onOpenTab }) => {
  const { colors } = useAppTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const styles = useMemo(() => createStyles(colors, width >= 700), [colors, width]);
  const [index, setIndex] = useState(0);

  useEffect(() => { if (visible) setIndex(0); }, [visible]);

  const step = steps[Math.min(index, steps.length - 1)];
  if (!step) return null;
  const last = index >= steps.length - 1;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.layer}>
        <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar guía" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 16) + 8 }]} accessibilityViewIsModal>
          <View style={styles.topRow}>
            <Text style={styles.counter}>Paso {index + 1} de {steps.length}</Text>
            <Pressable accessibilityRole="button" onPress={onClose} style={styles.skip}>
              <Text style={styles.skipText}>{last ? 'Cerrar' : 'Omitir'}</Text>
            </Pressable>
          </View>

          <View style={styles.progress}>
            {steps.map((_, i) => (
              <View key={i} style={[styles.progressBar, i <= index && styles.progressBarOn]} />
            ))}
          </View>

          <ScrollView style={styles.body} contentContainerStyle={{ gap: 12 }} showsVerticalScrollIndicator={false}>
            <View style={styles.icon}><Feather name={step.icon} size={26} color={colors.onHighlight} /></View>
            <Text style={styles.title}>{step.title}</Text>
            <Text style={styles.text}>{step.body}</Text>
            {step.tip ? (
              <View style={styles.tip}>
                <Feather name="info" size={16} color={colors.ink} />
                <Text style={styles.tipText}>{step.tip}</Text>
              </View>
            ) : null}
            {step.tab && onOpenTab ? (
              <Pressable accessibilityRole="button" style={styles.link} onPress={() => { onOpenTab(step.tab as string); }}>
                <Text style={styles.linkText}>Ver esta sección</Text>
                <Feather name="arrow-up-right" size={16} color={colors.ink} />
              </Pressable>
            ) : null}
          </ScrollView>

          <View style={styles.actions}>
            {index > 0 ? (
              <Pressable accessibilityRole="button" style={[styles.button, styles.secondary]} onPress={() => setIndex(i => Math.max(0, i - 1))}>
                <Text style={styles.secondaryText}>Atrás</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" style={[styles.button, styles.primary]} onPress={() => (last ? onClose() : setIndex(i => i + 1))}>
              <Text style={styles.primaryText}>{last ? 'Empezar' : 'Siguiente'}</Text>
              <Feather name={last ? 'check' : 'arrow-right'} size={18} color={colors.onHighlight} />
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const createStyles = (colors: AppColors, wide: boolean) => StyleSheet.create({
  layer: { flex: 1, justifyContent: wide ? 'center' : 'flex-end', alignItems: 'center' },
  backdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: colors.scrim },
  sheet: {
    width: '100%', maxWidth: 480, maxHeight: '86%', backgroundColor: colors.surface, paddingHorizontal: 22, paddingTop: 18,
    borderTopLeftRadius: 28, borderTopRightRadius: 28, borderBottomLeftRadius: wide ? 28 : 0, borderBottomRightRadius: wide ? 28 : 0,
  },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  counter: { color: colors.muted, fontSize: 13, fontFamily: fonts.mono },
  skip: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  skipText: { color: colors.muted, fontSize: 14, fontFamily: fonts.semibold },
  progress: { flexDirection: 'row', gap: 5, marginTop: 4, marginBottom: 22 },
  progressBar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.line },
  progressBarOn: { backgroundColor: colors.highlight },
  body: { flexGrow: 0 },
  icon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.highlight },
  title: { color: colors.ink, fontSize: 28, lineHeight: 32, fontFamily: fonts.extrabold, letterSpacing: -0.8, marginTop: 6 },
  text: { color: colors.muted, fontSize: 16, lineHeight: 24, fontFamily: fonts.regular },
  tip: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 16, backgroundColor: colors.surfaceSoft },
  tipText: { flex: 1, color: colors.ink, fontSize: 14, lineHeight: 20, fontFamily: fonts.medium },
  link: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 },
  linkText: { color: colors.ink, fontSize: 14.5, fontFamily: fonts.semibold, textDecorationLine: 'underline' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 22 },
  button: { minHeight: 56, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 18 },
  primary: { flex: 1, backgroundColor: colors.highlight },
  primaryText: { color: colors.onHighlight, fontSize: 16, fontFamily: fonts.bold },
  secondary: { backgroundColor: colors.surfaceSoft },
  secondaryText: { color: colors.ink, fontSize: 15, fontFamily: fonts.semibold },
});
