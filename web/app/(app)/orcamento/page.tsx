'use client';

import { useState } from 'react';
import { Icon } from '@/components/icons';
import { type Field, FormModal, Page, State, useData, type Values } from '@/components/ui';
import { api } from '@/lib/api';
import { dayLabel, money, monthLabel, shiftMonth, today } from '@/lib/format';

export default function Budget() {
  const [month, setMonth] = useState(today().slice(0, 7));
  const entries = useData(`/budget?month=${month}`);
  const summary = useData(`/budget/summary?month=${month}`);
  const meta = useData('/budget/categories?lang=pt-BR');
  const [editing, setEditing] = useState<Values | null>(null);

  const list: any[] = entries.data?.data ?? [];
  const totals = summary.data?.data;
  const categories: any[] = meta.data?.data ?? [];
  const expense = categories.filter((c) => c.type === 'expense');
  const income = categories.filter((c) => c.type === 'income');
  const label = (key: string) => categories.find((c) => c.key === key)?.label ?? key;
  const reload = () => Promise.all([entries.reload(), summary.reload()]);
  const toOptions = (items: any[]) => items.map((c) => ({ value: c.key, label: c.label ?? c.name }));

  const fields: Field[] = [
    { name: 'kind', label: 'Tipo', type: 'select', options: [{ value: 'expense', label: 'Saída' }, { value: 'income', label: 'Entrada' }] },
    { name: 'title', label: 'Descrição', required: true },
    { name: 'value', label: 'Valor (R$)', type: 'number', required: true },
    { name: 'expenseCategory', label: 'Categoria', type: 'select', options: toOptions(expense), show: (v) => v.kind === 'expense' },
    { name: 'incomeCategory', label: 'Categoria', type: 'select', options: toOptions(income), show: (v) => v.kind === 'income' },
    { name: 'date', label: 'Data', type: 'date', required: true },
  ];

  function open(entry?: any) {
    const kind = entry && entry.amount > 0 ? 'income' : 'expense';
    setEditing({
      id: entry?.id,
      kind,
      title: entry?.title ?? '',
      value: entry ? Math.abs(entry.amount) : '',
      date: entry?.date ?? (month === today().slice(0, 7) ? today() : `${month}-01`),
      expenseCategory: kind === 'expense' && entry ? entry.category : expense[0]?.key,
      incomeCategory: kind === 'income' && entry ? entry.category : income[0]?.key,
    });
  }

  async function save(v: Values) {
    const amount = Math.abs(Number(v.value));
    const body = {
      title: v.title,
      amount: v.kind === 'expense' ? -amount : amount,
      category: v.kind === 'expense' ? v.expenseCategory : v.incomeCategory,
      date: v.date,
    };
    await api(v.id ? `/budget/${v.id}` : '/budget', v.id ? 'PUT' : 'POST', body);
    await reload();
  }

  return (
    <Page
      title="Orçamento"
      actions={
        <>
          <div className="month-switch">
            <button aria-label="Mês anterior" onClick={() => setMonth(shiftMonth(month, -1))}><Icon name="chevronLeft" /></button>
            <strong>{monthLabel(month)}</strong>
            <button aria-label="Próximo mês" onClick={() => setMonth(shiftMonth(month, 1))}><Icon name="chevron" /></button>
          </div>
          <button className="primary with-icon" disabled={!meta.data} onClick={() => open()}><Icon name="plus" />Lançamento</button>
        </>
      }
    >
      {totals && (
        <div className="stats three">
          <div className="stat"><strong className="good">{money(totals.income)}</strong><span>Entradas</span></div>
          <div className="stat"><strong className="bad">{money(Math.abs(totals.expenses))}</strong><span>Saídas</span></div>
          <div className={`stat ${totals.balance < 0 ? 'bad' : ''}`}>
            <strong className={totals.balance < 0 ? 'bad' : ''}>{money(totals.balance)}</strong><span>Saldo</span>
          </div>
          {totals.income > 0 && (
            <div className="spend-bar" role="img" aria-label={`Gasto ${Math.round((Math.abs(totals.expenses) / totals.income) * 100)}% das entradas`}>
              <span style={{ width: `${Math.min(100, (Math.abs(totals.expenses) / totals.income) * 100)}%` }} />
              <small>{Math.round((Math.abs(totals.expenses) / totals.income) * 100)}% das entradas já foram gastos</small>
            </div>
          )}
        </div>
      )}
      <State
        error={entries.error || summary.error || meta.error}
        loading={!entries.data}
        empty={entries.data && !list.length ? 'Nenhum lançamento neste mês.' : ''}
      />
      {(() => {
        // Entries grouped by day, newest day first; each day shows its net total.
        const days = new Map<string, any[]>();
        for (const e of [...list].sort((a, b) => b.date.localeCompare(a.date))) days.set(e.date, [...(days.get(e.date) ?? []), e]);
        return [...days].map(([day, items]) => {
          const net = items.reduce((sum, e) => sum + e.amount, 0);
          return (
            <section key={day} className="section">
              <h2 className="section-title">
                {dayLabel(day)}
                <span className={`section-sum ${net < 0 ? 'bad' : 'good'}`}>{money(net)}</span>
              </h2>
              <ul className="sheet">
                {items.map((e, i) => {
                  const recurring = !!e.is_recurring || !!e.recurrence_parent_id;
                  return (
                    <li key={`${e.id}-${i}`} className="tile">
                      <span className={`money-dot ${e.amount < 0 ? 'out' : 'in'}`} aria-hidden>{e.amount < 0 ? '−' : '+'}</span>
                      <button className="tile-main" disabled={!meta.data || recurring} onClick={() => open(e)}>
                        <strong>{e.title}</strong>
                        <span className="meta">
                          <span className="chip">{label(e.category)}</span>
                          {recurring && <span className="chip"><Icon name="repeat" />Recorrente</span>}
                        </span>
                      </button>
                      <strong className={`amount ${e.amount < 0 ? 'bad' : 'good'}`}>{money(e.amount)}</strong>
                    </li>
                  );
                })}
              </ul>
            </section>
          );
        });
      })()}
      {editing && (
        <FormModal
          title={editing.id ? 'Editar lançamento' : 'Novo lançamento'}
          fields={fields}
          initial={editing}
          onSubmit={save}
          onDelete={editing.id ? async () => { await api(`/budget/${editing.id}`, 'DELETE'); await reload(); } : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
