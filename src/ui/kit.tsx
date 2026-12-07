import React from 'react';
import { Pressable, ScrollView, StyleProp, Text, TextInput, TextInputProps, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { font } from '@/theme/tokens';
import { useTheme } from '@/theme/useTheme';

type Weight = keyof typeof font;

export function T({
  children,
  size = 15,
  w = 'regular',
  c,
  style,
  center,
  lh,
  ...rest
}: {
  children: React.ReactNode;
  size?: number;
  w?: Weight;
  c?: string;
  center?: boolean;
  lh?: number;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  accessibilityRole?: 'header';
}) {
  const t = useTheme();
  return (
    <Text
      {...rest}
      style={[
        { fontFamily: font[w], fontSize: size, color: c ?? t.ink, lineHeight: Math.round(size * (lh ?? (size >= 22 ? 1.18 : 1.45))) },
        size >= 24 && { letterSpacing: -0.5 },
        center && { textAlign: 'center' },
        style,
      ]}>
      {children}
    </Text>
  );
}

/** Small caps-style label above headings, e.g. "STEP 1 OF 3 · ABOUT YOU". */
export const Eyebrow = ({ children, c }: { children: React.ReactNode; c?: string }) => {
  const t = useTheme();
  return (
    <T size={13} w="bold" c={c ?? t.ink3} style={{ letterSpacing: 0.2 }}>
      {children}
    </T>
  );
};

export const H1 = ({ children, size = 28 }: { children: React.ReactNode; size?: number }) => (
  <T size={size} w="extrabold" accessibilityRole="header">
    {children}
  </T>
);

export function Screen({
  children,
  scroll = true,
  gap = 18,
  top = 28,
  footer,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  gap?: number;
  top?: number;
  footer?: React.ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const pad = { paddingHorizontal: 24, paddingTop: insets.top + top, paddingBottom: footer ? 16 : insets.bottom + 28, gap };
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {scroll ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={[pad, { flexGrow: 1 }]} keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View style={[pad, { flex: 1 }]}>{children}</View>
      )}
      {footer ? <View style={{ paddingHorizontal: 24, paddingTop: 8, paddingBottom: insets.bottom + 24, gap: 10 }}>{footer}</View> : null}
    </View>
  );
}

type BtnKind = 'brand' | 'mint' | 'sky' | 'lemon' | 'ink' | 'outline' | 'ghost';

export function Btn({
  label,
  onPress,
  kind = 'brand',
  disabled,
  height = 54,
  style,
  left,
}: {
  label: string;
  onPress?: () => void;
  kind?: BtnKind;
  disabled?: boolean;
  height?: number;
  style?: StyleProp<ViewStyle>;
  left?: React.ReactNode;
}) {
  const t = useTheme();
  const fills: Record<BtnKind, { bg: string; fg: string; border?: string }> = {
    brand: { bg: t.brand, fg: t.onFill },
    mint: { bg: t.mint, fg: t.onFill },
    sky: { bg: t.sky, fg: t.onFill },
    lemon: { bg: t.lemon, fg: t.onFill },
    ink: { bg: t.ink, fg: t.bg },
    outline: { bg: 'transparent', fg: t.ink, border: t.lineStrong },
    ghost: { bg: 'transparent', fg: t.ink2 },
  };
  const f = disabled ? { bg: t.surface2, fg: t.ink3, border: undefined } : fills[kind];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        { minHeight: height, borderRadius: 16, backgroundColor: f.bg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 20, opacity: pressed ? 0.85 : 1 },
        f.border ? { borderWidth: 1, borderColor: f.border } : null,
        style,
      ]}>
      {left}
      <T size={height >= 52 ? 16 : 15} w={kind === 'outline' || kind === 'ink' ? 'semibold' : 'bold'} c={f.fg} center>
        {label}
      </T>
    </Pressable>
  );
}

