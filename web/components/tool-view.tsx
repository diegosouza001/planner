'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Page } from '@/components/ui';
import { installTouchScroll } from '@/lib/touch-scroll';
import { type Tool, TOOLS, toolSrc } from '@/lib/tools';

// The tools lay out for a desktop window: below about 1040 px their title bars and
// ribbons overlap (a tablet in portrait gives them ~770 px). A narrower box gets the
// tool at 1040 px, scaled down to fit; touches map through the transform on their own.
const MIN_WIDTH = 1040;

function useFit(responsive = false) {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, width: 0, height: 0 });
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      // A hidden tool measures 0: keep its last size, so the iframe stays mounted.
      if (width === 0 || height === 0) return;
      const scale = responsive ? 1 : Math.min(1, width / MIN_WIDTH);
      setFit({ scale, width: width / scale, height: height / scale });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [responsive]);
  return { box, fit };
}

function ToolView({ tool, hidden }: { tool: Tool; hidden: boolean }) {
  const [loaded, setLoaded] = useState(false);
  const { box, fit } = useFit(tool.responsive);
  return (
    <div className="tool-view" hidden={hidden}>
      <Page
        title={tool.label}
        actions={
          <a className="round-btn" href={toolSrc(tool)} target="_blank" rel="noopener" aria-label="Abrir em tela cheia" title="Abrir em tela cheia">
            <Icon name="externalLink" />
          </a>
        }
      >
        <div className="tool-frame-wrap" ref={box}>
          {!loaded && (
            <div className="tool-loading">
              <strong>Abrindo {tool.name}…</strong>
              <small>Na primeira vez o carregamento demora um pouco.</small>
            </div>
          )}
          {/* Same origin and no sandbox: the tool keeps its own Open, Save and downloads. */}
          {fit.width > 0 && <iframe
            style={{ width: fit.width, height: fit.height, transform: `scale(${fit.scale})` }}
            src={toolSrc(tool)} title={tool.name} allow="clipboard-read; clipboard-write; fullscreen"
            onLoad={(e) => {
              installTouchScroll(e.currentTarget.contentWindow);
              setLoaded(true);
            }}
          />}
        </div>
      </Page>
    </div>
  );
}

/**
 * Keeps every office tool opened in this visit alive, in the layout, so going back to one
 * shows it at once with its document still open instead of loading the app again.
 * The route page (escritorio/[tool]) renders nothing itself.
 */
export function ToolHost() {
  const path = usePathname();
  const current = TOOLS.find((t) => path === `/escritorio/${t.slug}`)?.slug ?? null;
  const [opened, setOpened] = useState<string[]>([]);
  useEffect(() => {
    if (current) setOpened((list) => (list.includes(current) ? list : [...list, current]));
  }, [current]);

  return TOOLS.filter((t) => opened.includes(t.slug) || t.slug === current).map((t) => (
    <ToolView key={t.slug} tool={t} hidden={t.slug !== current} />
  ));
}
