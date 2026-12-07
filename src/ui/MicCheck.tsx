import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTheme } from '@/theme/useTheme';
import { micPermission, micSupported, openMic } from '@/voice/mic';
import { canHear } from '@/voice/speech';
import { Btn, Card, T } from './kit';

const isSafari = () => typeof navigator !== 'undefined' && /^((?!chrome|android|crios|fxios).)*safari/i.test(navigator.userAgent);

/**
 * Checks the microphone before the first conversation: asks for permission,
 * shows a live level so the learner can see it hears them, and explains how to
 * turn access back on if it was blocked.
 */
export function MicCheck() {
  const t = useTheme();
  const [perm, setPerm] = useState<'granted' | 'denied' | 'prompt' | 'checking'>('checking');
  const [lvl, setLvl] = useState(0);
  const [opened, setOpened] = useState(false);

  useEffect(() => {
    micPermission().then(setPerm);
  }, []);

  if (!micSupported() || !canHear()) {
    return (
      <Card border={t.lemon}>
        <T size={14} lh={1.5} c={t.ink2}>
          This browser cannot listen to your voice, so you'll type your replies. For voice practice, open the app in Chrome, Edge or Safari.
        </T>
      </Card>
    );
  }

  const test = async () => {
    try {
      const m = await openMic();
      // Keep the meter reading levels even when no conversation is running.
      const buf = new Float32Array(m.analyser.fftSize);
      const id = setInterval(() => {
        m.analyser.getFloatTimeDomainData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
        setLvl(Math.min(1, Math.sqrt(sum / buf.length) * 12));
      }, 60);
      setTimeout(() => clearInterval(id), 20000);
      if (m.ctx.state === 'suspended') await m.ctx.resume();
      setPerm('granted');
      setOpened(true);
    } catch {
      setPerm('denied');
    }
  };

  if (perm === 'denied') {
    return (
      <Card border={t.danger} style={{ gap: 8 }}>
        <T size={14} w="bold" c={t.danger}>
          Microphone is blocked
        </T>
        <T size={13} c={t.ink2} lh={1.5}>
          {isSafari()
            ? 'In Safari, open Settings for This Website (the "aA" or page menu in the address bar) and set Microphone to Allow. Then reload this page.'
            : 'Click the microphone or lock icon in the address bar, set Microphone to Allow, then reload this page.'}{' '}
          You can also type your replies.
        </T>
        <Btn label="Try again" kind="outline" height={44} onPress={test} />
      </Card>
    );
  }

  return (
    <Card style={{ gap: 10 }}>
      <T size={14} w="semibold">
        {opened || perm === 'granted' ? 'Microphone ready' : 'Check your microphone first'}
      </T>
      {opened ? (
        <>
          <T size={13} c={t.ink2}>
            Say something. The bar should move when you talk.
          </T>
          <View style={{ height: 10, borderRadius: 99, backgroundColor: t.surface2, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(lvl * 100)}%`, height: 10, backgroundColor: t.mint }} />
          </View>
        </>
      ) : (
        <>
          <T size={13} c={t.ink2} lh={1.5}>
            {perm === 'granted' ? 'Want to make sure it hears you?' : 'Your browser will ask to use the microphone. Choose Allow. Audio is used only to hear and time your replies.'}
          </T>
          <Btn label="Test my microphone" kind="outline" height={44} onPress={test} />
        </>
      )}
    </Card>
  );
}
