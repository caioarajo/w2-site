'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';

const items = [
  { name: 'Cubos de vidro', why: 'O mosaico da marca vira vidro de verdade e pinta a parede com luz colorida.', tap: 'Toque para espalhar os cubos', light: true },
  { name: 'Pixels', why: 'Milhares de ideias soltas que se organizam até virar a marca.', tap: 'Toque para desfazer e montar de novo' },
  { name: 'Ponto de vista', why: 'Peças soltas no espaço que só fazem sentido do ângulo certo. É o que a estratégia faz.', tap: 'Toque para mudar o ângulo', light: true },
  { name: 'Neon', why: 'O letreiro de fachada, a publicidade de rua que ninguém ignora.', tap: 'Toque para religar o letreiro' },
  { name: 'Luz do mosaico', why: 'As cores acesas no centro da marca iluminam tudo ao redor.', tap: 'Toque para soltar a luz' },
  { name: 'Bandeira', why: 'A marca em tecido, ao vento. Boa para eventos e campanhas.', tap: 'Toque para dar uma rajada' },
  { name: 'Vidro', why: 'Transparência e clareza. As cores da marca passam por dentro das letras.', tap: 'Toque para ondular o fundo' },
  { name: 'Metal líquido', why: 'Uma marca que se adapta sem perder a forma.', tap: 'Toque para lançar uma onda' },
  { name: 'Neon', why: 'O letreiro de fachada, a publicidade de rua que ninguém ignora.', tap: 'Toque para religar o letreiro' },
  { name: 'Painel de mídia', why: 'Quase 3 mil peças que viram e trocam a mensagem, como na mídia exterior.', tap: 'Toque para trocar a mensagem' },
  { name: 'Impressão CMYK', why: 'As quatro tintas da gráfica se alinham até formar a marca.', tap: 'Toque para separar as chapas', light: true },
  { name: 'Balão', why: 'Leve, festivo e impossível de não tocar. Bom para campanhas e eventos.', tap: 'Toque para soltar confete', light: true },
  { name: 'Estreia', why: 'Raios de luz de cinema: a marca como protagonista.', tap: 'Mova para guiar a luz' },
];
const groups = [{ name: 'Logo atual', from: 0, to: 6 }, { name: 'Logo w2', from: 6, to: items.length }];

/** Página temporária para escolher o tratamento 3D da logo. Para remover: apague components/lab e app/laboratorio. */
export default function Lab() {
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
    Promise.all([import('./stage'), document.fonts.ready])
      .then(([{ createLab }]) => {
        if (gone) return;
        lab.current = createLab(holder.current!);
        lab.current.select(start.current);
      })
      .catch(() => setError(true));
    return () => { gone = true; lab.current?.dispose(); lab.current = null; };
  }, []);

  const go = useCallback((n: number) => {
    const k = (n + items.length) % items.length;
    start.current = k; setI(k); lab.current?.select(k);
    history.replaceState(null, '', `?modelo=${k + 1}`);
  }, []);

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

  const it = items[i], group = groups[i < groups[0].to ? 0 : 1];
  return (
    <section className={`lab${it.light ? ' lab--light' : ''}${it.name === 'Bandeira' ? ' lab--violet' : ''}${site ? ' lab--site' : ''}`}>
      <h1 className="lab__sr">Estudos 3D da logo W2</h1>
      <div className="lab__canvas" ref={holder} />
      {error && <p className="lab__error">Este aparelho não conseguiu abrir o 3D.</p>}
      <div className="lab__top">
        <Link href="/">Voltar ao site</Link>
        <div className="lab__logos" role="group" aria-label="Qual logo">
          {groups.map((g) => <button key={g.name} type="button" aria-pressed={g === group} onClick={() => go(g.from)}>{g.name}</button>)}
        </div>
        <button type="button" aria-pressed={site} onClick={() => { setSite(!site); lab.current?.onSite(!site); }}>{site ? 'Ver só a logo' : 'Ver no site'}</button>
      </div>
      {site && (
        <div className="lab__hero" aria-hidden="true">
          <p className="lab__title">Comunicação<br />que gera<br /><em>valor.</em></p>
          <p>A W2 junta o pensamento estratégico das grandes agências com a proximidade de quem conhece o seu negócio pelo nome. Da marca ao resultado.</p>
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
