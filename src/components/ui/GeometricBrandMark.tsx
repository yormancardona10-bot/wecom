export type GeometricBrandVariant = 'W' | 'M' | 'V';

export interface GeometricBrandMarkProps {
  variant?: GeometricBrandVariant;
  size?: number;
  showWordmark?: boolean;
  wordmarkLabel?: string;
  className?: string;
}

const DEFAULT_WORDMARK: Record<GeometricBrandVariant, string> = {
  W: 'WECOM',
  M: 'MERCADO',
  V: 'OFICIAL',
};

/**
 * Isotipo geométrico facetado con estética origami poligonal multicolor
 * calibrada sobre papel editorial #F5F1E8.
 */
export function GeometricBrandMark({
  variant = 'W',
  size = 36,
  showWordmark = false,
  wordmarkLabel,
  className = '',
}: GeometricBrandMarkProps) {
  const label = wordmarkLabel ?? DEFAULT_WORDMARK[variant];

  return (
    <span
      data-testid={`geometric-brand-mark-${variant}`}
      data-variant={variant}
      className={`inline-flex items-center gap-2 shrink-0 select-none ${className}`}
    >
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label={`Isotipo poligonal ${label}`}
        className="shrink-0 overflow-visible"
      >
        {/* Sombra elíptica sutil sobre el papel editorial */}
        <ellipse cx="32" cy="57.5" rx="19" ry="3.2" fill="#1A1816" opacity="0.14" />

        {variant === 'W' && (
          <g data-monogram="W">
            {/* Brazo izquierdo descendente: coral + sombra coral */}
            <polygon points="8,14 19,14 23,48 15,48" fill="#E11D48" />
            <polygon points="8,14 15,48 19,36" fill="#BE123C" />
            {/* Pliegue central izquierdo ascendente: ámbar + grafito */}
            <polygon points="15,48 23,48 32,27 26,27" fill="#F59E0B" />
            <polygon points="23,48 32,27 29,39" fill="#1A1816" />
            {/* Pliegue central derecho descendente: lima + sombra lima */}
            <polygon points="32,27 38,27 49,48 41,48" fill="#84CC16" />
            <polygon points="32,27 41,48 35,38" fill="#65A30D" />
            {/* Brazo derecho ascendente: cian + grafito */}
            <polygon points="41,48 49,48 56,14 45,14" fill="#0284C7" />
            <polygon points="49,48 56,14 48,31" fill="#1A1816" opacity="0.88" />
            {/* Vértice luminoso superior central */}
            <polygon points="26,27 32,19 38,27 32,33" fill="#F59E0B" />
          </g>
        )}

        {variant === 'M' && (
          <g data-monogram="M">
            {/* Pilar izquierdo: grafito + coral */}
            <polygon points="10,49 10,14 20,14 20,49" fill="#1A1816" />
            <polygon points="10,14 20,14 20,31" fill="#E11D48" />
            {/* Diagonal izquierda hacia el centro: coral + ámbar */}
            <polygon points="20,14 32,34 32,46 20,27" fill="#E11D48" />
            <polygon points="20,27 32,34 25,38" fill="#F59E0B" />
            {/* Diagonal derecha desde el centro: lima + cian */}
            <polygon points="32,34 44,14 44,27 32,46" fill="#84CC16" />
            <polygon points="32,34 44,14 39,28" fill="#0284C7" />
            {/* Pilar derecho: cian + grafito */}
            <polygon points="44,14 54,14 54,49 44,49" fill="#0284C7" />
            <polygon points="44,30 54,49 44,49" fill="#1A1816" />
            {/* Faceta dorada en el núcleo del pliegue */}
            <polygon points="27,32 32,46 37,32 32,37" fill="#F59E0B" />
          </g>
        )}

        {variant === 'V' && (
          <g data-monogram="V">
            {/* Ala izquierda: coral + ámbar */}
            <polygon points="11,13 24,13 33,49 26,49" fill="#E11D48" />
            <polygon points="11,13 26,49 18,32" fill="#F59E0B" />
            {/* Pliegue interior izquierdo en grafito */}
            <polygon points="24,13 32,35 28,49" fill="#1A1816" />
            {/* Ala derecha: cian + lima */}
            <polygon points="40,13 53,13 38,49 31,49" fill="#0284C7" />
            <polygon points="40,13 53,13 42,31" fill="#84CC16" />
            {/* Cierre triangular inferior en vértice */}
            <polygon points="26,49 32,34 38,49" fill="#1A1816" />
            <polygon points="32,34 42,31 38,49" fill="#84CC16" />
          </g>
        )}
      </svg>

      {showWordmark && (
        <span className="font-extrabold text-sm tracking-[0.2em] text-[#1A1816] uppercase leading-none">
          {label}
        </span>
      )}
    </span>
  );
}
