import type { Metadata } from 'next';
import localFont from 'next/font/local';
import Lab from '@/components/lab/Lab';
import '../laboratorio/lab.css';
import './lp.css';

const display = localFont({
  src: [
    { path: './playfair-display-latin-500-normal.woff2', weight: '500', style: 'normal' },
    { path: './playfair-display-latin-500-italic.woff2', weight: '500', style: 'italic' },
  ],
  variable: '--lp-display',
});
const body = localFont({
  src: [
    { path: './jost-latin-400-normal.woff2', weight: '400' },
    { path: './jost-latin-500-normal.woff2', weight: '500' },
  ],
  variable: '--lp-body',
});

const title = 'Estudos da logo LP';
export const metadata: Metadata = {
  title: { absolute: title },
  description: 'Estudos 3D do monograma da LP Assessoria e Cerimonial.',
  openGraph: { title, siteName: 'LP Assessoria e Cerimonial', description: 'Estudos 3D do monograma.' },
  robots: { index: false, follow: false },
};

export default function Page() {
  return (
    <div className={`lp-lab ${display.variable} ${body.variable}`}>
      <Lab
        set="lp"
        title="Estudos 3D da logo LP Assessoria e Cerimonial"
        home="https://lpcerimonial.com.br"
        hero={<>
          <p className="lab__title">Cada detalhe do<br />seu grande dia,<br /><em>cuidado com carinho.</em></p>
          <p>Cerimonialista e assessora de eventos em Manaus há mais de 15 anos. Do primeiro encontro com os fornecedores ao último brinde da festa.</p>
        </>}
      />
    </div>
  );
}
