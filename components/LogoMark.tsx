import { logo300 } from '@/lib/logo-paths';

/**
 * Lugar da marca na abertura. O palco 3D (components/stage) desenha a logo aqui.
 * O SVG só aparece quando o 3D não pode rodar (sem WebGL, sem JavaScript ou "reduzir movimento").
 */
const SIZE = 380; // largura das letras (viewBox 400)
const scale = SIZE / logo300.width;
const tx = 200 - SIZE / 2;
const ty = 200 - (logo300.height * scale) / 2;

export default function LogoMark() {
  return (
    <div className="mark" data-slot="hero" aria-hidden="true">
      <svg className="mark__w" viewBox="0 0 400 400">
        <g transform={`translate(${tx} ${ty}) scale(${scale})`}>
          <path className="mark__glyph mark__glyph--w" d={logo300.w} pathLength={1} />
          <path className="mark__glyph mark__glyph--two" d={logo300.two} pathLength={1} />
        </g>
      </svg>
    </div>
  );
}
