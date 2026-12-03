import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { type AppColors, useAppTheme } from '../../theme/AppTheme';
import { fonts } from '../../theme/fonts';
import type { FleetBus } from '../../utils/fleetTelemetry';

const SPEED_LIMIT = 80;
const PREVIEW = 3;

interface AdminMapOverlayProps {
  buses: FleetBus[];
  /** Oculta la hoja inferior (por ejemplo, mientras se ve el detalle de un bus). */
  hideSheet: boolean;
  onSearch: () => void;
  onShowList: () => void;
  onCenterUser: () => void;
  onCenterFleet: () => void;
  onSelectBus: (bus: FleetBus) => void;
}

/** Controles flotantes del monitoreo: buscador, contador, botones de mapa y hoja con las unidades en ruta. */
export const AdminMapOverlay: React.FC<AdminMapOverlayProps> = ({ buses, hideSheet, onSearch, onShowList, onCenterUser, onCenterFleet, onSelectBus }) => {
  const { colors } = useAppTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const speeding = buses.filter(bus => (bus.velocidadKmh ?? 0) > SPEED_LIMIT).length;
  // Las unidades con exceso salen primero; después, las más rápidas.
  const preview = useMemo(() => [...buses]
    .sort((a, b) => Number((b.velocidadKmh ?? 0) > SPEED_LIMIT) - Number((a.velocidadKmh ?? 0) > SPEED_LIMIT)
      || (b.velocidadKmh ?? 0) - (a.velocidadKmh ?? 0))
    .slice(0, PREVIEW), [buses]);

  return (
    <>
      <View style={styles.top} pointerEvents="box-none">
        <Pressable accessibilityRole="search" accessibilityLabel="Buscar unidad" onPress={onSearch} style={styles.search}>
          <Feather name="search" size={17} color={colors.muted} />
          <Text style={styles.searchText} numberOfLines={1}>Buscar placa, piloto o ruta</Text>
        </Pressable>
        <View style={styles.chip}>
          <View style={[styles.chipDot, speeding > 0 && { backgroundColor: colors.danger }]} />
          <Text style={styles.chipText}>
            {buses.length === 0 ? 'Sin unidades en ruta' : `${buses.length} en ruta`}
            {speeding > 0 ? ` · ${speeding} con exceso` : ''}
          </Text>
        </View>
      </View>

      <View style={styles.tools} pointerEvents="box-none">
        <Pressable accessibilityRole="button" accessibilityLabel="Ver toda la flota" onPress={onCenterFleet} style={styles.tool}>
          <Feather name="maximize" size={19} color={colors.ink} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Centrar en mi ubicación" onPress={onCenterUser} style={styles.tool}>
          <Feather name="crosshair" size={19} color={colors.ink} />
        </Pressable>
      </View>

      {!hideSheet && (
        <View style={styles.sheet}>
          <View style={styles.grab} />
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle}>Unidades en ruta</Text>
            <Pressable accessibilityRole="button" onPress={onShowList} hitSlop={10} style={styles.more}>
              <Text style={styles.moreText}>Ver todas</Text>
              <Feather name="chevron-right" size={16} color={colors.muted} />
            </Pressable>
          </View>
          {preview.length === 0 ? (
            <Text style={styles.empty}>Cuando un piloto inicie un viaje, su bus aparece aquí y en el mapa.</Text>
          ) : preview.map(bus => {
            const speed = Math.round(bus.velocidadKmh ?? 0);
            const fast = speed > SPEED_LIMIT;
            return (
              <Pressable key={bus.placaAutobus} accessibilityRole="button" onPress={() => onSelectBus(bus)} style={styles.unit}>
                <View style={[styles.unitIcon, fast && { backgroundColor: colors.dangerSoft }]}>
                  <View style={[styles.unitDot, fast && { backgroundColor: colors.danger }]} />
                </View>
                <View style={styles.unitCopy}>
                  <Text style={styles.unitTitle} numberOfLines={1}>{bus.placaAutobus} · {bus.nombreRuta || 'Sin ruta'}</Text>
                  <Text style={styles.unitSub} numberOfLines={1}>{bus.nombrePiloto || 'Sin piloto'}{fast ? ' · exceso de velocidad' : ''}</Text>
                </View>
                <Text style={[styles.unitSpeed, fast && { color: colors.danger }]}>{speed}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </>
  );
};

const shadow = { shadowColor: '#000', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.12, shadowRadius: 16, elevation: 6 };

const createStyles = (colors: AppColors) => StyleSheet.create({
  top: { position: 'absolute', top: 12, left: 12, right: 68, gap: 8, zIndex: 20 },
  search: { minHeight: 48, borderRadius: 16, backgroundColor: colors.surface, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, ...shadow },
  searchText: { flex: 1, color: colors.muted, fontSize: 15, fontFamily: fonts.medium },
  chip: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 7, backgroundColor: '#0d0d0d', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.highlight },
  chipText: { color: '#ffffff', fontSize: 12.5, fontFamily: fonts.semibold },
  tools: { position: 'absolute', right: 12, top: 108, gap: 8, zIndex: 20 },
  tool: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center', ...shadow },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12, zIndex: 20, ...shadow },
  grab: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.line, marginBottom: 10 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  sheetTitle: { color: colors.ink, fontSize: 16, fontFamily: fonts.bold },
  more: { flexDirection: 'row', alignItems: 'center', minHeight: 36 },
  moreText: { color: colors.muted, fontSize: 13.5, fontFamily: fonts.semibold },
  empty: { color: colors.muted, fontSize: 14, lineHeight: 20, fontFamily: fonts.regular, paddingVertical: 8 },
  unit: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  unitIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: colors.surfaceSoft, alignItems: 'center', justifyContent: 'center' },
  unitDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.ink },
  unitCopy: { flex: 1, minWidth: 0 },
  unitTitle: { color: colors.ink, fontSize: 14.5, fontFamily: fonts.bold },
  unitSub: { color: colors.muted, fontSize: 12.5, fontFamily: fonts.regular, marginTop: 1 },
  unitSpeed: { color: colors.ink, fontSize: 17, fontFamily: fonts.monoBold },
});
