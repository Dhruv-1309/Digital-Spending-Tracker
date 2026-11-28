import { useTheme } from '../../hooks/useTheme';
import pocketlogIconUrl from '../../assets/brand/pocketlog-favicon.svg';
import pocketlogCompactLightUrl from '../../assets/brand/pocketlog-compact-light-transparent.svg';
import pocketlogCompactDarkUrl from '../../assets/brand/pocketlog-compact-dark-transparent.svg';

export interface BrandLogoProps {
  /** 'icon' renders the square PocketLog mark; 'full' renders the horizontal mark + wordmark lockup. */
  variant?: 'icon' | 'full';
  /** Surface context: 'auto' follows active theme, 'light' forces dark-ink lockup, 'dark' forces light-ink lockup. */
  surface?: 'auto' | 'light' | 'dark';
  /** Preset dimensions for consistent scaling across sidebar, auth, and headers. */
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  /** Accessible alt text. Pass empty string "" when adjacent visible brand text is already present. */
  alt?: string;
}

const ICON_SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-7 w-7',
  md: 'h-8 w-8',
  lg: 'h-10 w-10',
};

const ICON_PX: Record<NonNullable<BrandLogoProps['size']>, number> = {
  sm: 28,
  md: 32,
  lg: 40,
};

const FULL_SIZE_CLASSES: Record<NonNullable<BrandLogoProps['size']>, string> = {
  sm: 'h-6 w-auto',
  md: 'h-8 w-auto',
  lg: 'h-10 w-auto',
};

/**
 * Reusable PocketLog BrandLogo component.
 * Serves crisp vector SVGs tuned automatically for warm parchment light mode and Forest Charcoal dark mode.
 */
export function BrandLogo({
  variant = 'full',
  surface = 'auto',
  size = 'md',
  className = '',
  alt = 'PocketLog',
}: BrandLogoProps) {
  const { resolvedTheme } = useTheme();
  const isDark = surface === 'dark' || (surface === 'auto' && resolvedTheme === 'dark');

  if (variant === 'icon') {
    const px = ICON_PX[size];
    return (
      <img
        src={pocketlogIconUrl}
        alt={alt}
        width={px}
        height={px}
        aria-hidden={alt === '' ? true : undefined}
        decoding="async"
        className={`${ICON_SIZE_CLASSES[size]} shrink-0 rounded-[20%] object-contain select-none ${
          isDark ? 'ring-1 ring-white/15' : ''
        } ${className}`.trim()}
      />
    );
  }

  return (
    <img
      src={isDark ? pocketlogCompactDarkUrl : pocketlogCompactLightUrl}
      alt={alt}
      aria-hidden={alt === '' ? true : undefined}
      decoding="async"
      className={`${FULL_SIZE_CLASSES[size]} shrink-0 object-contain select-none ${className}`.trim()}
    />
  );
}

export default BrandLogo;
