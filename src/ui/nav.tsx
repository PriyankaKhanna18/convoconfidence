import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme/useTheme';
import { Btn, Card, T } from './kit';

export function goHome(router: ReturnType<typeof useRouter>) {
  if (router.canDismiss?.()) router.dismissAll();
  router.replace('/(tabs)');
}

function IconBtn({ label, onPress, d }: { label: string; onPress: () => void; d: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({ width: 40, height: 40, borderRadius: 999, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? t.surface2 : 'transparent' })}>
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d={d} stroke={t.ink} strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Pressable>
  );
}

const BACK = 'M15 5 L8 12 L15 19';
const HOME = 'M4 11 L12 4 L20 11 M6.5 9.5 V20 H17.5 V9.5 M10 20 V14 H14 V20';
const CLOSE = 'M6 6 L18 18 M18 6 L6 18';

/** Back and Home, for every screen outside the tabs. */
export function TopBar({ title, back = true, home = true, onBack }: { title?: string; back?: boolean; home?: boolean; onBack?: () => void }) {
  const t = useTheme();
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 40, marginHorizontal: -8, marginTop: -12 }}>
      {back ? <IconBtn label="Back" d={BACK} onPress={onBack ?? (() => (router.canGoBack() ? router.back() : goHome(router)))} /> : <View style={{ width: 40 }} />}
      <View style={{ flex: 1, alignItems: 'center' }}>
        {title ? (
          <T size={14} w="semibold" c={t.ink2} numberOfLines={1}>
            {title}
          </T>
        ) : null}
      </View>
      {home ? <IconBtn label="Home" d={HOME} onPress={() => goHome(router)} /> : <View style={{ width: 40 }} />}
    </View>
  );
}

export const LESSON_STEPS = ['Learn', 'Quiz', 'Practice', 'Feedback'] as const;

/**
 * The header shared by every step of a lesson: where you are (Learn → Quiz →
 * Practice → Feedback) and a close button that asks before leaving.
 */
export function LessonHeader({ step, title, confirm = true }: { step: 0 | 1 | 2 | 3; title?: string; confirm?: boolean }) {
  const t = useTheme();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const leave = () => {
    setOpen(false);
    goHome(router);
  };
  return (
    <View style={{ gap: 10, marginTop: -12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginHorizontal: -8 }}>
        <IconBtn label="Close lesson" d={CLOSE} onPress={() => (confirm ? setOpen(true) : leave())} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          {title ? (
            <T size={13} w="semibold" c={t.ink2} numberOfLines={1}>
              {title}
            </T>
          ) : null}
        </View>
        <View style={{ width: 40 }} />
      </View>
      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityRole="progressbar" accessibilityLabel={`Step ${step + 1} of 4: ${LESSON_STEPS[step]}`}>
        {LESSON_STEPS.map((s, i) => (
          <View key={s} style={{ flex: 1, gap: 4 }}>
            <View style={{ height: 6, borderRadius: 99, backgroundColor: i <= step ? t.brand : t.surface2 }} />
            <T size={11} w={i === step ? 'bold' : 'medium'} c={i === step ? t.ink : t.ink3} center>
              {s}
            </T>
          </View>
        ))}
      </View>
      <Modal transparent visible={open} animationType="fade" onRequestClose={() => setOpen(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.35)', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Card pad={20} radius={20} style={{ width: '100%', maxWidth: 360, gap: 12 }}>
            <T size={18} w="bold">
              Leave this lesson?
            </T>
            <T size={14} c={t.ink2} lh={1.5}>
              You can pick it up again from the Lessons tab. A practice you did not finish is not saved.
            </T>
            <Btn label="Keep going" onPress={() => setOpen(false)} />
            <Btn label="Leave lesson" kind="outline" height={48} onPress={leave} />
          </Card>
        </View>
      </Modal>
    </View>
  );
}
