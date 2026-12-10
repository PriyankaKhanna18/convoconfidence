import React from 'react';
import { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';
import type { Hair, Look, Outfit } from './looks';

// One illustrated person, head and shoulders with hands, in a 120 × 120 box.
// Everything that moves (mouth, brows, eyes, hands) comes in as props, so the
// caller animates and this only draws.

export type Mood = 'neutral' | 'happy' | 'attentive' | 'thinking' | 'cheer';
export type HandPose = { x: number; y: number; kind: 'open' | 'fist' | 'thumb' | 'point'; rot?: number };

const INK = '#1A1726';
const LIP = '#5A1E1E';

function shade(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * k)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}

// ---------- hair ----------

function HairBack({ hair, c }: { hair: Hair; c: string }) {
  switch (hair) {
    case 'long':
      return <Path d="M40 46 C38 22 82 22 80 46 L84 84 C78 88 72 86 70 80 L71 54 L49 54 L50 80 C48 86 42 88 36 84 Z" fill={c} />;
    case 'bob':
      return <Path d="M39 46 C37 24 83 24 81 46 L82 64 C77 67 73 65 72 61 L48 61 C47 65 43 67 38 64 Z" fill={c} />;
    case 'ponytail':
      return <Path d="M74 32 C92 34 95 60 86 76 C83 60 80 48 72 40 Z" fill={c} />;
    case 'bun':
      return <Circle cx="60" cy="24" r="8.5" fill={c} />;
    case 'curly':
      return (
        <G fill={c}>
          {[[40, 52, 6.5], [80, 52, 6.5], [41, 63, 6], [79, 63, 6], [43, 72, 5], [77, 72, 5]].map(([x, y, r], i) => (
            <Circle key={i} cx={x} cy={y} r={r} />
          ))}
        </G>
      );
    default:
      return null;
  }
}

function HairFront({ hair, c, female }: { hair: Hair; c: string; female: boolean }) {
  switch (hair) {
    case 'long':
      return <Path d="M42 48 C40 30 54 25 62 27 C73 26 82 34 78 50 C74 40 66 36 58 37 C50 38 45 42 42 48 Z" fill={c} />;
    case 'bob':
      return <Path d="M41 47 C41 29 79 29 79 47 C72 40 64 39 60 39 C54 39 47 41 41 47 Z" fill={c} />;
    case 'ponytail':
    case 'bun':
      return <Path d="M42 45 C42 28 78 28 78 45 C73 37 66 35 60 35 C53 35 47 37 42 45 Z" fill={c} />;
    case 'curly':
      return (
        <G fill={c}>
          {[[43, 40, 7], [49, 32, 7.5], [60, 29, 8], [71, 32, 7.5], [77, 40, 7]].map(([x, y, r], i) => (
            <Circle key={i} cx={x} cy={y} r={r} />
          ))}
          {female ? null : <Path d="M42 44 h4 v6 h-4 Z M74 44 h4 v6 h-4 Z" />}
        </G>
      );
    case 'short':
      return <Path d="M42 46 C39 28 81 27 78 46 C77 39 71 34 60 35 C51 35 45 38 42 46 Z" fill={c} />;
    case 'side':
      return <Path d="M42 47 C39 27 83 25 78 47 C77 40 73 36 65 36 C58 41 50 41 42 47 Z" fill={c} />;
    case 'buzz':
      return <Path d="M43 43 C44 30 76 30 77 43 C70 37 50 37 43 43 Z" fill={c} opacity={0.85} />;
    case 'bald':
      return <Path d="M41.5 50 C41 44 42.5 40 45 39 L45.5 51 Z M78.5 50 C79 44 77.5 40 75 39 L74.5 51 Z" fill={c} />;
  }
}

// ---------- clothes ----------

const TORSO = 'M14 124 C14 96 32 80 60 80 C88 80 106 96 106 124 Z';

export function sleeveOf(look: Look): string {
  const o: Outfit = look.outfit;
  if (o === 'apron' || o === 'vest') return look.under;
  return look.color;
}

