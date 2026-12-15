import { useEffect, useState } from 'react';
import { AttributionLine } from './Attribution';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { BarChart3, BookOpen, FileText, Leaf, LayoutDashboard, Menu, Moon, Network, Sun, X } from 'lucide-react';

const NAV = [
  { to: '/', label: 'Overview', Icon: LayoutDashboard, end: true },
  { to: '/explorer', label: 'Network Explorer', Icon: Network },
  { to: '/environment', label: 'Environmental Research', Icon: Leaf },
  { to: '/compare', label: 'Comparative Analytics', Icon: BarChart3 },
  { to: '/reports', label: 'Research Reports', Icon: FileText },
  { to: '/methodology', label: 'Methodology & Sources', Icon: BookOpen },
];

function useTheme() {
  const [dark, setDark] = useState(() => {
    const saved = localStorage.getItem('chainlens.theme');
    return saved ? saved === 'dark' : window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  });
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    localStorage.setItem('chainlens.theme', dark ? 'dark' : 'light');
  }, [dark]);
  return [dark, () => setDark((d) => !d)] as const;
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="space-y-1">
      {NAV.map(({ to, label, Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            `relative flex items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors duration-200 before:absolute before:-left-1 before:top-2 before:bottom-2 before:w-1 before:rounded-full before:bg-accent before:transition-opacity before:duration-200 ${
              isActive ? 'bg-brand text-brandink before:opacity-100' : 'text-ink before:opacity-0 hover:bg-surface2'
            }`
          }
        >
          <Icon className="h-4 w-4" aria-hidden /> {label}
        </NavLink>
      ))}
    </nav>
  );
}

export function Layout() {
  const [dark, toggle] = useTheme();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  return (
    <div className="min-h-screen lg:flex">
      <aside className="hidden w-64 shrink-0 border-r border-line bg-surface p-4 lg:block">
        <Brand />
        <NavList />
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-line bg-surface px-4 py-3">
          <div className="flex items-center gap-2 lg:hidden">
            <button aria-label="Open navigation" aria-expanded={open} className="rounded-md p-2 hover:bg-surface2" onClick={() => setOpen(true)}>
              <Menu className="h-5 w-5" />
            </button>
            <span className="flex items-center gap-2 font-serif text-lg font-semibold">
              <LogoMark /> ChainLens
            </span>
          </div>
          <p className="hidden text-sm text-muted lg:block">Understand the environmental footprint of blockchain.</p>
          <button
            aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            className="rounded-md p-2 hover:bg-surface2"
            onClick={toggle}
          >
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        </header>
        {open ? (
          <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
            <div className="absolute inset-0 bg-black/50" onClick={() => setOpen(false)} />
            <div className="absolute inset-y-0 left-0 w-72 bg-surface p-4 shadow-xl">
              <div className="mb-2 flex items-center justify-between">
                <Brand />
                <button aria-label="Close navigation" className="rounded-md p-2 hover:bg-surface2" onClick={() => setOpen(false)}>
                  <X className="h-5 w-5" />
                </button>
              </div>
              <NavList onNavigate={() => setOpen(false)} />
            </div>
          </div>
        ) : null}
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 md:p-8">
          <div key={pathname} className="cl-page">
            <Outlet />
          </div>
        </main>
        <footer className="border-t border-line px-4 py-3 text-xs text-muted">
          <p>ChainLens separates market and ecosystem activity from independently sourced environmental research.</p>
          <AttributionLine />
        </footer>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="mb-4 hidden items-center gap-3 lg:flex">
      <LogoMark large />
      <div>
        <p className="font-serif text-xl font-semibold leading-tight">ChainLens</p>
        <p className="text-[10px] uppercase tracking-wider text-muted">Sustainability intelligence</p>
      </div>
    </div>
  );
}

function LogoMark({ large = false }: { large?: boolean }) {
  return (
    <span className={`inline-flex items-center justify-center rounded-lg bg-brand text-brandink ${large ? 'h-10 w-10' : 'h-7 w-7'}`} aria-hidden>
      <Leaf className={large ? 'h-5 w-5' : 'h-4 w-4'} />
    </span>
  );
}
