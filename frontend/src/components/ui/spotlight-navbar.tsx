/**
 * Spotlight-Navbar – basiert auf Vengeance UI (vengenceui.com/spotlight-navbar),
 * angepasst an React Router: Der aktive Eintrag folgt der aktuellen Route,
 * Farben kommen aus den Branding-Tokens (--spotlight-color, --ambience-color).
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animate } from 'motion/react';
import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface SpotlightNavItem {
  label: string;
  to: string;
  icon?: ReactNode;
}

export interface SpotlightNavbarProps {
  items: SpotlightNavItem[];
  className?: string;
}

function matchIndex(items: SpotlightNavItem[], pathname: string) {
  let best = -1;
  let bestLen = -1;
  items.forEach((item, idx) => {
    const hit = item.to === '/' ? pathname === '/' : pathname === item.to || pathname.startsWith(`${item.to}/`);
    if (hit && item.to.length > bestLen) {
      best = idx;
      bestLen = item.to.length;
    }
  });
  return best;
}

export function SpotlightNavbar({ items, className }: SpotlightNavbarProps) {
  const navRef = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  const activeIndex = matchIndex(items, pathname);
  const [hovering, setHovering] = useState(false);
  const spotlightX = useRef(0);
  const ambienceX = useRef(0);

  const targetX = (index: number) => {
    const nav = navRef.current;
    const el = nav?.querySelector<HTMLElement>(`[data-index="${index}"]`);
    if (!nav || !el) return null;
    const navRect = nav.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return r.left - navRect.left + r.width / 2;
  };

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const onMove = (e: MouseEvent) => {
      const x = e.clientX - nav.getBoundingClientRect().left;
      spotlightX.current = x;
      nav.style.setProperty('--spotlight-x', `${x}px`);
      setHovering(true);
    };
    const onLeave = () => {
      setHovering(false);
      const x = targetX(activeIndex);
      if (x === null) return;
      animate(spotlightX.current, x, {
        type: 'spring',
        stiffness: 200,
        damping: 20,
        onUpdate: (v) => {
          spotlightX.current = v;
          nav.style.setProperty('--spotlight-x', `${v}px`);
        },
      });
    };
    nav.addEventListener('mousemove', onMove);
    nav.addEventListener('mouseleave', onLeave);
    return () => {
      nav.removeEventListener('mousemove', onMove);
      nav.removeEventListener('mouseleave', onLeave);
    };
  }, [activeIndex]);

  useEffect(() => {
    const nav = navRef.current;
    const x = targetX(activeIndex);
    if (!nav || x === null) return;
    const controls = animate(ambienceX.current, x, {
      type: 'spring',
      stiffness: 200,
      damping: 20,
      onUpdate: (v) => {
        ambienceX.current = v;
        nav.style.setProperty('--ambience-x', `${v}px`);
      },
    });
    return () => controls.stop();
  }, [activeIndex, items.length]);

  return (
    <nav
      ref={navRef}
      aria-label="Hauptnavigation"
      className={cn(
        'spotlight-nav spotlight-nav-bg glass-border spotlight-nav-shadow',
        'relative h-11 rounded-full overflow-hidden transition-all duration-300',
        className,
      )}
    >
      <ul className="relative z-10 flex h-full items-center gap-0 px-1.5">
        {items.map((item, idx) => (
          <li key={item.to} className="relative flex h-full items-center">
            <NavLink
              to={item.to}
              end={item.to === '/'}
              data-index={idx}
              className={cn(
                'flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium transition-colors duration-200',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                activeIndex === idx ? 'text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>

      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 z-[1] transition-opacity duration-300"
        style={{
          opacity: hovering ? 1 : 0,
          background:
            'radial-gradient(120px circle at var(--spotlight-x) 100%, var(--spotlight-color) 0%, transparent 50%)',
        }}
      />
      {activeIndex >= 0 && (
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-0 left-0 z-[2] h-[2px] w-full"
          style={{
            background:
              'radial-gradient(60px circle at var(--ambience-x) 0%, var(--ambience-color) 0%, transparent 100%)',
          }}
        />
      )}
    </nav>
  );
}
