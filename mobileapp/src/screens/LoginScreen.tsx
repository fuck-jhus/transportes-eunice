import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  findNodeHandle,
  useWindowDimensions,
} from 'react-native';
import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import type { LayoutChangeEvent } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { type AppColors, useAppTheme } from '../theme/AppTheme';
import { fonts } from '../theme/fonts';

export const LoginScreen: React.FC = () => {
  const { login } = useAuth();
  const { colors, isDark, toggleTheme } = useAppTheme();
  const { showToast } = useToast();
  const { width } = useWindowDimensions();
  const isWide = width >= 820;
  const isCompact = width < 390;
  const styles = useMemo(() => createStyles(colors, isWide, isCompact), [colors, isWide, isCompact]);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [heroSize, setHeroSize] = useState({ width: 0, height: 0 });
  const [copyHeight, setCopyHeight] = useState(0);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(16)).current;
  const scrollRef = useRef<ScrollView>(null);
  const usernameInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);

  const revealInput = (input: TextInput | null) => {
    setTimeout(() => {
      const inputHandle = input ? findNodeHandle(input) : null;
      if (inputHandle) {
        scrollRef.current?.scrollResponderScrollNativeHandleToKeyboard(inputHandle, 24, true);
      }
    }, 120);
  };

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 360, useNativeDriver: Platform.OS !== 'web' }),
      Animated.timing(translateY, { toValue: 0, duration: 360, useNativeDriver: Platform.OS !== 'web' }),
    ]).start();
  }, [opacity, translateY]);

  const handleLogin = async () => {
    if (!username.trim() || !password) {
      setError('Ingresa tu usuario y contraseña para continuar.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      await login(username.trim(), password);
    } catch (requestError: any) {
      const message = requestError.response?.data?.mensaje
        || (requestError.response?.status === 429
          ? 'Se realizaron demasiados intentos. Espera un minuto.'
          : 'No se pudo iniciar sesión. Revisa tus credenciales y conexión.');
      setError(message);
      showToast(message, 'error', 'Acceso no disponible');
    } finally {
      setLoading(false);
    }
  };

  const onHeroLayout = (event: LayoutChangeEvent) => {
    const { width: w, height: h } = event.nativeEvent.layout;
    if (Math.abs(w - heroSize.width) > 1 || Math.abs(h - heroSize.height) > 1) setHeroSize({ width: w, height: h });
  };

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={styles.keyboardArea}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
          contentInsetAdjustmentBehavior="never"
          showsVerticalScrollIndicator={false}
          bounces={false}
        >
          <View style={styles.layout}>
            {/* Portada negra con un recorrido dibujado: lo primero que se ve es de qué trata la app. */}
            <View style={styles.hero} onLayout={onHeroLayout}>
              <RouteArt width={heroSize.width} height={heroSize.height} top={isWide ? 110 : 74} bottom={copyHeight + (isWide ? 48 : 44) + (isWide ? 40 : 14)} />
              <SafeAreaView edges={['top']} style={styles.heroTop}>
                <View style={styles.brandRow}>
                  <View style={styles.brandMark}>
                    <MaterialCommunityIcons name="bus" size={22} color="#ffffff" />
                  </View>
                  <Text style={styles.brandName}>Eunice</Text>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                  hitSlop={8}
                  style={styles.themeButton}
                  onPress={() => void toggleTheme()}
                >
                  <Feather name={isDark ? 'sun' : 'moon'} size={18} color="#ffffff" />
                </Pressable>
              </SafeAreaView>
              <View style={styles.heroCopy} onLayout={event => setCopyHeight(Math.round(event.nativeEvent.layout.height))}>
                <Text style={styles.heroTitle}>Cada viaje,{'\n'}en vivo.</Text>
                <Text style={styles.heroText}>Pilotos, central y pasajeros conectados en el mismo mapa.</Text>
              </View>
            </View>

            <Animated.View style={[styles.sheet, { opacity, transform: [{ translateY }] }]}>
              <SafeAreaView edges={isWide ? ['top', 'bottom'] : ['bottom']} style={styles.sheetInner}>
                <Text style={styles.title}>Inicia sesión</Text>
                <Text style={styles.subtitle}>Usa el usuario y la contraseña que te dio la administración.</Text>

                {error && (
                  <View accessibilityRole="alert" style={styles.errorBanner}>
                    <Feather name="alert-circle" size={17} color={colors.danger} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                )}

                <Pressable style={styles.field} onPress={() => usernameInputRef.current?.focus()}>
                  <Feather name="user" size={20} color={colors.muted} />
                  <View style={styles.fieldCopy}>
                    <Text style={styles.fieldLabel}>Usuario</Text>
                    <TextInput
                      ref={usernameInputRef}
                      accessibilityLabel="Usuario"
                      value={username}
                      onChangeText={(value) => { setUsername(value); setError(null); }}
                      style={styles.input}
                      placeholder="Ej. sender.chicha"
                      placeholderTextColor={colors.subtle}
                      autoCapitalize="none"
                      autoCorrect={false}
                      textContentType="username"
                      autoComplete="username"
                      editable={!loading}
                      returnKeyType="next"
                      onFocus={() => revealInput(usernameInputRef.current)}
                      onSubmitEditing={() => passwordInputRef.current?.focus()}
                    />
                  </View>
                </Pressable>

                <Pressable style={styles.field} onPress={() => passwordInputRef.current?.focus()}>
                  <Feather name="lock" size={20} color={colors.muted} />
                  <View style={styles.fieldCopy}>
                    <Text style={styles.fieldLabel}>Contraseña</Text>
                    <TextInput
                      ref={passwordInputRef}
                      accessibilityLabel="Contraseña"
                      value={password}
                      onChangeText={(value) => { setPassword(value); setError(null); }}
                      style={styles.input}
                      placeholder="••••••••"
                      placeholderTextColor={colors.subtle}
                      secureTextEntry={!showPassword}
                      textContentType="password"
                      autoComplete="password"
                      editable={!loading}
                      returnKeyType="go"
                      onFocus={() => revealInput(passwordInputRef.current)}
                      onSubmitEditing={() => void handleLogin()}
                    />
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} style={styles.eyeButton} onPress={() => setShowPassword((visible) => !visible)}>
                    <Feather name={showPassword ? 'eye-off' : 'eye'} size={20} color={colors.muted} />
                  </Pressable>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.submitButton, pressed && styles.submitButtonPressed, loading && styles.submitButtonDisabled]}
                  onPress={() => void handleLogin()}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color={colors.onHighlight} />
                  ) : (
                    <>
                      <Text style={styles.submitText}>Ingresar</Text>
                      <Feather name="arrow-right" size={20} color={colors.onHighlight} />
                    </>
                  )}
                </Pressable>

                <View style={styles.helpRow}>
                  <Feather name="help-circle" size={15} color={colors.muted} />
                  <Text style={styles.helpText}>¿Olvidaste tu contraseña? Pídele a la central que la cambie.</Text>
                </View>
                <View style={styles.helpRow}>
                  <Feather name="shield" size={15} color={colors.success} />
                  <Text style={styles.helpText}>Tu sesión se guarda cifrada en este teléfono.</Text>
                </View>
              </SafeAreaView>
            </Animated.View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
};

