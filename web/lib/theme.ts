/**
 * Aparência: modo, cor de destaque, fundo, fonte, cantos, densidade e tamanho do texto.
 * Fica no localStorage deste aparelho; `THEME_BOOT` aplica antes da primeira pintura.
 * Fonte, cantos, densidade e fundo viram atributos `data-*` no <html>; o globals.css decide o resto.
 */
export type Mode = 'light' | 'dark' | 'auto';
export type Size = 'small' | 'normal' | 'large' | 'xlarge';
export type Surface = 'white' | 'cream' | 'gray' | 'blue';
export type Font = 'system' | 'serif' | 'rounded' | 'mono';
export type Radius = 'square' | 'soft' | 'round';
export type Density = 'compact' | 'normal' | 'roomy';
export type Theme = { mode: Mode; accent: string; size: Size; surface: Surface; font: Font; radius: Radius; density: Density };

export const THEME_KEY = 'planner-theme';
export const DEFAULT_THEME: Theme = {
  mode: 'light', accent: '#1f5fd1', size: 'normal', surface: 'white', font: 'system', radius: 'soft', density: 'normal',
};

export const ACCENTS: { name: string; value: string }[] = [
  { name: 'Azul', value: '#1f5fd1' },
  { name: 'Verde', value: '#15803d' },
  { name: 'Turquesa', value: '#0f766e' },
  { name: 'Roxo', value: '#7c3aed' },
  { name: 'Rosa', value: '#be185d' },
  { name: 'Laranja', value: '#c2410c' },
  { name: 'Vermelho', value: '#b91c1c' },
  { name: 'Grafite', value: '#374151' },
];

export const MODES: [Mode, string][] = [['light', 'Claro'], ['dark', 'Escuro'], ['auto', 'Automático']];
export const SIZES: Record<Size, { label: string; px: number }> = {
  small: { label: 'Pequeno', px: 15 },
  normal: { label: 'Normal', px: 17 },
  large: { label: 'Grande', px: 19 },
  xlarge: { label: 'Extra grande', px: 21 },
};
export const SURFACES: [Surface, string][] = [['white', 'Branco'], ['cream', 'Creme'], ['gray', 'Cinza'], ['blue', 'Azulado']];
export const FONTS: [Font, string][] = [['system', 'Padrão'], ['serif', 'Com serifa'], ['rounded', 'Arredondada'], ['mono', 'Monoespaçada']];
export const RADII: [Radius, string][] = [['square', 'Retos'], ['soft', 'Suaves'], ['round', 'Bem redondos']];
export const DENSITIES: [Density, string][] = [['compact', 'Compacta'], ['normal', 'Normal'], ['roomy', 'Espaçosa']];

/** Combinações prontas: trocam vários ajustes de uma vez. */
export const PRESETS: { name: string; theme: Partial<Theme> }[] = [
  { name: 'Padrão', theme: DEFAULT_THEME },
  { name: 'Oceano', theme: { accent: '#0f766e', surface: 'blue', radius: 'round', font: 'rounded' } },
  { name: 'Papel', theme: { accent: '#c2410c', surface: 'cream', radius: 'soft', font: 'serif' } },
  { name: 'Floresta', theme: { accent: '#15803d', surface: 'gray', radius: 'soft', font: 'system' } },
  { name: 'Técnico', theme: { accent: '#374151', surface: 'white', radius: 'square', font: 'mono', density: 'compact' } },
  { name: 'Noite', theme: { mode: 'dark', accent: '#7c3aed', radius: 'round' } },
];

const HEX = /^#[0-9a-fA-F]{6}$/;
const pick = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.includes(value as T) ? (value as T) : fallback;

export function loadTheme(): Theme {
  try {
    const raw = JSON.parse(localStorage.getItem(THEME_KEY) || '{}');
    const d = DEFAULT_THEME;
    return {
      mode: pick(raw.mode, MODES.map((o) => o[0]), d.mode),
      accent: HEX.test(raw.accent) ? raw.accent : d.accent,
      size: pick(raw.size, Object.keys(SIZES) as Size[], d.size),
      surface: pick(raw.surface, SURFACES.map((o) => o[0]), d.surface),
      font: pick(raw.font, FONTS.map((o) => o[0]), d.font),
      radius: pick(raw.radius, RADII.map((o) => o[0]), d.radius),
      density: pick(raw.density, DENSITIES.map((o) => o[0]), d.density),
    };
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  const dark = theme.mode === 'dark' || (theme.mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.surface = theme.surface;
  root.dataset.font = theme.font;
  root.dataset.radius = theme.radius;
  root.dataset.density = theme.density;
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--fs', `${SIZES[theme.size].px}px`);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#14161a' : '#ffffff');
}

export function saveTheme(theme: Theme) {
  localStorage.setItem(THEME_KEY, JSON.stringify(theme));
  applyTheme(theme);
}

/** Script inline do <head>: mesma ideia de applyTheme, sem esperar o React. Valores inválidos são ignorados. */
export const THEME_BOOT = `(function(){try{var t=JSON.parse(localStorage.getItem('${THEME_KEY}')||'{}');var r=document.documentElement,D=r.dataset;var d=t.mode==='dark'||(t.mode==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches);D.theme=d?'dark':'light';['surface','font','radius','density'].forEach(function(k){if(/^[a-z]+$/.test(t[k]||''))D[k]=t[k]});if(/^#[0-9a-fA-F]{6}$/.test(t.accent))r.style.setProperty('--accent',t.accent);var s={small:15,normal:17,large:19,xlarge:21}[t.size];if(s)r.style.setProperty('--fs',s+'px')}catch(e){}})()`;
