import { ChevronRight, Home } from 'lucide-react';
import type { MarketplaceBreadcrumbStep } from '../utils/catalogFiltering';

interface CatalogBreadcrumbsProps {
  steps: MarketplaceBreadcrumbStep[];
  className?: string;
}

export function CatalogBreadcrumbs({
  steps,
  className = '',
}: CatalogBreadcrumbsProps) {
  if (steps.length === 0) return null;
  const capped = steps.slice(0, 3);

  return (
    <nav
      aria-label="Ruta de navegación"
      data-testid="catalog-breadcrumbs"
      className={`flex items-center flex-wrap gap-1 text-xs text-[#57534E] ${className}`}
    >
      <ol className="flex items-center flex-wrap gap-1 min-w-0">
        {capped.map((step, index) => {
          const isLast = index === capped.length - 1;
          const isHome = index === 0;
          return (
            <li
              key={step.id}
              className="inline-flex items-center gap-1 min-w-0"
            >
              {index > 0 && (
                <ChevronRight
                  className="w-3.5 h-3.5 text-[#A8A29E] shrink-0"
                  aria-hidden="true"
                />
              )}
              {isLast || !step.onClick ? (
                <span
                  aria-current={isLast ? 'page' : undefined}
                  className="font-semibold text-[#1A1816] truncate max-w-[220px] sm:max-w-[300px]"
                >
                  {step.label}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={step.onClick}
                  className="inline-flex items-center gap-1 min-h-[28px] px-1.5 -mx-1 rounded-md text-[#57534E] hover:text-[#1A1816] hover:bg-[#F8F9FA] transition-colors cursor-pointer truncate max-w-[180px]"
                >
                  {isHome && (
                    <Home className="w-3 h-3 shrink-0 text-[#57534E]" aria-hidden="true" />
                  )}
                  <span className="truncate">{step.label}</span>
                </button>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