/* Dibujo del recorrido: calles grises, ruta naranja punteada, salida y bus. Solo decorativo. */
// La ruta vive entre la barra de arriba y el texto de abajo, para no cruzar las letras.
const ROUTE: Array<[number, number]> = [[0.1, 0.96], [0.3, 0.72], [0.38, 0.48], [0.6, 0.4], [0.72, 0.16], [0.9, 0.04]];
const STREETS: Array<[number, number, number, number]> = [
  [-0.1, 0.62, 1.1, 0.34], [0.22, -0.1, 0.5, 1.1], [-0.1, 0.18, 1.1, 0.5], [0.66, -0.1, 0.8, 1.1], [-0.1, 0.92, 1.1, 0.74],
];

const Segment: React.FC<{ x1: number; y1: number; x2: number; y2: number; thickness: number; color: string }> = ({ x1, y1, x2, y2, thickness, color }) => {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const angle = Math.atan2(y2 - y1, x2 - x1);
  return (
    <View pointerEvents="none" style={{
      position: 'absolute', left: (x1 + x2) / 2 - length / 2, top: (y1 + y2) / 2 - thickness / 2,
      width: length, height: thickness, borderRadius: thickness / 2, backgroundColor: color,
      transform: [{ rotate: `${angle}rad` }],
    }} />
  );
};

const RouteArt: React.FC<{ width: number; height: number; top: number; bottom: number }> = React.memo(({ width, height, top, bottom }) => {
  if (!width || !height) return null;
  const box = height - top - bottom;
  const pt = ([x, y]: [number, number]) => [x * width, top + y * box] as const;
  const dashes: React.ReactNode[] = [];
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const [ax, ay] = pt(ROUTE[i]);
    const [bx, by] = pt(ROUTE[i + 1]);
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.max(1, Math.floor(len / 16));
    for (let k = 0; k < steps; k++) {
      const t1 = k / steps;
      const t2 = Math.min(1, t1 + 9 / len);
      dashes.push(<Segment key={`${i}-${k}`} x1={ax + (bx - ax) * t1} y1={ay + (by - ay) * t1} x2={ax + (bx - ax) * t2} y2={ay + (by - ay) * t2} thickness={4} color="#ff4f00" />);
    }
  }
  const [sx, sy] = pt(ROUTE[0]);
  const [ex, ey] = pt(ROUTE[ROUTE.length - 1]);
  const [bx, by] = pt(ROUTE[3]);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {STREETS.map(([x1, y1, x2, y2], i) => (
        <Segment key={`s${i}`} x1={x1 * width} y1={y1 * height} x2={x2 * width} y2={y2 * height} thickness={i % 2 ? 10 : 6} color="#1c1d1f" />
      ))}
      {box >= 100 && <>
      {dashes}
      <View style={[artStyles.start, { left: sx - 9, top: sy - 9 }]} />
      <View style={[artStyles.end, { left: ex - 13, top: ey - 13 }]}><View style={artStyles.endDot} /></View>
      <View style={[artStyles.bus, { left: bx - 20, top: by - 20 }]}>
        <MaterialCommunityIcons name="bus" size={20} color="#0d0d0d" />
      </View>
      </>}
    </View>
  );
});

