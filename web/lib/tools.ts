import type { IconName } from '@/components/icons';

/**
 * The office tools, served by this app under /tools/<slug>/: the web builds of the ArtCraft
 * apps (MIT OR Apache-2.0, scripts/fetch-tools.mjs downloads them) and PDFCraft (AGPL-3.0,
 * scripts/build-pdfcraft-tool.mjs builds it). `entry` is the page inside the tool to open;
 * `responsive` tools lay out for any width, so they are not scaled to a desktop window.
 */
export type Tool = {
  slug: string; name: string; label: string; short: string; icon: IconName; what: string; repo: string;
  entry?: string; responsive?: boolean;
};

export const TOOLS: Tool[] = [
  { slug: 'wordcraft', name: 'WordCraft', label: 'Documentos', short: 'Texto', icon: 'fileText', what: 'Textos e .docx', repo: 'storytold/wordcraft' },
  { slug: 'gridcraft', name: 'GridCraft', label: 'Planilhas', short: 'Planilha', icon: 'sheet', what: 'Planilhas e .xlsx', repo: 'storytold/gridcraft' },
  { slug: 'deckcraft', name: 'DeckCraft', label: 'Apresentações', short: 'Slides', icon: 'presentation', what: 'Slides e .pptx', repo: 'storytold/deckcraft' },
  { slug: 'pdfcraft', name: 'PdfCraft', label: 'PDF', short: 'PDF', icon: 'filePen', what: 'Ler, juntar e dividir PDFs', repo: 'storytold/pdfcraft' },
  // Disabled; uncomment (and run `npm run tools:pdfcraft-tool`) to bring it back.
  // { slug: 'pdfcraft-tool', name: 'PDFCraft', label: 'PDF Toolkit', short: 'PDF+', icon: 'fileStack', what: '90+ ferramentas: converter, comprimir, assinar, OCR', repo: 'PDFCraftTool/pdfcraft', entry: 'pt', responsive: true },
];

export const toolSrc = (tool: Tool) => `/tools/${tool.slug}/${tool.entry ?? 'index.html'}`;
