'use client';

import { useCallback, useRef, useState } from 'react';
import type { Hub } from '@/lib/content';
import { useScrollProgress } from './useScrollProgress';

/**
 * Um hub por vez, preso na tela: a rolagem troca o texto e o palco 3D (components/stage)
 * remonta as partículas no símbolo correspondente, dentro de [data-slot="hub"].
 * Com movimento reduzido, vira uma lista simples (ver globals.css).
 */
export default function HubsScroller({ hubs }: { hubs: Hub[] }) {
  const section = useRef<HTMLElement>(null);
  const [active, setActive] = useState(0);

  const onProgress = useCallback((p: number) => {
    section.current?.style.setProperty('--p', String(p * hubs.length));
    setActive(Math.min(hubs.length - 1, Math.floor(p * hubs.length)));
  }, [hubs.length]);
  useScrollProgress(section, onProgress, { mode: 'sticky' });

  const go = (i: number) => {
    const el = section.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + ((i + 0.5) / hubs.length) * (el.offsetHeight - window.innerHeight), behavior: 'smooth' });
  };

  return (
    <section className="hubs" id="servicos" ref={section} style={{ '--n': hubs.length } as React.CSSProperties}>
      <div className="hubs__sticky wrap">
        <h2 className="hubs__head">Seis hubs. Uma agência inteira.</h2>
        <div className="hubs__slot" data-slot="hub" aria-hidden="true" />
        <div className="hubs__list">
          {hubs.map((hub, i) => (
            <article className={`hub${i === active ? ' is-active' : ''}`} key={hub.slug}>
              <h3 className="hub__title">{hub.title}</h3>
              <p className="hub__desc">{hub.desc}</p>
              <ul className="hub__items">
                {hub.items.map((it) => <li key={it}>{it}</li>)}
              </ul>
            </article>
          ))}
        </div>
        <nav className="hubs__nav" aria-label="Hubs de serviço">
          {hubs.map((hub, i) => (
            <button
              type="button" key={hub.slug} onClick={() => go(i)} aria-label={hub.title}
              aria-current={i === active ? 'true' : undefined} style={{ '--i': i } as React.CSSProperties}
            >
              <span>{hub.title}</span>
            </button>
          ))}
        </nav>
      </div>
    </section>
  );
}
