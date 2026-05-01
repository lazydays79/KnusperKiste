// web-frontend.md §Icons & Illustrationen:
// Stylised AirFryer basket as a monochrome line drawing in brand colour.
// `currentColor` allows recolouring through the wrapping element.

export interface EmptyBasketProps {
  readonly className?: string;
  readonly size?: number;
  readonly title?: string;
}

export function EmptyBasket({ className, size = 160, title = 'Knusperkiste' }: EmptyBasketProps) {
  return (
    <svg
      role="img"
      aria-label={title}
      viewBox="0 0 160 160"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <title>{title}</title>
      {/* Basket body (frustum). */}
      <path d="M28 60 L132 60 L120 130 L40 130 Z" />
      {/* Basket grid – horizontal slats. */}
      <path d="M34 78 L126 78" opacity="0.6" />
      <path d="M37 96 L123 96" opacity="0.6" />
      <path d="M40 114 L120 114" opacity="0.6" />
      {/* Basket grid – vertical slats. */}
      <path d="M58 60 L58 128" opacity="0.4" />
      <path d="M80 60 L80 130" opacity="0.4" />
      <path d="M102 60 L102 128" opacity="0.4" />
      {/* Handle. */}
      <path d="M60 50 Q80 20 100 50" />
      <path d="M60 50 L60 60" />
      <path d="M100 50 L100 60" />
      {/* Steam wisps. */}
      <path d="M70 36 q4 -8 0 -16" opacity="0.5" />
      <path d="M82 32 q4 -10 0 -18" opacity="0.5" />
      <path d="M94 36 q4 -8 0 -16" opacity="0.5" />
    </svg>
  );
}
