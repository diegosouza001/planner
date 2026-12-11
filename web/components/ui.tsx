'use client';

import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

// Last answer per endpoint, kept for the tab's life (a logout reloads the page). A page
// revisited shows it at once while the fresh answer loads, instead of a spinner.
const cache = new Map<string, unknown>();

/** Loads a GET endpoint; `reload` refetches after a change. */
export function useData<T = any>(path: string | null) {
  const [data, setData] = useState<T | null>(() => (path ? (cache.get(path) as T) ?? null : null));
  const [error, setError] = useState('');
  const latest = useRef(path);
  latest.current = path;

  const reload = useCallback(async () => {
    if (!path) return;
    try {
      const result = await api<T>(path);
      // A slow answer for a month or tab already left behind is dropped.
      cache.set(path, result);
      if (latest.current !== path) return;
      setData(result);
      setError('');
    } catch (e) {
      if (latest.current === path) setError((e as Error).message);
    }
  }, [path]);

  useEffect(() => {
    setData(path ? (cache.get(path) as T) ?? null : null);
    void reload();
  }, [reload]);

  return { data, error, reload };
}

/** Runs a change and reports a refusal instead of losing it. */
export async function attempt(change: () => Promise<unknown>) {
  try {
    await change();
    return true;
  } catch (e) {
    alert((e as Error).message);
    return false;
  }
}

export function Page({ title, actions, children }: { title: string; actions?: ReactNode; children: ReactNode }) {
  return (
    <>
      <header className="page-head">
        <h1>{title}</h1>
        <div className="row">{actions}</div>
      </header>
      {children}
    </>
  );
}

/** Initial in a coloured circle; without a colour one is picked from the name, stable per name. */
const AVATAR_COLORS = ['#1f5fd1', '#0f766e', '#7c3aed', '#be185d', '#c2410c', '#15803d', '#0369a1', '#a16207'];
export function Avatar({ name, color, size = 'sm' }: { name: string; color?: string | null; size?: 'sm' | 'md' }) {
  const text = String(name ?? '').trim();
  let hash = 0;
  for (const ch of text) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return (
    <span className={`avatar ${size}`} style={{ background: color || AVATAR_COLORS[hash % AVATAR_COLORS.length] }} aria-hidden>
      {text.charAt(0).toUpperCase() || '?'}
    </span>
  );
}

/** A titled group of rows inside one card. */
export function Section({ title, count, tone, children }: { title?: string; count?: number; tone?: 'bad' | 'accent'; children: ReactNode }) {
  return (
    <section className="section">
      {title && (
        <h2 className={`section-title ${tone ?? ''}`}>
          {title}
          {count != null && <span className="section-count">{count}</span>}
        </h2>
      )}
      <ul className="sheet">{children}</ul>
    </section>
  );
}

export function State({ error, loading, empty }: { error?: string; loading?: boolean; empty?: string }) {
  if (error) return <p className="state error">{error}</p>;
  if (loading) return <p className="state">Carregando…</p>;
  return empty ? <p className="state">{empty}</p> : null;
}

export function Tabs<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="tabs" role="tablist">
      {options.map(([key, label]) => (
        <button key={key} role="tab" aria-selected={value === key} onClick={() => onChange(key)}>
          {label}
        </button>
      ))}
    </div>
  );
}

export type Option = { value: string | number; label: string };
export type Field = {
  name: string;
  label: string;
  type?: 'text' | 'textarea' | 'date' | 'time' | 'number' | 'select' | 'checkbox' | 'multi' | 'tel' | 'email' | 'color' | 'datetime-local';
  options?: Option[];
  required?: boolean;
  show?: (values: Values) => boolean;
};
export type Values = Record<string, any>;

export function FormModal({ title, fields, initial, onSubmit, onDelete, onClose }: {
  title: string;
  fields: Field[];
  initial: Values;
  onSubmit: (values: Values) => Promise<unknown>;
  onDelete?: () => Promise<unknown>;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [values, setValues] = useState<Values>(initial);
  const [busy, setBusy] = useState(false);
  const set = (name: string, value: unknown) => setValues((v) => ({ ...v, [name]: value }));

  useEffect(() => dialog.current?.showModal(), []);

  // A tap on the backdrop closes the modal. The dialog has no padding of its own
  // (the form carries it), so only the backdrop reports the dialog as target; a
  // press that starts inside (selecting text) and ends outside does not count.
  const pressedOutside = useRef(false);
  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  function closeFromBackdrop() {
    if (busy) return;
    if (dirty && !confirm('Descartar as alterações?')) return;
    onClose();
  }

  async function run(change: () => Promise<unknown>) {
    setBusy(true);
    const ok = await attempt(change);
    setBusy(false);
    if (ok) onClose();
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void run(() => onSubmit(values));
  }

  return (
    <dialog
      ref={dialog}
      onClose={onClose}
      onPointerDown={(e) => { pressedOutside.current = e.target === e.currentTarget; }}
      onClick={(e) => {
        if (pressedOutside.current && e.target === e.currentTarget) closeFromBackdrop();
        pressedOutside.current = false;
      }}
    >
      <form onSubmit={submit}>
        <h2>{title}</h2>
        {fields.filter((f) => !f.show || f.show(values)).map((f) => {
          if (f.type === 'checkbox') {
            return (
              <label key={f.name} className="check">
                <input type="checkbox" checked={!!values[f.name]} onChange={(e) => set(f.name, e.target.checked)} />
                {f.label}
              </label>
            );
          }
          if (f.type === 'multi') {
            const chosen: (string | number)[] = values[f.name] ?? [];
            return (
              <fieldset key={f.name}>
                <legend>{f.label}</legend>
                {f.options?.map((o) => (
                  <label key={o.value} className="check">
                    <input
                      type="checkbox"
                      checked={chosen.includes(o.value)}
                      onChange={(e) => set(f.name, e.target.checked ? [...chosen, o.value] : chosen.filter((c) => c !== o.value))}
                    />
                    {o.label}
                  </label>
                ))}
              </fieldset>
            );
          }
          const common = {
            required: f.required,
            value: values[f.name] ?? '',
            onChange: (e: { target: { value: string } }) => set(f.name, e.target.value),
          };
          return (
            <label key={f.name}>
              {f.label}
              {f.type === 'textarea' ? (
                <textarea rows={5} {...common} />
              ) : f.type === 'select' ? (
                <select {...common}>
                  {f.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              ) : (
                <input type={f.type ?? 'text'} step={f.type === 'number' ? 'any' : undefined} {...common} />
              )}
            </label>
          );
        })}
        <div className="form-actions">
          {onDelete && (
            <button type="button" className="danger" disabled={busy} onClick={() => confirm('Excluir?') && void run(onDelete)}>
              Excluir
            </button>
          )}
          <span className="grow" />
          <button type="button" onClick={onClose}>Cancelar</button>
          <button type="submit" className="primary" disabled={busy}>Salvar</button>
        </div>
      </form>
    </dialog>
  );
}
