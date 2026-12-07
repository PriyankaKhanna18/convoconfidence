import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, View } from 'react-native';
import { currentLevel } from '@/game/rules';
import { Avatar, useApp } from '@/store/useApp';
import { useTheme } from '@/theme/useTheme';
import { AvatarSvg } from '@/ui/AvatarSvg';
import { Btn, Chip, Eyebrow, H1, Row, Screen, T } from '@/ui/kit';

const SKINS: [string, string][] = [['#F6D7C3', 'Light'], ['#E5B48F', 'Light medium'], ['#C68A62', 'Medium'], ['#8D5A3B', 'Medium dark'], ['#5A3825', 'Dark']];
const OUTFITS: [string, string][] = [['#FF5A36', 'Coral'], ['#6CB4FF', 'Sky'], ['#2BD9A0', 'Mint'], ['#C3AEFF', 'Grape']];
const HAIRS: Avatar['hair'][] = ['Short', 'Curly', 'Long', 'Buzz'];
const ACCS: Avatar['acc'][] = ['None', 'Glasses', 'Cap', 'Headphones'];

export default function AvatarBuilder() {
  const t = useTheme();
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const { avatar: av, setAvatar, placement, done, onboarded } = useApp();
  const level = onboarded ? currentLevel(placement, done) : 1;

  const Swatch = ({ value, label, on, round, onPress }: { value: string; label: string; on: boolean; round?: boolean; onPress: () => void }) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: on }}
      onPress={onPress}
      style={{ width: 44, height: 44, borderRadius: round ? 999 : 12, padding: on ? 3 : 0, borderWidth: on ? 3 : 2, borderColor: on ? t.ink : t.line }}>
      <View style={{ flex: 1, borderRadius: round ? 999 : 7, backgroundColor: value }} />
    </Pressable>
  );
  const Label = ({ children }: { children: string }) => (
    <T size={14} c={t.ink2}>
      {children}
    </T>
  );

  return (
    <Screen>
      <Eyebrow>{edit ? 'AVATAR WARDROBE' : 'STEP 3 OF 3 · YOUR AVATAR'}</Eyebrow>
      <H1>Build your avatar</H1>
      <View style={{ alignSelf: 'center' }}>
        <AvatarSvg size={180} />
      </View>
      <Label>Skin tone</Label>
      <Row gap={10}>
        {SKINS.map(([value, label]) => (
          <Swatch key={value} round value={value} label={label} on={av.skin === value} onPress={() => setAvatar({ skin: value })} />
        ))}
      </Row>
      <Label>Hair</Label>
      <Row wrap>
        {HAIRS.map((h) => (
          <Chip key={h} label={h} on={av.hair === h} onPress={() => setAvatar({ hair: h })} />
        ))}
      </Row>
      <Label>Outfit color</Label>
      <Row gap={10}>
        {OUTFITS.map(([value, label]) => (
          <Swatch key={value} value={value} label={label} on={av.outfit === value} onPress={() => setAvatar({ outfit: value })} />
        ))}
      </Row>
      <Label>Accessory</Label>
      <Row wrap>
        {ACCS.map((a) => {
          const locked = a === 'Headphones' && level < 3;
          return <Chip key={a} label={locked ? 'Headphones: Level 3' : a} locked={locked} on={av.acc === a} onPress={() => setAvatar({ acc: a })} />;
        })}
      </Row>
      <Btn label={edit ? 'Save' : 'Start my 8-minute check-in'} onPress={() => (edit ? router.back() : router.push('/diagnostic'))} style={{ marginTop: 8 }} />
    </Screen>
  );
}
