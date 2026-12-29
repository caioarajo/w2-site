import type { Metadata } from 'next';
import Lab from '@/components/lab/Lab';
import './lab.css';

export const metadata: Metadata = { title: 'Estudos da logo', robots: { index: false, follow: false } };

export default function Page() {
  return (
    <Lab
      set="w2"
      title="Estudos 3D da logo WDois"
      home="/"
      hero={<>
        <p className="lab__title">Comunicação<br />que gera<br /><em>valor.</em></p>
        <p>A WDois une o pensamento estratégico das grandes agências com a proximidade de quem conhece o seu negócio pelo nome. Da marca ao resultado.</p>
      </>}
    />
  );
}