function Clothes({ look }: { look: Look }) {
  const { outfit, color, under, skin } = look;
  const dark = shade(color, 0.78);
  const vNeck = <Path d="M52 80 L60 91 L68 80 Z" fill={skin} />;
  const collar = (c: string) => <Path d="M50 80 L58 89 L54 93 L47 83 Z M70 80 L62 89 L66 93 L73 83 Z" fill={c} />;
  const panels = (c: string, gap = 6) => (
    <Path d={`M14 124 C14 96 32 80 ${54 - gap / 2} 80 L${60 - gap / 2} 124 Z M106 124 C106 96 88 80 ${66 + gap / 2} 80 L${60 + gap / 2} 124 Z`} fill={c} />
  );
  switch (outfit) {
    case 'coach':
      return (
        <G>
          <Path d={TORSO} fill={color} />
          {vNeck}
          <Path d="M76 96 l1.6 3.4 3.7 .4 -2.8 2.5 .8 3.7 -3.3 -1.9 -3.3 1.9 .8 -3.7 -2.8 -2.5 3.7 -.4 Z" fill="#FFD24A" />
        </G>
      );
    case 'apron':
      return (
        <G>
          <Path d={TORSO} fill={under} />
          {collar(shade(under, 0.9))}
          <Path d="M36 124 L38 93 C46 90 74 90 82 93 L84 124 Z" fill={color} />
          <Line x1="40" y1="93" x2="51" y2="81" stroke={color} strokeWidth={4} strokeLinecap="round" />
          <Line x1="80" y1="93" x2="69" y2="81" stroke={color} strokeWidth={4} strokeLinecap="round" />
          <Path d="M48 108 h24 v10 h-24 Z" fill={dark} opacity={0.5} />
        </G>
      );
    case 'vest':
      return (
        <G>
          <Path d={TORSO} fill={under} />
          {collar(shade(under, 0.9))}
          {panels(color, 12)}
        </G>
      );
    case 'polo':
      return (
        <G>
          <Path d={TORSO} fill={color} />
          {collar(shade(color, 1.18))}
          <Line x1="60" y1="88" x2="60" y2="100" stroke={dark} strokeWidth={1.5} />
          <Circle cx="60" cy="93" r="1" fill={dark} />
          <Circle cx="60" cy="98" r="1" fill={dark} />
        </G>
      );
    case 'labcoat':
      return (
        <G>
          <Path d={TORSO} fill={under} />
          <Path d="M54 80 L60 96 L66 80 Z" fill={shade(under, 0.85)} />
          {panels('#FAFAFA', 10)}
          <Path d="M48 80 L56 104 M72 80 L64 104" stroke="#D4D4DA" strokeWidth={1.5} />
          <Rect x="30" y="104" width="14" height="10" rx="2" fill="none" stroke="#D4D4DA" strokeWidth={1.4} />
        </G>
      );
    case 'scrubs':
      return (
        <G>
          <Path d={TORSO} fill={color} />
          <Path d="M51 80 L60 94 L69 80 Z" fill={skin} />
          <Path d="M51 80 L60 94 L69 80" stroke={dark} strokeWidth={1.8} fill="none" />
        </G>
      );
    case 'blazer':
    case 'suit':
      return (
        <G>
          <Path d={TORSO} fill={under} />
          {collar(shade(under, 0.92))}
          {look.extras.includes('tie') ? <Path d="M58 88 L62 88 L64 112 L60 117 L56 112 Z" fill="#8C2F39" /> : null}
          <Path d="M14 124 C14 96 32 80 52 80 L60 116 L58 124 Z M106 124 C106 96 88 80 68 80 L60 116 L62 124 Z" fill={color} />
          <Path d="M52 80 L57 98 L50 94 Z M68 80 L63 98 L70 94 Z" fill={dark} />
          {outfit === 'blazer' ? <Path d="M78 100 h9" stroke={dark} strokeWidth={2} strokeLinecap="round" /> : null}
        </G>
      );
    case 'cardigan':
      return (
        <G>
          <Path d={TORSO} fill={under} />
          {panels(color, 14)}
          {[96, 106, 116].map((y) => (
            <Circle key={y} cx="52.5" cy={y} r="1.3" fill={dark} />
          ))}
        </G>
      );
    case 'hoodie':
      return (
        <G>
          <Path d={TORSO} fill={color} />
          <Path d="M40 84 C42 72 78 72 80 84 C72 92 48 92 40 84 Z" fill={dark} />
          <Path d="M52 84 L60 92 L68 84 Z" fill={skin} />
          <Line x1="55" y1="90" x2="54" y2="104" stroke="#F2F2F2" strokeWidth={1.4} strokeLinecap="round" />
          <Line x1="65" y1="90" x2="66" y2="104" stroke="#F2F2F2" strokeWidth={1.4} strokeLinecap="round" />
          <Path d="M44 112 h32 v10 h-32 Z" fill={dark} opacity={0.4} />
        </G>
      );
    case 'flannel':
      return (
        <G>
          <Path d={TORSO} fill={color} />
          {[34, 47, 73, 86].map((x) => (
            <Line key={x} x1={x} y1={90} x2={x} y2={124} stroke={INK} strokeWidth={2.2} opacity={0.25} />
          ))}
          {[100, 113].map((y) => (
            <Line key={y} x1={18} y1={y} x2={102} y2={y} stroke={INK} strokeWidth={2.2} opacity={0.25} />
          ))}
          <Path d="M52 80 L60 92 L68 80 Z" fill={under} />
          {collar(dark)}
        </G>
      );
    case 'sweater':
      return (
        <G>
          <Path d={TORSO} fill={color} />
          <Path d="M50 81 Q60 89 70 81" stroke={dark} strokeWidth={3} fill="none" />
        </G>
      );
    case 'uniform':
      return (
        <G>
          <Path d={TORSO} fill={color} />
          <Path d="M52 80 L60 92 L68 80 Z" fill={under} />
          {collar(shade(color, 1.2))}
          <Rect x="24" y="86" width="12" height="4" rx="1.5" fill="#E2B33C" />
          <Rect x="84" y="86" width="12" height="4" rx="1.5" fill="#E2B33C" />
        </G>
      );
    case 'jacket':
      return (
        <G>
          <Path d={TORSO} fill={color} />
          <Path d="M52 80 L60 94 L68 80 Z" fill={under} />
          <Line x1="60" y1="94" x2="60" y2="124" stroke={dark} strokeWidth={1.6} />
          {collar(dark)}
        </G>
      );
    case 'shirt':
    default:
      return (
        <G>
          <Path d={TORSO} fill={color} />
          {vNeck}
          {collar(shade(color, 1.15))}
          {[98, 108, 118].map((y) => (
            <Circle key={y} cx="60" cy={y} r="1.1" fill={dark} />
          ))}
        </G>
      );
  }
}

