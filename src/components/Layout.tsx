import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetTrigger } from '@/components/ui/sheet';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { Menu, Moon, Sun } from 'lucide-react';
import React from 'react';
import { Link, useLocation } from 'react-router-dom';

interface LayoutProps {
  children: React.ReactNode;
  lastUpdateTime: Date | null;
}

interface NavLinksProps {
  mobile?: boolean;
  onLinkClick?: () => void;
}

const NAV_ITEMS: { to: string; label: string }[] = [
  { to: '/', label: 'Live Graph' },
  { to: '/leaderboard', label: 'Leaderboard' },
  { to: '/rules', label: 'Rules' },
];

const NavLinks = ({ mobile = false, onLinkClick }: NavLinksProps) => {
  const location = useLocation();
  return (
    <div className={mobile ? 'flex flex-col space-y-4' : 'flex items-center space-x-6'}>
      {NAV_ITEMS.map(({ to, label }) => {
        const active = location.pathname === to;
        return (
          <Link
            key={to}
            to={to}
            onClick={onLinkClick}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'text-sm font-medium transition-colors hover:opacity-80',
              active ? 'text-foreground' : 'text-muted-foreground'
            )}
          >
            {label}
          </Link>
        );
      })}
    </div>
  );
};

interface NavbarProps {
  lastUpdateTime: Date | null;
}

// Konami code (↑ ↑ ↓ ↓ ← → ← → B A) — the trigger for the hidden minigame.
const KONAMI_SEQUENCE = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
];

/**
 * Hidden basketball minigame — a leftover easter egg from the live event.
 * There's deliberately no button: enter the Konami code anywhere on the page
 * to tip off. A small reward for the curious now that the competition is over.
 */
const BasketballEasterEgg = () => {
  const [open, setOpen] = React.useState(false);
  const progress = React.useRef(0);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === KONAMI_SEQUENCE[progress.current]) {
        progress.current += 1;
        if (progress.current === KONAMI_SEQUENCE.length) {
          progress.current = 0;
          setOpen(true);
        }
      } else {
        // Wrong key resets the run, but a stray first key can start a new one.
        progress.current = key === KONAMI_SEQUENCE[0] ? 1 : 0;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[90vh] max-w-lg overflow-y-auto sm:max-w-[480px]"
      >
        <DialogHeader>
          <DialogTitle>🏀 Basketball Minigame</DialogTitle>
        </DialogHeader>
        <div className="overflow-hidden rounded-lg">
          <iframe
            src={`${import.meta.env.BASE_URL}basket/index.html`}
            className="w-full border-0"
            style={{ aspectRatio: '400 / 625' }}
            title="Basketball Game"
          />
        </div>
      </DialogContent>
    </Dialog>
  );
};

const Navbar = ({ lastUpdateTime }: NavbarProps) => {
  const { theme, toggleTheme } = useTheme();
  const [sheetOpen, setSheetOpen] = React.useState(false);
  const isDark = theme === 'dark';
  const themeLabel = isDark ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <nav className="bg-card border-border border-b px-4 py-3">
      <div className="mx-auto flex max-w-7xl items-center justify-between">
        <div className="flex items-center space-x-4">
          <h1 className="text-foreground text-xl font-bold">
            <Link to="/">Attack-Defense CTF</Link>
          </h1>
        </div>

        {/* Desktop */}
        <div className="hidden lg:flex lg:items-center lg:space-x-6">
          <NavLinks />
          <div className="text-muted-foreground hidden text-sm xl:block">
            Last Update: {lastUpdateTime ? lastUpdateTime.toLocaleTimeString() : 'Never'}
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={toggleTheme}
              aria-label={themeLabel}
              aria-pressed={isDark}
              className="bg-card border-border text-foreground cursor-pointer rounded-lg border p-2 text-sm transition-opacity hover:opacity-80"
            >
              {isDark ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </div>

        {/* Mobile */}
        <div className="flex items-center space-x-2 lg:hidden">
          <button
            onClick={toggleTheme}
            aria-label={themeLabel}
            aria-pressed={isDark}
            className="bg-card border-border text-foreground cursor-pointer rounded-lg border p-2 text-sm transition-opacity hover:opacity-80"
          >
            {isDark ? <Sun size={18} /> : <Moon size={18} />}
          </button>
          <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
            <SheetTrigger asChild>
              <button
                className="bg-card border-border text-foreground cursor-pointer rounded-lg border p-2 text-sm transition-opacity hover:opacity-80"
                aria-label="Open navigation menu"
              >
                <Menu size={18} />
              </button>
            </SheetTrigger>
            <SheetContent side="right" className="bg-card border-border border-l">
              <div className="mt-6">
                <NavLinks mobile onLinkClick={() => setSheetOpen(false)} />
                <div className="border-border text-muted-foreground mt-6 border-t pt-6 text-sm">
                  Last Update: {lastUpdateTime ? lastUpdateTime.toLocaleTimeString() : 'Never'}
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </nav>
  );
};

const Footer = () => (
  <footer className="bg-card border-border border-t px-4 py-4">
    <div className="text-muted-foreground mx-auto flex max-w-7xl flex-col items-center justify-between space-y-2 text-sm sm:flex-row sm:space-y-0">
      <span>
        <a
          href="https://github.com/hackintro/attack-defense-ui"
          className="text-primary transition-opacity hover:opacity-80"
          target="_blank"
          rel="noreferrer"
        >
          © 2026 CTF Visualization
        </a>
      </span>
      <a
        href="https://di.uoa.gr/"
        target="_blank"
        rel="noopener"
        className="text-primary hover:underline"
      >
        Department of Informatics & Telecommunications, University of Athens
      </a>
      <span>
        Made by{' '}
        <a
          href="https://github.com/ethan42"
          target="_blank"
          rel="noreferrer"
          className="text-primary hover:underline"
        >
          ethan42
        </a>
        ,{' '}
        <a
          href="https://github.com/mgiannopoulos24"
          target="_blank"
          rel="noreferrer"
          className="text-primary hover:underline"
        >
          deathwish24
        </a>{' '}
        &{' '}
        <a
          href="https://github.com/TR1LON"
          target="_blank"
          rel="noreferrer"
          className="text-primary hover:underline"
        >
          TRiLON
        </a>
      </span>
    </div>
  </footer>
);

const Layout = ({ children, lastUpdateTime }: LayoutProps) => (
  <div className="bg-background flex min-h-screen flex-col">
    <Navbar lastUpdateTime={lastUpdateTime} />
    <div className="text-foreground top-16 z-50 mx-auto w-full px-4 py-2 text-right text-sm">
      Stuck?{' '}
      <a
        href="https://discord.gg/C9NpWw4wqE"
        className="underline transition-opacity hover:opacity-80"
        target="_blank"
        rel="noopener noreferrer"
      >
        Join our Discord
      </a>
    </div>
    <main className="grow overflow-hidden">{children}</main>
    <Footer />
    <BasketballEasterEgg />
  </div>
);

export default Layout;