export function Card({
  children,
  style,
  border,
  borderWidth = 1,
  pad = 16,
  radius = 18,
  onPress,
  label,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  border?: string;
  borderWidth?: number;
  pad?: number;
  radius?: number;
  onPress?: () => void;
  label?: string;
}) {
  const t = useTheme();
  const base: ViewStyle = {
    padding: pad,
    borderRadius: radius,
    backgroundColor: t.surface,
    borderWidth,
    borderColor: border ?? t.line,
    boxShadow: `0 2px 8px ${t.shadow}`,
  };
  if (onPress)
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [base, style, pressed && { opacity: 0.85 }]}>
        {children}
      </Pressable>
    );
  return <View style={[base, style]}>{children}</View>;
}

/** Selected choices are ink-black chips, the clean iOS-style convention. */
export function Chip({ label, on, onPress, locked, grow, sub }: { label: string; on?: boolean; onPress?: () => void; locked?: boolean; grow?: boolean; sub?: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: !!on, disabled: !!locked }}
      disabled={locked}
      onPress={onPress}
      style={[
        { minHeight: 44, paddingHorizontal: 16, borderRadius: sub ? 16 : 999, justifyContent: 'center', borderWidth: 1 },
        sub ? { paddingVertical: 12, paddingHorizontal: 14 } : null,
        grow ? { flex: 1 } : null,
        on ? { backgroundColor: t.ink, borderColor: t.ink } : { backgroundColor: t.surface, borderColor: t.lineStrong },
        locked ? { borderStyle: 'dashed' } : null,
      ]}>
      <T size={sub ? 15 : 14} w={on ? 'bold' : 'medium'} c={locked ? t.ink3 : on ? t.bg : t.ink}>
        {label}
      </T>
      {sub ? (
        <T size={12} c={on ? t.bg : t.ink2} style={{ marginTop: 4, opacity: 0.85 }}>
          {sub}
        </T>
      ) : null}
    </Pressable>
  );
}

export const Row = ({ children, gap = 8, wrap, style }: { children: React.ReactNode; gap?: number; wrap?: boolean; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ flexDirection: 'row', gap, alignItems: 'center' }, wrap && { flexWrap: 'wrap' }, style]}>{children}</View>
);

export function Bar({ value, color, height = 10 }: { value: number; color: string; height?: number }) {
  const t = useTheme();
  return (
    <View style={{ height, borderRadius: 99, backgroundColor: t.surface2 }} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: 100, now: Math.round(value) }}>
      <View style={{ width: `${Math.max(0, Math.min(100, value))}%`, height, borderRadius: 99, backgroundColor: color }} />
    </View>
  );
}

export function Field({ label, ...props }: { label: string } & TextInputProps) {
  const t = useTheme();
  return (
    <View style={{ gap: 8, flex: 1 }}>
      <T size={14} c={t.ink2}>
        {label}
      </T>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={t.ink3}
        {...props}
        style={[{ height: 48, borderRadius: 14, borderWidth: 1, borderColor: t.lineStrong, backgroundColor: t.surface, color: t.ink, paddingHorizontal: 14, fontSize: 16, fontFamily: font.regular }, props.style]}
      />
    </View>
  );
}

export function ChatBubble({ who, text, faint }: { who: 'coach' | 'user'; text: string; faint?: boolean }) {
  const t = useTheme();
  const mine = who === 'user';
  return (
    <View
      style={[
        { maxWidth: '82%', paddingVertical: 12, paddingHorizontal: 14, borderRadius: 16, opacity: faint ? 0.6 : 1 },
        mine
          ? { alignSelf: 'flex-end', backgroundColor: t.brand, borderBottomRightRadius: 4 }
          : { alignSelf: 'flex-start', backgroundColor: t.surface, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: t.line },
      ]}>
      <T size={15} lh={1.4} c={mine ? t.onFill : t.ink}>
        {text}
      </T>
    </View>
  );
}

export const Pill = ({ label, c, bg, border }: { label: string; c: string; bg?: string; border?: string }) => {
  const t = useTheme();
  return (
    <View style={[{ paddingVertical: 7, paddingHorizontal: 12, borderRadius: 999, backgroundColor: bg ?? t.surface2 }, border ? { borderWidth: 1, borderColor: border } : null]}>
      <T size={13} w="bold" c={c}>
        {label}
      </T>
    </View>
  );
};

export const Spacer = () => <View style={{ flex: 1 }} />;
