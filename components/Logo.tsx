import { letters, mosaic, tagline } from '@/lib/wdois-paths';

type Props = {
  /** Mostra "Comunicação & Consultoria" embaixo. */
  withTagline?: boolean;
  /** Fio embaixo das letras. Em tamanhos pequenos fica melhor sem ele. */
  rule?: boolean;
  className?: string;
  /** Texto para leitores de tela. Passe null quando a logo for decorativa. */
  title?: string | null;
};

/** Logo oficial WDOIS. As letras usam a cor do texto; o mosaico tem cores fixas. */
export default function Logo({ withTagline = false, rule = true, className = '', title = 'WDois Comunicação e Consultoria' }: Props) {
  return (
    <span className={`logo ${className}`}>
      <svg
        className="logo__symbol"
        viewBox={`36 208 1488 ${withTagline ? 412 : rule ? 318 : 298}`}
        {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true })}
      >
        <g fill="currentColor">
          {letters.map(([k, d]) => <path key={k} className={`logo__${k.toLowerCase()}`} d={d} />)}
          {rule && <rect x="36" y="515" width="1487" height="9" />}
          {withTagline && <path d={tagline} opacity=".65" />}
        </g>
        {mosaic.map(([x0, y0, x1, y1, fill]) => <rect key={`${x0}-${y0}`} x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill={fill} fillOpacity=".92" />)}
      </svg>
    </span>
  );
}
