'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';

import { sets } from './sets';

/** Páginas temporárias para escolher o tratamento 3D das logos. Para remover: apague components/lab, app/laboratorio e app/laboratorio-lp. */
export default function Lab({ set, title, home, hero }: { set: keyof typeof sets; title: string; home: string; hero: ReactNode }) {
  const { items, groups, load } = sets[set];
  const holder = useRef<HTMLDivElement>(null);
  const lab = useRef<{ select(i: number): void; onSite(v: boolean): void; dispose(): void } | null>(null);
  const [i, setI] = useState(0);
  const [site, setSite] = useState(false);
  const [error, setError] = useState(false);
  const start = useRef(0);

  useEffect(() => {
    let gone = false;
    const n = Number(new URLSearchParams(location.search).get('modelo'));
    if (n >= 1 && n <= items.length) { start.current = n - 1; setI(n - 1); }
    Promise.all([import('./stage'), load(), document.fonts.ready])
      .then(([{ createLab }, makers]) => {
        if (gone) return;
        lab.current = createLab(holder.current!, makers);
        lab.current.select(start.current);
      })
      .catch(() => setError(true));
    return () => { gone = true; lab.current?.dispose(); lab.current = null; };
  }, [items, load]);

  const go = useCallback((n: number) => {
    const k = (n + items.length) % items.length;
    start.current = k; setI(k); lab.current?.select(k);
    history.replaceState(null, '', `?modelo=${k + 1}`);
  }, [items]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(start.current + 1); if (e.key === 'ArrowLeft') go(start.current - 1); };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [go]);

  const nav = useRef<HTMLElement>(null);
  useEffect(() => { // no celular, traz o modelo escolhido para a tela
    const n = nav.current, b = n?.querySelector<HTMLElement>('[aria-current]');
    if (n && b) n.scrollTo({ left: b.offsetLeft - (n.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }, [i]);

  const it = items[i], group = groups.find((g) => i < g.to)!;
  return (
    <section className={`lab${it.light ? ' lab--light' : ''}${it.name === 'Bandeira' ? ' lab--violet' : ''}${site ? ' lab--site' : ''}`}>
      <h1 className="lab__sr">{title}</h1>
      <div className="lab__canvas" ref={holder} />
      {error && <p className="lab__error">Este aparelho não conseguiu abrir o 3D.</p>}
      <div className="lab__top">
        <Link href={home}>Voltar ao site</Link>
        {groups.length > 1 && <div className="lab__logos" role="group" aria-label="Qual logo">
          {groups.map((g) => <button key={g.name} type="button" aria-pressed={g === group} onClick={() => go(g.from)}>{g.name}</button>)}
        </div>}
        <button type="button" aria-pressed={site} onClick={() => { setSite(!site); lab.current?.onSite(!site); }}>{site ? 'Ver só a logo' : 'Ver no site'}</button>
      </div>
      {site && (
        <div className="lab__hero" aria-hidden="true">
          {hero}
        </div>
      )}
      <div className="lab__foot">
        <div className="lab__info" aria-live="polite">
          <h2>{it.name}</h2>
          <p>{it.why}</p>
          <p className="lab__tap">{it.tap}. Arraste para girar.</p>
        </div>
        <nav ref={nav} className="lab__nav" aria-label="Modelos">
          {items.slice(group.from, group.to).map((x, n) => { const k = group.from + n; return (
            <button key={x.name} type="button" aria-current={k === i ? 'true' : undefined} onClick={() => go(k)}><b>{k + 1}</b> {x.name}</button>
          ); })}
        </nav>
      </div>
    </section>
  );
}
