'use client';

import { useState } from 'react';
import { Icon } from '@/components/icons';
import { Avatar, type Field, FormModal, Page, Section, State, useData, type Values } from '@/components/ui';
import { api } from '@/lib/api';

const FIELDS: Field[] = [
  { name: 'name', label: 'Nome', required: true },
  { name: 'phone', label: 'Telefone', type: 'tel' },
  { name: 'email', label: 'E-mail', type: 'email' },
  { name: 'address', label: 'Endereço' },
  { name: 'notes', label: 'Observações', type: 'textarea' },
];

export default function Contacts() {
  const { data, error, reload } = useData('/contacts');
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<Values | null>(null);
  const term = search.toLowerCase();
  const list: any[] = (data?.data ?? []).filter((c: any) => `${c.name} ${c.phone ?? ''} ${c.email ?? ''}`.toLowerCase().includes(term));

  async function save(v: Values) {
    // Only changed fields are sent: an untouched phone keeps its extra numbers on the server.
    const body: Values = {};
    for (const { name } of FIELDS) {
      if (!v.id || (v[name] ?? '') !== (editing?.[name] ?? '')) body[name] = v[name] || null;
    }
    await api(v.id ? `/contacts/${v.id}` : '/contacts', v.id ? 'PUT' : 'POST', body);
    await reload();
  }

  return (
    <Page title="Contatos" actions={<button className="primary with-icon" onClick={() => setEditing({})}><Icon name="plus" />Contato</button>}>
      <label className="search">
        <Icon name="search" />
        <input type="search" placeholder="Buscar por nome, telefone ou e-mail" aria-label="Buscar contato" value={search} onChange={(e) => setSearch(e.target.value)} />
      </label>
      <State error={error} loading={!data} empty={data && !list.length ? (search ? 'Ninguém encontrado.' : 'Nenhum contato.') : ''} />
      {(() => {
        // Alphabetical, one section per initial letter (accents folded: Á goes under A).
        const letter = (name: string) => name.trim().charAt(0).normalize('NFD').replace(/\p{M}/gu, '').toUpperCase() || '#';
        const sorted = [...list].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
        const groups = new Map<string, any[]>();
        for (const c of sorted) {
          const key = /[A-Z]/.test(letter(c.name)) ? letter(c.name) : '#';
          groups.set(key, [...(groups.get(key) ?? []), c]);
        }
        return [...groups].map(([key, items]) => (
          <Section key={key} title={key}>
            {items.map((c) => (
              <li key={c.id} className="tile">
                <Avatar name={c.name} size="md" />
                <button className="tile-main" onClick={() => setEditing(c)}>
                  <strong>{c.name}</strong>
                  <span className="meta">{[c.phone, c.email].filter(Boolean).join(' · ') || 'Sem telefone ou e-mail'}</span>
                </button>
                {c.email && <a className="round-btn" href={`mailto:${c.email}`} aria-label={`E-mail para ${c.name}`}><Icon name="mail" /></a>}
                {c.phone && <a className="round-btn accent" href={`tel:${c.phone}`} aria-label={`Ligar para ${c.name}`}><Icon name="phone" /></a>}
              </li>
            ))}
          </Section>
        ));
      })()}
      {editing && (
        <FormModal
          title={editing.id ? 'Editar contato' : 'Novo contato'}
          fields={FIELDS}
          initial={editing}
          onSubmit={save}
          onDelete={editing.id && !editing.family_user_id ? async () => { await api(`/contacts/${editing.id}`, 'DELETE'); await reload(); } : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </Page>
  );
}
