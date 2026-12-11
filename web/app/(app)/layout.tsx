'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { type Session, SessionContext } from '@/components/session';
import { Icon, type IconName } from '@/components/icons';
import { ToolHost } from '@/components/tool-view';
import { State } from '@/components/ui';
import { api } from '@/lib/api';
import { TOOLS } from '@/lib/tools';

// `only` keeps an item to one orientation: the portrait bar has room for one office entry.
type NavItem = { href: string; icon: IconName; label: string; short?: string; only?: 'landscape' | 'portrait' };

// Grouped in the sidebar (landscape); one flat bar along the bottom in portrait.
const NAV: { title: string; items: NavItem[] }[] = [
  {
    title: 'Dia a dia',
    items: [
      { href: '/', icon: 'home', label: 'Painel' },
      { href: '/calendario', icon: 'calendar', label: 'Calendário', short: 'Agenda' },
      { href: '/tarefas', icon: 'tasks', label: 'Tarefas' },
      { href: '/recompensas', icon: 'trophy', label: 'Prêmios' },
    ],
  },
  {
    title: 'Família',
    items: [
      { href: '/notas', icon: 'note', label: 'Notas' },
      { href: '/aniversarios', icon: 'cake', label: 'Aniversários', short: 'Niver' },
      { href: '/contatos', icon: 'users', label: 'Contatos' },
    ],
  },
  {
    title: 'Casa',
    items: [
      { href: '/saude', icon: 'health', label: 'Saúde' },
      { href: '/orcamento', icon: 'wallet', label: 'Orçamento', short: 'Contas' },
    ],
  },
  {
    title: 'Ajustes',
    items: [{ href: '/aparencia', icon: 'palette', label: 'Aparência', short: 'Tema' }],
  },
  {
    title: 'Escritório',
    items: [
      { href: '/escritorio', icon: 'briefcase', label: 'Escritório', only: 'portrait' },
      ...TOOLS.map((t): NavItem => ({ href: `/escritorio/${t.slug}`, icon: t.icon, label: t.label, only: 'landscape' })),
    ],
  },
];

function isCurrent(path: string, href: string) {
  return href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
}

/**
 * The server writes some texts itself (birthday event titles, budget categories)
 * in the household language. A household that never chose one gets Portuguese
 * and reais; an explicit earlier choice is left alone.
 */
async function adoptPortuguese() {
  const prefs = (await api('/preferences')).data;
  if (prefs.language) return;
  await api('/preferences', 'PUT', { language: 'pt-BR', ...(prefs.currency === 'EUR' ? { currency: 'BRL' } : {}) });
}

export default function AppLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState('');
  // The tapped item is marked at once; the route catches up when the page has rendered.
  const [pending, setPending] = useState<string | null>(null);
  useEffect(() => setPending(null), [path]);
  const shown = pending ?? path;

  useEffect(() => {
    Promise.all([api('/auth/me'), api('/tasks/meta/options')])
      .then(async ([auth, options]) => {
        if (auth.user.role === 'admin') await adoptPortuguese();
        setSession({ me: auth.user, users: options.users });
      })
      .catch((e) => setError(e.message));
  }, []);

  async function logout() {
    await api('/auth/logout', 'POST').catch(() => {});
    location.assign('/login');
  }

  if (!session) return <State error={error} loading />;

  return (
    <SessionContext.Provider value={session}>
      <div className="shell">
        <nav className="nav" aria-label="Principal">
          <div className="nav-head">
            <span className="avatar" style={{ background: session.me.avatar_color || session.me.color || undefined }} aria-hidden>
              {session.me.display_name.trim().charAt(0).toUpperCase()}
            </span>
            <span className="nav-who">
              <small>Planner</small>
              <strong>{session.me.display_name}</strong>
            </span>
          </div>
          {NAV.map((group) => (
            <div className="nav-group" key={group.title}>
              <span className="nav-title">{group.title}</span>
              {group.items.map((item) => (
                <Link
                  key={item.href} href={item.href} aria-label={item.label}
                  className={item.only ? `only-${item.only}` : undefined}
                  aria-current={isCurrent(shown, item.href) ? 'page' : undefined}
                  onClick={() => setPending(item.href)}
                >
                  <Icon name={item.icon} />
                  <span className="label">{item.label}</span>
                  <span className="label-short">{item.short ?? item.label}</span>
                </Link>
              ))}
            </div>
          ))}
          <button className="nav-logout" onClick={logout}>
            <Icon name="logout" />
            <span className="label">Sair</span>
          </button>
        </nav>
        <main>{children}<ToolHost /></main>
      </div>
    </SessionContext.Provider>
  );
}
