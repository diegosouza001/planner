'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { Page } from '@/components/ui';
import {
  ACCENTS, DEFAULT_THEME, DENSITIES, FONTS, MODES, PRESETS, RADII, SIZES, SURFACES, type Size, type Theme,
  loadTheme, saveTheme,
} from '@/lib/theme';

function Choice<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void;
}) {
  return (
    <section className="card theme-block">
      <h2>{label}</h2>
      <div className="theme-options" role="radiogroup" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={v} role="radio" aria-checked={value === v} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return <section className="card theme-block"><h2>{title}</h2>{children}</section>;
}

export default function Appearance() {
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  useEffect(() => setTheme(loadTheme()), []);

  function change(patch: Partial<Theme>) {
    const next = { ...theme, ...patch };
    setTheme(next);
    saveTheme(next);
  }
  const sizes = (Object.keys(SIZES) as Size[]).map((k): [Size, string] => [k, SIZES[k].label]);

  return (
    <Page title="Aparência" actions={<button onClick={() => change(DEFAULT_THEME)}>Restaurar padrão</button>}>
      <Block title="Temas prontos">
        <div className="theme-options">
          {PRESETS.map((p) => <button key={p.name} onClick={() => change({ ...DEFAULT_THEME, ...p.theme })}>{p.name}</button>)}
        </div>
      </Block>

      <Choice label="Modo" value={theme.mode} options={MODES} onChange={(mode) => change({ mode })} />
      <Choice label="Fundo" value={theme.surface} options={SURFACES} onChange={(surface) => change({ surface })} />

      <Block title="Cor de destaque">
        <div className="swatches" role="radiogroup" aria-label="Cor de destaque">
          {ACCENTS.map((a) => (
            <button
              key={a.value} role="radio" aria-checked={theme.accent.toLowerCase() === a.value} aria-label={a.name} title={a.name}
              className="swatch" style={{ background: a.value }} onClick={() => change({ accent: a.value })}
            />
          ))}
        </div>
        <label className="theme-custom">
          Outra cor
          <input type="color" value={theme.accent} onChange={(e) => change({ accent: e.target.value })} />
        </label>
      </Block>

      <Choice label="Fonte" value={theme.font} options={FONTS} onChange={(font) => change({ font })} />
      <Choice label="Tamanho do texto" value={theme.size} options={sizes} onChange={(size) => change({ size })} />
      <Choice label="Cantos" value={theme.radius} options={RADII} onChange={(radius) => change({ radius })} />
      <Choice label="Espaçamento" value={theme.density} options={DENSITIES} onChange={(density) => change({ density })} />

      <Block title="Prévia">
        <div className="row">
          <button className="primary">Botão principal</button>
          <button>Botão comum</button>
          <span className="badge hot">Destaque</span>
        </div>
        <input placeholder="Campo de texto" aria-label="Campo de texto" style={{ marginTop: '.75rem' }} />
      </Block>
      <p className="theme-note">As escolhas valem só neste aparelho.</p>
    </Page>
  );
}
