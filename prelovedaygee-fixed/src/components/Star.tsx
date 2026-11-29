import type { ReactNode } from 'react';

/**
 * Decorative eight-spoke asterisk drawn as SVG.
 * The "✳" character is rendered as a colour emoji on iOS/Android but as a plain
 * glyph on desktop, so we draw it ourselves to look identical everywhere.
 */
export function Star({ size = '1em' }: { size?: string }) {
  return (
    <svg className="star-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true" focusable="false" style={{ display: 'inline-block', verticalAlign: '-0.12em', flex: 'none' }}>
      <path d="M12 2.5v19M2.5 12h19M5.3 5.3l13.4 13.4M18.7 5.3L5.3 18.7" />
    </svg>
  );
}

/** Turns every "✳" inside admin-editable text into the SVG star. */
export function withStars(text: string, size = '1.3em'): ReactNode[] {
  return text.split('✳').flatMap((part, index, parts) => index < parts.length - 1 ? [part, <Star key={index} size={size} />] : [part]);
}
