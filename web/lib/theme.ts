/**
 * Aparência: modo (claro/escuro/automático), cor de destaque e tamanho do texto.
 * Fica no localStorage deste aparelho; `THEME_BOOT` aplica antes da primeira pintura.
 */
export type Mode = 'auto' | 'light' | 'dark';
export type Size = 'small' | 'normal' | 'large' | 'xlarge';
export type Theme = { mode: Mode; accent: string; size: Size };

export const THEME_KEY = 'planner-theme';
export const DEFAULT_THEME: Theme = { mode: 'auto', accent: '#1f5fd1', size: 'normal' };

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

export const SIZES: Record<Size, { label: string; px: number }> = {
  small: { label: 'Pequeno', px: 15 },
  normal: { label: 'Normal', px: 17 },
  large: { label: 'Grande', px: 19 },
  xlarge: { label: 'Extra grande', px: 21 },
};

const HEX = /^#[0-9a-fA-F]{6}$/;

export function loadTheme(): Theme {
  try {
    const raw = JSON.parse(localStorage.getItem(THEME_KEY) || '{}');
    return {
      mode: ['auto', 'light', 'dark'].includes(raw.mode) ? raw.mode : DEFAULT_THEME.mode,
      accent: HEX.test(raw.accent) ? raw.accent : DEFAULT_THEME.accent,
      size: raw.size in SIZES ? raw.size : DEFAULT_THEME.size,
    };
  } catch {
    return DEFAULT_THEME;
  }
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement;
  const dark = theme.mode === 'dark' || (theme.mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  root.dataset.theme = dark ? 'dark' : 'light';
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--fs', `${SIZES[theme.size].px}px`);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#14161a' : '#ffffff');
}

export function saveTheme(theme: Theme) {
  localStorage.setItem(THEME_KEY, JSON.stringify(theme));
  applyTheme(theme);
}

/** Texto do script inline do <head>: mesma lógica de applyTheme, sem esperar o React. */
export const THEME_BOOT = `(function(){try{var t=JSON.parse(localStorage.getItem('${THEME_KEY}')||'{}');var r=document.documentElement;var d=t.mode==='dark'||((t.mode==null||t.mode==='auto')&&matchMedia('(prefers-color-scheme: dark)').matches);r.dataset.theme=d?'dark':'light';if(/^#[0-9a-fA-F]{6}$/.test(t.accent))r.style.setProperty('--accent',t.accent);var s={small:15,normal:17,large:19,xlarge:21}[t.size];if(s)r.style.setProperty('--fs',s+'px')}catch(e){}})()`;
