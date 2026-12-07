// Design tokens from the approved mockup ("Voice Coral" theme).
// Bright fills always carry dark ink text (onFill); the *Text variants are the
// deeper shades used when a colour appears as text, to keep WCAG AA contrast.

export const light = {
  canvas: '#EFEAE3',
  bg: '#FBF7F2',
  surface: '#FFFFFF',
  surface2: '#F3EEE7',
  line: '#E9E2D8',
  lineStrong: '#D3CABE',
  ink: '#1B1A19',
  ink2: '#57524C',
  ink3: '#736D66',
  shadow: 'rgba(27,26,25,0.05)',
  brand: '#FF5A36',
  brandText: '#C2391A',
  brandTint: 'rgba(255,90,54,0.16)',
  brandTint2: 'rgba(255,90,54,0.07)',
  mint: '#2BD9A0',
  mintText: '#0B7A58',
  mintTint: 'rgba(43,217,160,0.20)',
  mintTint2: 'rgba(43,217,160,0.08)',
  lemon: '#FFCC33',
  lemonText: '#8A5F00',
  lemonTint: 'rgba(255,204,51,0.22)',
  sky: '#6CB4FF',
  skyText: '#1F62C2',
  skyTint: 'rgba(108,180,255,0.20)',
  skyTint2: 'rgba(108,180,255,0.08)',
  grape: '#C3AEFF',
  grapeText: '#5E3FC8',
  grapeTint: 'rgba(195,174,255,0.25)',
  grapeTint2: 'rgba(195,174,255,0.10)',
  danger: '#C42B47',
  onFill: '#1B1A19',
};

export type Palette = typeof light;

export const dark: Palette = {
  canvas: '#0B0A09',
  bg: '#141210',
  surface: '#1F1C19',
  surface2: '#2A2622',
  line: '#332E29',
  lineStrong: '#4A443D',
  ink: '#F6F1EA',
  ink2: '#C2BAB0',
  ink3: '#9A9187',
  shadow: 'rgba(0,0,0,0.30)',
  brand: '#FF6B4A',
  brandText: '#FF9478',
  brandTint: 'rgba(255,107,74,0.22)',
  brandTint2: 'rgba(255,107,74,0.09)',
  mint: '#3BE3AE',
  mintText: '#5CEBBD',
  mintTint: 'rgba(59,227,174,0.22)',
  mintTint2: 'rgba(59,227,174,0.09)',
  lemon: '#FFD452',
  lemonText: '#FFD966',
  lemonTint: 'rgba(255,212,82,0.18)',
  sky: '#7DBEFF',
  skyText: '#95CBFF',
  skyTint: 'rgba(125,190,255,0.22)',
  skyTint2: 'rgba(125,190,255,0.09)',
  grape: '#C9B6FF',
  grapeText: '#C4B0FF',
  grapeTint: 'rgba(201,182,255,0.22)',
  grapeTint2: 'rgba(201,182,255,0.09)',
  danger: '#FF7D94',
  onFill: '#1B1A19',
};

export type Accent = 'brand' | 'mint' | 'lemon' | 'sky' | 'grape';

export function accent(p: Palette, a: Accent) {
  return {
    fill: p[a],
    text: p[`${a}Text` as keyof Palette],
    tint: p[`${a}Tint` as keyof Palette],
    tint2: (p[`${a}Tint2` as keyof Palette] ?? p[`${a}Tint` as keyof Palette]) as string,
  };
}

export const font = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};