const artStyles = StyleSheet.create({
  start: { position: 'absolute', width: 18, height: 18, borderRadius: 9, borderWidth: 4, borderColor: '#ffffff', backgroundColor: '#0d0d0d' },
  end: { position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: '#ff4f00', alignItems: 'center', justifyContent: 'center' },
  endDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ffffff' },
  bus: {
    position: 'absolute', width: 40, height: 40, borderRadius: 14, backgroundColor: '#ffffff', alignItems: 'center', justifyContent: 'center',
    shadowColor: '#ff4f00', shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.6, shadowRadius: 14, elevation: 8,
  },
});

const createStyles = (colors: AppColors, isWide: boolean, isCompact: boolean) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#0d0d0d' },
  keyboardArea: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  layout: { flex: 1, flexDirection: isWide ? 'row' : 'column', minHeight: '100%' },
  hero: {
    backgroundColor: '#0d0d0d', overflow: 'hidden',
    ...(isWide ? { flex: 1.1 } : { minHeight: isCompact ? 300 : 360, flexGrow: 1 }),
  },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: isCompact ? 18 : 24, paddingTop: 12 },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  brandMark: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#ff4f00', alignItems: 'center', justifyContent: 'center' },
  brandName: { color: '#ffffff', fontSize: 20, fontFamily: fonts.extrabold, letterSpacing: -0.4 },
  themeButton: { width: 44, height: 44, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  heroCopy: { position: 'absolute', left: isCompact ? 18 : 24, right: isCompact ? 18 : 24, bottom: isWide ? 48 : 44 },
  heroTitle: { color: '#ffffff', fontSize: isWide ? 56 : isCompact ? 38 : 44, lineHeight: isWide ? 58 : isCompact ? 40 : 46, fontFamily: fonts.extrabold, letterSpacing: -1.6 },
  heroText: { color: '#b8bbbf', fontSize: 15, lineHeight: 22, fontFamily: fonts.medium, marginTop: 10, maxWidth: 320 },
  sheet: {
    backgroundColor: colors.surface,
    ...(isWide
      ? { width: 460, justifyContent: 'center' }
      : { marginTop: -24, borderTopLeftRadius: 28, borderTopRightRadius: 28 }),
  },
  sheetInner: { paddingHorizontal: isWide ? 44 : isCompact ? 18 : 24, paddingTop: isWide ? 40 : 28, paddingBottom: 20, gap: 12, width: '100%', maxWidth: 520, alignSelf: 'center' },
  title: { color: colors.ink, fontSize: 28, lineHeight: 32, fontFamily: fonts.extrabold, letterSpacing: -0.8 },
  subtitle: { color: colors.muted, fontSize: 14.5, lineHeight: 21, fontFamily: fonts.regular, marginBottom: 6 },
  errorBanner: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 12, borderRadius: 14, backgroundColor: colors.dangerSoft },
  errorText: { flex: 1, color: colors.danger, fontSize: 13, lineHeight: 18, fontFamily: fonts.semibold },
  field: {
    minHeight: 64, borderRadius: 18, backgroundColor: colors.surfaceSoft, borderWidth: 1, borderColor: colors.line,
    paddingLeft: 16, paddingRight: 6, flexDirection: 'row', alignItems: 'center', gap: 12,
  },
  fieldCopy: { flex: 1, minWidth: 0, paddingVertical: 9 },
  fieldLabel: { color: colors.muted, fontSize: 12, fontFamily: fonts.semibold },
  input: { color: colors.ink, fontSize: 16, fontFamily: fonts.medium, paddingVertical: 2, minHeight: 26 },
  eyeButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  submitButton: {
    minHeight: 58, marginTop: 6, borderRadius: 18, paddingHorizontal: 22,
    backgroundColor: colors.highlight, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
  },
  submitButtonPressed: { transform: [{ scale: 0.985 }], opacity: 0.92 },
  submitButtonDisabled: { opacity: 0.65 },
  submitText: { color: colors.onHighlight, fontSize: 17, fontFamily: fonts.bold },
  helpRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingHorizontal: 2 },
  helpText: { flex: 1, color: colors.muted, fontSize: 13, lineHeight: 18, fontFamily: fonts.regular },
});
