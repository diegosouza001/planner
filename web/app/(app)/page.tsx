'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/components/icons';
import { useSession } from '@/components/session';
import { State, useData } from '@/components/ui';
import { brDate, dayLabel, localParts, money, today } from '@/lib/format';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

/** A dashboard card: its heading links to the full page, the body stays plain text. */
function Panel({ area, icon, title, href, children }: {
  area: string; icon: IconName; title: string; href: string; children: ReactNode;
}) {
  return (
    <section className="panel" style={{ gridArea: area }}>
      <Link href={href} className="panel-head">
        <span className="panel-icon"><Icon name={icon} /></span>
        <h2>{title}</h2>
        <span className="panel-more">Ver tudo <Icon name="chevron" /></span>
      </Link>
      {children}
    </section>
  );
}

function Stat({ href, value, label, tone }: { href: string; value: ReactNode; label: string; tone?: 'bad' | 'good' }) {
  return (
    <Link href={href} className={`stat ${tone ?? ''}`}>
      <strong>{value}</strong>
      <span>{label}</span>
    </Link>
  );
}

const PRIORITY: Record<string, string> = { urgent: 'Urgente', high: 'Alta', medium: 'Média', low: 'Baixa' };

function dueLabel(due: string) {
  const now = today();
  if (due < now) return { text: `Atrasada · ${brDate(due)}`, tone: 'bad' };
  if (due === now) return { text: 'Hoje', tone: 'warn' };
  return { text: dayLabel(due), tone: '' };
}

export default function Dashboard() {
  const { me } = useSession();
  const { data, error } = useData('/dashboard');
  if (!data) return <State error={error} loading />;

  const events: any[] = (data.upcomingEvents ?? []).slice(0, 6);
  const tasks: any[] = (data.urgentTasks ?? []).slice(0, 5);
  const birthdays: any[] = (data.birthdays ?? []).slice(0, 4);
  const notes: any[] = (data.pinnedNotes ?? []).slice(0, 3);
  const overdue = data.overdueTaskCount ?? 0;

  // Events grouped under their local day, in the order the server sends them.
  const days: { day: string; items: { e: any; time: string }[] }[] = [];
  for (const e of events) {
    const { day, time } = localParts(e.start_datetime);
    const last = days.at(-1);
    if (last?.day === day) last.items.push({ e, time });
    else days.push({ day, items: [{ e, time }] });
  }

  const date = new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="dash">
      <header className="dash-hero">
        <p className="dash-date">{date}</p>
        <h1>{greeting()}, {me.display_name}</h1>
      </header>

      <div className="stats">
        <Stat href="/tarefas" value={data.openTaskCount ?? '–'} label="tarefas abertas" />
        <Stat href="/tarefas" value={overdue} label={overdue === 1 ? 'atrasada' : 'atrasadas'} tone={overdue ? 'bad' : undefined} />
        <Stat href="/tarefas" value={data.tasksDoneToday ?? 0} label="feitas hoje" tone="good" />
        {data.budget ? (
          <Stat
            href="/orcamento" value={money(data.budget.balance)} label="saldo do mês"
            tone={data.budget.balance < 0 ? 'bad' : 'good'}
          />
        ) : (
          <Stat href="/aniversarios" value={data.birthdaySoonCount ?? 0} label="aniversários em 3 dias" />
        )}
      </div>

      <div className="dash-grid">
        <Panel area="agenda" icon="calendar" title="Agenda" href="/calendario">
          {days.map(({ day, items }) => (
            <div key={day} className="agenda-day">
              <h3 className={day === today() ? 'is-today' : undefined}>{dayLabel(day)}</h3>
              <ul className="agenda">
                {items.map(({ e, time }, i) => (
                  <li key={`${e.id}-${i}`}>
                    <span className="agenda-time">{e.all_day || !time ? 'Dia todo' : time}</span>
                    <span className="agenda-bar" style={{ background: e.color || e.cal_color || undefined }} />
                    <span className="agenda-title">{e.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <State empty={events.length ? '' : 'Nada marcado nos próximos dias.'} />
        </Panel>

        <Panel area="tasks" icon="tasks" title="Tarefas" href="/tarefas">
          <ul className="rows">
            {tasks.map((t) => {
              const due = t.due_date ? dueLabel(t.due_date) : null;
              return (
                <li key={t.id}>
                  <span className={`prio prio-${t.priority || 'none'}`} title={PRIORITY[t.priority] ?? 'Sem prioridade'} />
                  <span className="rows-main">
                    <strong>{t.title}</strong>
                    {(due || PRIORITY[t.priority]) && (
                      <small className={due?.tone}>
                        {[due?.text, t.due_time, PRIORITY[t.priority]].filter(Boolean).join(' · ')}
                      </small>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <State empty={tasks.length ? '' : 'Tudo em dia. 🎉'} />
        </Panel>

        <Panel area="bday" icon="cake" title="Aniversários" href="/aniversarios">
          <ul className="rows">
            {birthdays.map((b) => (
              <li key={`${b.id}-${b.kind}`}>
                <span className="avatar sm" style={{ background: b.family_user_color || undefined }} aria-hidden>
                  {String(b.name).trim().charAt(0).toUpperCase()}
                </span>
                <span className="rows-main">
                  <strong>{b.name}</strong>
                  <small>
                    {brDate(b.next_date ?? b.next_birthday).slice(0, 5)}
                    {b.kind === 'name_day' ? ' · dia do nome' : b.next_age ? ` · faz ${b.next_age} anos` : ''}
                  </small>
                </span>
                <span className={`badge ${b.days_until === 0 ? 'hot' : ''}`}>
                  {b.days_until === 0 ? 'Hoje' : b.days_until === 1 ? 'Amanhã' : `em ${b.days_until} dias`}
                </span>
              </li>
            ))}
          </ul>
          <State empty={birthdays.length ? '' : 'Nenhum aniversário cadastrado.'} />
        </Panel>

        <Panel area="notes" icon="note" title="Notas fixadas" href="/notas">
          <div className="mini-notes">
            {notes.map((n) => (
              <article key={n.id} className="mini-note" style={{ borderColor: n.color || undefined }}>
                {n.title && <strong>{n.title}</strong>}
                <p>{n.content}</p>
              </article>
            ))}
          </div>
          <State empty={notes.length ? '' : 'Nenhuma nota fixada.'} />
        </Panel>
      </div>
    </div>
  );
}
