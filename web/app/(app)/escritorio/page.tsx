'use client';

import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Page } from '@/components/ui';
import { TOOLS } from '@/lib/tools';

export default function Office() {
  return (
    <Page title="Escritório">
      <div className="tool-cards">
        {TOOLS.map((t) => (
          <Link key={t.slug} href={`/escritorio/${t.slug}`} className="tool-card">
            <span className="lead-icon"><Icon name={t.icon} /></span>
            <strong>{t.label}</strong>
            <small>{t.what} · {t.name}</small>
          </Link>
        ))}
      </div>
      <p className="tool-credit">
        Ferramentas de código aberto: {TOOLS.filter((t) => t.repo.startsWith('storytold/')).map((t) => t.name).join(', ')} da
        ArtCraft (licença MIT ou Apache-2.0)
        {TOOLS.some((t) => t.slug === 'pdfcraft-tool') && <> e PDFCraft (<a href="https://github.com/PDFCraftTool/pdfcraft" target="_blank" rel="noopener">código-fonte</a>,
        licença AGPL-3.0)</>}.
        Arraste com um dedo para rolar; segure e arraste para selecionar.
      </p>
    </Page>
  );
}
