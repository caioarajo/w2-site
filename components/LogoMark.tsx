import Logo from './Logo';

/**
 * Lugar da marca na abertura. O palco 3D (components/stage) desenha a logo aqui.
 * O SVG só aparece quando o 3D não pode rodar (sem WebGL, sem JavaScript ou "reduzir movimento").
 */
export default function LogoMark() {
  return (
    <div className="mark" data-slot="hero" aria-hidden="true">
      <Logo withTagline title={null} />
    </div>
  );
}
