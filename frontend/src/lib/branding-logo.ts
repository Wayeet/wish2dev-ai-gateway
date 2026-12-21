import type { Branding } from '@/types/api';

export interface ResolvedImage {
  src: string | null;
  /** Bild per CSS-Filter invertieren (z. B. schwarzes Logo → weiß im dunklen Modus). */
  invert: boolean;
}

/**
 * Invertiert die Helligkeit, dreht den Farbton aber zurück – Schwarz wird Weiß,
 * Markenfarben bleiben weitgehend erhalten.
 */
export const INVERT_FILTER = 'invert(1) hue-rotate(180deg)';

/** Wählt Logo bzw. Icon passend zum Modus inkl. der Invertierungs-Option. */
export function resolveBrandImage(
  logo: Branding['logo'],
  variant: 'full' | 'icon',
  mode: 'light' | 'dark',
): ResolvedImage {
  if (variant === 'icon') {
    if (!logo.icon && !logo.iconDark) {
      // Kein Icon hinterlegt – auf das große Logo zurückfallen.
      return resolveBrandImage(logo, 'full', mode);
    }
    if (mode === 'light') return { src: logo.icon ?? logo.iconDark, invert: false };
    if (logo.iconDarkInvert && logo.icon) return { src: logo.icon, invert: true };
    return { src: logo.iconDark ?? logo.icon, invert: false };
  }
  if (mode === 'light') return { src: logo.light ?? logo.dark, invert: false };
  if (logo.darkInvert && logo.light) return { src: logo.light, invert: true };
  return { src: logo.dark ?? logo.light, invert: false };
}
