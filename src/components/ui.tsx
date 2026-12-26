import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import type { LucideIcon } from 'lucide-react-native';
import { common, type Theme } from '../theme';

export function Caption({ children, theme, color }: { children: React.ReactNode; theme: Theme; color?: string }) {
  return <Text style={[common.label, { color: color ?? theme.muted }]}>{children}</Text>;
}

export function Panel({ theme, children, style }: { theme: Theme; children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.panel, { backgroundColor: theme.panel, borderColor: theme.border }, style]}>{children}</View>;
}

export function Action({ theme, label, icon: Icon, onPress, disabled, primary, style }: {
  theme: Theme; label: string; icon?: LucideIcon; onPress: () => void; disabled?: boolean; primary?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const color = primary ? (theme.colorMode === 'dark' ? '#1a132c' : '#fff') : theme.text;
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={({ pressed }) => [styles.action, { backgroundColor: primary ? theme.accent : theme.inset, opacity: disabled ? 0.48 : pressed ? 0.72 : 1 }, style]}>
    {Icon && <Icon color={color} size={17} />}
    <Text numberOfLines={1} style={{ color, fontSize: 13, fontWeight: '700', flexShrink: 1 }}>{label}</Text>
  </Pressable>;
}

export function IconButton({ theme, label, icon: Icon, onPress, active, style, size = 20, bare, disabled }: {
  theme: Theme; label: string; icon: LucideIcon; onPress: () => void; active?: boolean; style?: StyleProp<ViewStyle>;
  size?: number; bare?: boolean; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled}
    style={({ pressed }) => [styles.icon, { backgroundColor: bare ? 'transparent' : active ? theme.tint : theme.inset, opacity: disabled ? 0.45 : pressed ? 0.65 : 1 }, style]}>
    <Icon size={size} color={active ? theme.accent : theme.text} strokeWidth={1.8} />
  </Pressable>;
}

export function Pill({ theme, label, color }: { theme: Theme; label: string; color?: string }) {
  return <View style={[styles.pill, { backgroundColor: color ? color + '15' : theme.inset, borderColor: color ? color + '31' : theme.border }]}>
    {color && <View style={{ backgroundColor: color, width: 6, height: 6, borderRadius: 10 }} />}
    <Text style={{ color: color ?? theme.muted, fontSize: 10, fontWeight: '700', letterSpacing: 0.8 }}>{label}</Text>
  </View>;
}

export function Choice<T extends string>({ theme, value, options, change }: {
  theme: Theme; value: T; options: { value: T; label: string }[]; change: (value: T) => void;
}) {
  return <View style={[styles.options, { backgroundColor: theme.inset, borderColor: theme.border }]}>
    {options.map((option) => <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected: option.value === value }}
      onPress={() => change(option.value)} style={({ pressed }) => [styles.option, {
        opacity: pressed ? 0.7 : 1, backgroundColor: option.value === value ? theme.tint : 'transparent',
      }]}>
      <Text style={{ color: option.value === value ? theme.accent : theme.muted, fontWeight: '700', fontSize: 12 }}>{option.label}</Text>
    </Pressable>)}
  </View>;
}

const styles = StyleSheet.create({
  panel: { borderWidth: 1, borderRadius: 22, overflow: 'hidden' },
  action: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 11, minHeight: 44, paddingHorizontal: 13 },
  icon: { alignItems: 'center', justifyContent: 'center', width: 44, height: 44, borderRadius: 12 },
  pill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 9, paddingVertical: 5, flexDirection: 'row', alignItems: 'center', gap: 6 },
  options: { flexDirection: 'row', flexWrap: 'wrap', borderRadius: 12, borderWidth: 1, padding: 3 },
  option: { minHeight: 40, borderRadius: 9, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', flexGrow: 1 },
});
