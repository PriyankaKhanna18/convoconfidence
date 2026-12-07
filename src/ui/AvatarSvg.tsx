import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';

const HAIR = {
  Short: 'M38 50 C38 30 82 30 82 50 C76 40 44 40 38 50 Z',
  Curly: 'M36 54 C30 40 40 26 52 28 C56 22 70 22 74 28 C86 26 92 42 84 54 C82 44 76 38 60 38 C44 38 38 44 36 54 Z',
  Long: 'M38 50 C38 28 82 28 82 50 L84 78 C80 80 76 80 74 76 L74 50 C70 42 50 42 46 50 L46 76 C44 80 40 80 36 78 Z',
  Buzz: 'M40 46 C42 32 78 32 80 46 C72 40 48 40 40 46 Z',
};

/** The user's avatar. `cheer` gives it the happy level-up face and headphones. */
export function AvatarSvg({ size, ring, ringWidth = 3, cheer }: { size: number; ring?: string; ringWidth?: number; cheer?: boolean }) {
  const t = useTheme();
  const av = useApp((s) => s.avatar);
  const phones = cheer || av.acc === 'Headphones';
  return (
    <View
      style={{ width: size, height: size, borderRadius: 999, backgroundColor: t.surface, borderWidth: ringWidth, borderColor: ring ?? av.outfit, overflow: 'hidden' }}
      accessibilityRole="image"
      accessibilityLabel={cheer ? 'Your avatar celebrating' : 'Your avatar'}>
      <Svg width={size - ringWidth * 2} height={size - ringWidth * 2} viewBox="0 0 120 120">
        <Path d="M24 120 C24 92 40 80 60 80 C80 80 96 92 96 120 Z" fill={av.outfit} />
        <Rect x="54" y="66" width="12" height="16" fill={av.skin} />
        <Circle cx="60" cy="52" r="22" fill={av.skin} />
        <Path d={HAIR[av.hair]} fill="#1E1A2E" />
        {cheer ? (
          <>
            <Path d="M50 52 q2 -3 4 0 M66 52 q2 -3 4 0" stroke="#14142A" strokeWidth={2.2} fill="none" strokeLinecap="round" />
            <Path d="M51 61 Q60 71 69 61" stroke="#14142A" strokeWidth={2.4} fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <Circle cx="52" cy="54" r="2.4" fill="#14142A" />
            <Circle cx="68" cy="54" r="2.4" fill="#14142A" />
            <Path d="M53 62 Q60 68 67 62" stroke="#14142A" strokeWidth={2.2} fill="none" strokeLinecap="round" />
          </>
        )}
        {av.acc === 'Glasses' && !cheer ? (
          <G>
            <Circle cx="52" cy="54" r="6.5" fill="none" strokeWidth={2} stroke={t.brand} />
            <Circle cx="68" cy="54" r="6.5" fill="none" strokeWidth={2} stroke={t.brand} />
            <Path d="M58.5 54 h3" strokeWidth={2} stroke={t.brand} />
          </G>
        ) : null}
        {av.acc === 'Cap' && !cheer ? (
          <G>
            <Path d="M37 44 C37 24 83 24 83 44 Z" fill={t.brand} />
            <Rect x="60" y="40" width="32" height="6" rx="3" fill={t.brand} />
          </G>
        ) : null}
        {phones ? (
          <G>
            <Path d="M35 54 C35 22 85 22 85 54" strokeWidth={5} fill="none" stroke={t.mint} />
            <Rect x="30" y="48" width="9" height="16" rx="4" fill={t.mint} />
            <Rect x="81" y="48" width="9" height="16" rx="4" fill={t.mint} />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}
