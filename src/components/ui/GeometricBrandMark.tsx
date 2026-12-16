export type GeometricBrandMarkVariant = 'W' | 'M' | 'V';

export interface GeometricBrandMarkProps {
  variant?: GeometricBrandMarkVariant;
  size?: number;
  className?: string;
}

const PALETTE = {
  coral: '#E11D48',
  lime: '#84CC16',
  cyan: '#0284C7',
  amber: '#F59E0B',
  graphite: '#1A1816',
} as const;

interface Facet {
  points: string;
  fill: string;
  opacity?: number;
}

const FACETS: Record<GeometricBrandMarkVariant, Facet[]> = {
  W: [
    { points: '8,12 18,12 32,44', fill: PALETTE.coral },
    { points: '8,12 32,44 22,44', fill: PALETTE.amber, opacity: 0.92 },
    { points: '22,44 32,44 38,18', fill: PALETTE.lime },
    { points: '22,44 38,18 28,18', fill: PALETTE.cyan, opacity: 0.92 },
    { points: '28,18 38,18 42,44', fill: PALETTE.graphite },
    { points: '28,18 42,44 32,44', fill: PALETTE.coral, opacity: 0.9 },
    { points: '32,44 42,44 56,12', fill: PALETTE.amber },
    { points: '32,44 56,12 46,12', fill: PALETTE.cyan, opacity: 0.92 },
  ],
  M: [
    { points: '8,52 18,52 32,16', fill: PALETTE.coral },
    { points: '8,52 32,16 22,16', fill: PALETTE.amber, opacity: 0.92 },
    { points: '22,16 32,16 38,40', fill: PALETTE.lime },
    { points: '22,16 38,40 28,40', fill: PALETTE.cyan, opacity: 0.92 },
    { points: '28,40 38,40 42,16', fill: PALETTE.graphite },
    { points: '28,40 42,16 32,16', fill: PALETTE.coral, opacity: 0.9 },
    { points: '32,16 42,16 56,52', fill: PALETTE.amber },
    { points: '32,16 56,52 46,52', fill: PALETTE.cyan, opacity: 0.92 },
  ],
  V: [
    { points: '8,12 18,12 32,34', fill: PALETTE.coral },
    { points: '8,12 32,34 32,54', fill: PALETTE.amber, opacity: 0.92 },
    { points: '32,34 46,12 56,12', fill: PALETTE.lime },
    { points: '32,34 56,12 32,54', fill: PALETTE.cyan, opacity: 0.92 },
  ],
};

export function GeometricBrandMark({
  variant = 'W',
  size = 64,
  className = '',
}: GeometricBrandMarkProps) {
  const facets = FACETS[variant];

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
      xmlns="http://www.w3.org/2000/svg"
    >
      <ellipse
        cx="32"
        cy="57.5"
        rx="17"
        ry="3"
        fill={PALETTE.graphite}
        opacity="0.14"
      />
      <g
        stroke="#F5F1E8"
        strokeWidth="0.75"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        {facets.map((facet, index) => (
          <polygon
            key={`${variant}-${index}`}
            points={facet.points}
            fill={facet.fill}
            opacity={facet.opacity ?? 1}
          />
        ))}
      </g>
    </svg>
  );
}
