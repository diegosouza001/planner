'use client';

import { useEffect, useState } from 'react';
import { Page } from '@/components/ui';
import { ACCENTS, DEFAULT_THEME, type Mode, SIZES, type Size, type Theme, loadTheme, saveTheme } from '@/lib/theme';

const MODES: [Mode, string][] = [['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']];

export default function Appearance() {
  const [theme, setTheme] = useState<Theme>(DEFAULT_THEME);
  useEffect(() => setTheme(loadTheme()), []);

  function change(patch: Partial<Theme>) {
    const next = { ...theme, ...patch };
    setTheme(next);
    saveTheme(next);
  }

  return (
    <Page title="Aparência" actions={<button onClick={() => change(DEFAULT_THEME)}>Restaurar padrão</button>}>
      <section className="card theme-block">
        <h2>Modo</h2>
        <div className="theme-options" role="radiogroup" aria-label="Modo">
          {MODES.map(([value, label]) => (
            <button key={value} role="radio" aria-checked={theme.mode === value} onClick={() => change({ mode: value })}>{label}</button>
          ))}
        </div>
      </section>

      <section className="card theme-block">
        <h2>Cor de destaque</h2>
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
      </section>

      <section className="card theme-block">
        <h2>Tamanho do texto</h2>
        <div className="theme-options" role="radiogroup" aria-label="Tamanho do texto">
          {(Object.keys(SIZES) as Size[]).map((value) => (
            <button key={value} role="radio" aria-checked={theme.size === value} onClick={() => change({ size: value })}>{SIZES[value].label}</button>
          ))}
        </div>
      </section>

      <section className="card theme-block">
        <h2>Prévia</h2>
        <div className="row">
          <button className="primary">Botão principal</button>
          <button>Botão comum</button>
          <span className="badge hot">Destaque</span>
        </div>
      </section>
      <p className="theme-note">As escolhas valem só neste aparelho.</p>
    </Page>
  );
}