function TorsoExtras({ look }: { look: Look }) {
  const e = look.extras;
  return (
    <G>
      {e.includes('backpack') ? (
        <G stroke="#2B2B36" strokeWidth={5} strokeLinecap="round">
          <Line x1="31" y1="88" x2="36" y2="124" />
          <Line x1="89" y1="88" x2="84" y2="124" />
        </G>
      ) : null}
      {e.includes('lanyard') ? (
        <G>
          <Path d="M53 81 L60 100 L67 81" stroke="#2F6FB0" strokeWidth={1.8} fill="none" />
          <Rect x="55" y="100" width="10" height="13" rx="1.5" fill="#FFFFFF" stroke="#C9CED8" strokeWidth={0.8} />
          <Rect x="57" y="103" width="6" height="2" fill="#2F6FB0" />
        </G>
      ) : null}
      {e.includes('badge') ? (
        <G>
          <Rect x="68" y="96" width="13" height="6" rx="1.5" fill="#FFFFFF" />
          <Rect x="70" y="98" width="7" height="1.6" rx="0.8" fill="#9AA0AA" />
        </G>
      ) : null}
      {e.includes('mic') ? <Circle cx="70" cy="90" r="2" fill="#1A1A1A" /> : null}
    </G>
  );
}

// ---------- hands ----------

function Hand({ pose, from, skin, sleeve, cuff, flip }: { pose: HandPose; from: [number, number]; skin: string; sleeve: string; cuff?: string; flip?: boolean }) {
  const { x, y, kind, rot = 0 } = pose;
  const dx = x - from[0], dy = y - from[1];
  const len = Math.hypot(dx, dy) || 1;
  // Wrist sits a little short of the hand centre, along the forearm.
  const wx = x - (dx / len) * 5, wy = y - (dy / len) * 5;
  const s = flip ? -1 : 1;
  return (
    <G>
      <Line x1={from[0]} y1={from[1]} x2={wx} y2={wy} stroke={sleeve} strokeWidth={11} strokeLinecap="round" />
      {cuff ? <Circle cx={wx} cy={wy} r={5.6} fill={cuff} /> : null}
      <G transform={`rotate(${rot} ${x} ${y})`}>
        {kind === 'open' ? (
          <G fill={skin}>
            <Ellipse cx={x} cy={y} rx={6} ry={6.6} />
            {[-3.6, -1.2, 1.2, 3.6].map((o, i) => (
              <Rect key={i} x={x + o - 1.2} y={y - 11 + Math.abs(o) * 0.5} width={2.4} height={7} rx={1.2} />
            ))}
            <Ellipse cx={x - 6 * s} cy={y + 0.5} rx={1.6} ry={3.4} transform={`rotate(${-35 * s} ${x - 6 * s} ${y + 0.5})`} />
          </G>
        ) : kind === 'thumb' ? (
          <G fill={skin}>
            <Rect x={x - 6} y={y - 4} width={12} height={10} rx={4} />
            <Rect x={x - 2 * s - 1.6} y={y - 12} width={3.4} height={10} rx={1.7} />
          </G>
        ) : kind === 'point' ? (
          <G fill={skin}>
            <Rect x={x - 5.5} y={y - 4} width={11} height={10} rx={4} />
            <Rect x={x - 1.3} y={y - 13} width={2.8} height={10} rx={1.4} />
          </G>
        ) : (
          <Rect x={x - 6} y={y - 5} width={12} height={11} rx={4.5} fill={skin} />
        )}
      </G>
    </G>
  );
}

