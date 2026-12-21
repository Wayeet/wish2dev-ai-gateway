import { useBranding } from '@/providers/branding-provider';
import { INVERT_FILTER } from '@/lib/branding-logo';
import { cn } from '@/lib/utils';

/** Logo aus dem Branding – fällt auf Icon + Firmenname zurück. */
export function BrandLogo({ variant = 'full', className }: { variant?: 'full' | 'icon'; className?: string }) {
  const { branding, logo, icon } = useBranding();
  const image = variant === 'icon' ? icon : logo;

  if (!image.src) {
    return (
      <span className={cn('inline-flex items-center gap-2 font-semibold tracking-tight', className)}>
        <span className="grid size-8 place-items-center rounded-lg bg-brand text-brand-foreground">{branding.companyName.charAt(0)}</span>
        {variant === 'full' && branding.companyName}
      </span>
    );
  }
  return (
    <img
      src={image.src}
      alt={branding.companyName}
      className={cn('object-contain', className)}
      style={image.invert ? { filter: INVERT_FILTER } : undefined}
      draggable={false}
    />
  );
}
