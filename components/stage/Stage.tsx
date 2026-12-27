'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/**
 * Envolve abertura + manifesto + serviços com um canvas 3D fixo ao fundo.
 * O Three.js só é baixado no navegador, depois do conteúdo. Sem WebGL ou com
 * "reduzir movimento" ligado, a página funciona com a marca em SVG.
 */
export default function Stage({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const holder = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current!;
    const box = holder.current!;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('WebGL2RenderingContext' in window)) { el.classList.add('no-3d'); return; }

    let dispose: (() => void) | undefined;
    let cancelled = false;
    const canvas = document.createElement('canvas');
    import('./scene')
      .then(({ createScene }) => {
        if (cancelled) return;
        box.appendChild(canvas);
        dispose = createScene(canvas, el);
      })
      .catch(() => { canvas.remove(); el.classList.add('no-3d'); });

    return () => {
      cancelled = true;
      dispose?.();
      canvas.remove();
      el.classList.remove('no-3d');
    };
  }, []);

  return (
    <div className="stage" ref={root}>
      <div className="stage__canvas" ref={holder} aria-hidden="true" />
      <div className="stage__content">{children}</div>
    </div>
  );
}