// ---------- face ----------

function Face({ look, mood, talk, blinking, gaze, brow }: { look: Look; mood: Mood; talk: number; blinking: boolean; gaze: [number, number]; brow: number }) {
  const [gx, gy] = gaze;
  const browC = look.hairColor === '#A9A6AE' ? '#7E7A84' : shade(look.hairColor, 1);
  const lift = brow + (mood === 'attentive' ? -1.6 : mood === 'happy' || mood === 'cheer' ? -0.8 : 0);
  const lb = mood === 'thinking' ? lift - 2.2 : lift;
  const happyEyes = mood === 'cheer';
  return (
    <G>
      {/* brows */}
      <Path d={`M49 ${41 + lb} q4.5 -2.6 9 0`} stroke={browC} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <Path d={`M62 ${41 + lift + (mood === 'thinking' ? 0.8 : 0)} q4.5 -2.6 9 0`} stroke={browC} strokeWidth={2.2} fill="none" strokeLinecap="round" />
      {/* eyes */}
      {blinking || happyEyes ? (
        <Path d="M51 47.5 q2.6 -2.6 5.2 0 M63.8 47.5 q2.6 -2.6 5.2 0" stroke={INK} strokeWidth={2} fill="none" strokeLinecap="round" />
      ) : (
        <G>
          <Ellipse cx={53.6} cy={47} rx={3.2} ry={3.4} fill="#FFFFFF" />
          <Ellipse cx={66.4} cy={47} rx={3.2} ry={3.4} fill="#FFFFFF" />
          <Circle cx={53.6 + gx} cy={47.2 + gy} r={2.2} fill={INK} />
          <Circle cx={66.4 + gx} cy={47.2 + gy} r={2.2} fill={INK} />
          <Circle cx={54.4 + gx} cy={46.3 + gy} r={0.7} fill="#FFFFFF" />
          <Circle cx={67.2 + gx} cy={46.3 + gy} r={0.7} fill="#FFFFFF" />
          {look.gender === 'female' ? <Path d="M50 45 l-1.6 -1.2 M70 45 l1.6 -1.2" stroke={INK} strokeWidth={1} strokeLinecap="round" /> : null}
        </G>
      )}
      {/* nose */}
      <Path d="M60 49.5 q-1.8 3.6 .6 4.4" stroke={shade(look.skin, 0.78)} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      {/* cheeks */}
      <Circle cx="49" cy="54" r="3" fill="#F08A7A" opacity={mood === 'happy' || mood === 'cheer' ? 0.4 : 0.22} />
      <Circle cx="71" cy="54" r="3" fill="#F08A7A" opacity={mood === 'happy' || mood === 'cheer' ? 0.4 : 0.22} />
      {/* mouth */}
      {talk > 0.04 ? (
        <G>
          <Ellipse cx="60" cy="57.5" rx={4.2 + talk * 1.4} ry={1.2 + talk * 4} fill={LIP} />
          <Ellipse cx="60" cy={58 + talk * 2.2} rx={2.6} ry={talk * 1.4} fill="#E86A6A" />
          {talk > 0.35 ? <Rect x="57" y={57.5 - (1.2 + talk * 4) + 0.4} width="6" height="1.4" rx="0.7" fill="#FFFFFF" /> : null}
        </G>
      ) : mood === 'cheer' ? (
        <G>
          <Path d="M52.5 55 Q60 65 67.5 55 Z" fill={LIP} />
          <Path d="M53.6 55.6 Q60 57.6 66.4 55.6 L66 57 Q60 58.8 54 57 Z" fill="#FFFFFF" />
        </G>
      ) : mood === 'thinking' ? (
        <Path d="M56 58 q4 -1.6 8 .4" stroke={LIP} strokeWidth={1.9} fill="none" strokeLinecap="round" />
      ) : mood === 'attentive' ? (
        <Path d="M55.5 56.5 Q60 59.6 64.5 56.5" stroke={LIP} strokeWidth={1.9} fill="none" strokeLinecap="round" />
      ) : (
        <Path d={mood === 'happy' ? 'M53.5 55.5 Q60 62 66.5 55.5' : 'M55 56.5 Q60 60 65 56.5'} stroke={LIP} strokeWidth={2} fill="none" strokeLinecap="round" />
      )}
    </G>
  );
}

function HeadExtras({ look }: { look: Look }) {
  const e = look.extras;
  return (
    <G>
      {e.includes('beard') ? (
        <Path d="M43 50 C43 66 52 70 60 70 C68 70 77 66 77 50 C74 58 68 61 60 61 C52 61 46 58 43 50 Z M54 56 q6 -2.4 12 0 q-6 1.6 -12 0 Z" fill={look.hairColor} opacity={0.92} />
      ) : null}
      {e.includes('glasses') ? (
        <G stroke="#2A2A33" strokeWidth={1.3} fill="none">
          <Rect x="48.6" y="42.6" width="10" height="8.6" rx="3" />
          <Rect x="61.4" y="42.6" width="10" height="8.6" rx="3" />
          <Path d="M58.6 46 q1.4 -1 2.8 0 M48.6 45.6 L43.6 44.6 M71.4 45.6 L76.4 44.6" />
        </G>
      ) : null}
      {e.includes('earrings') ? (
        <G fill="#F5C33B">
          <Circle cx="42.6" cy="55" r="1.6" />
          <Circle cx="77.4" cy="55" r="1.6" />
        </G>
      ) : null}
      {e.includes('cap') ? (
        <G>
          <Path d="M41 41 C41 23 79 23 79 41 Z" fill={look.color} />
          <Path d="M39 41 Q60 35 85 41 L85 44 Q60 39 39 44 Z" fill={shade(look.color, 0.7)} />
          <Rect x="56" y="31" width="8" height="5" rx="1" fill="#E2B33C" />
        </G>
      ) : null}
      {e.includes('headset') ? (
        <G>
          <Path d="M41 47 C39 21 81 21 79 47" stroke="#2B2B36" strokeWidth={2.4} fill="none" />
          <Rect x="38.5" y="43" width="5" height="9" rx="2.4" fill="#2B2B36" />
          <Rect x="76.5" y="43" width="5" height="9" rx="2.4" fill="#2B2B36" />
          <Path d="M41 52 Q43 60 52 59" stroke="#2B2B36" strokeWidth={1.6} fill="none" strokeLinecap="round" />
          <Circle cx="52.5" cy="59" r="1.6" fill="#2B2B36" />
        </G>
      ) : null}
    </G>
  );
}

/**
 * The whole figure. `head` moves the head (nod, tilt); `hands` are positions in
 * the 120 box, or null to rest them out of frame.
 */
export function Person({
  look,
  mood,
  talk,
  blinking,
  gaze,
  brow,
  head,
  breathe,
  hands,
}: {
  look: Look;
  mood: Mood;
  talk: number;
  blinking: boolean;
  gaze: [number, number];
  brow: number;
  head: { dx: number; dy: number; tilt: number };
  breathe: number;
  hands: { left: HandPose; right: HandPose };
}) {
  const sleeve = sleeveOf(look);
  const cuff = look.outfit === 'apron' || look.outfit === 'labcoat' ? undefined : shade(sleeve, 0.85);
  const female = look.gender === 'female';
  return (
    <G transform={`translate(0 ${breathe})`}>
      <Clothes look={look} />
      <TorsoExtras look={look} />
      <G transform={`translate(${head.dx} ${head.dy}) rotate(${head.tilt} 60 66)`}>
        <HairBack hair={look.hair} c={look.hairColor} />
        <Path d="M53.5 58 h13 v14 q-6.5 4 -13 0 Z" fill={shade(look.skin, 0.9)} />
        <Ellipse cx="42.6" cy="49" rx="3" ry="4.4" fill={look.skin} />
        <Ellipse cx="77.4" cy="49" rx="3" ry="4.4" fill={look.skin} />
        <Ellipse cx="60" cy="46" rx="17" ry={female ? 19 : 19.6} fill={look.skin} />
        <HairFront hair={look.hair} c={look.hairColor} female={female} />
        <Face look={look} mood={mood} talk={talk} blinking={blinking} gaze={gaze} brow={brow} />
        <HeadExtras look={look} />
      </G>
      <Hand pose={hands.left} from={[24, 126]} skin={look.skin} sleeve={sleeve} cuff={cuff} flip />
      <Hand pose={hands.right} from={[96, 126]} skin={look.skin} sleeve={sleeve} cuff={cuff} />
    </G>
  );
}
