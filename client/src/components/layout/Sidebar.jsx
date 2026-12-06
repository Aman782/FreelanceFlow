import { CalendarClock, FolderKanban, LayoutDashboard, Users, X } from 'lucide-react';
import { useEffect } from 'react';
import { Link, NavLink } from 'react-router';
import { cn } from '../../utils/cn.js';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/clients', label: 'Clients', icon: Users },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/follow-ups', label: 'Follow-ups', icon: CalendarClock },
];

export function Brand() {
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5 rounded-lg px-2 py-1">
      <span className="flex size-8 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white" aria-hidden="true">
        F
      </span>
      <span className="text-base font-semibold text-slate-900">FreelanceFlow</span>
    </Link>
  );
}

function NavItems() {
  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-1 px-3 py-4">
      {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
              isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900',
            )
          }
        >
          <Icon className="size-5 shrink-0" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

/**
 * Desktop (lg and up): a fixed sidebar.
 * Mobile/tablet: a slide-in drawer opened from the top bar's menu button.
 * It closes on Escape, backdrop click, or navigation (handled in AppLayout).
 */
export default function Sidebar({ open, onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <>
      <aside className="hidden border-r border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:z-30 lg:flex lg:w-64 lg:flex-col">
        <div className="flex h-16 items-center px-4">
          <Brand />
        </div>
        <NavItems />
        <p className="px-6 py-4 text-xs text-slate-400">FreelanceFlow v1.0</p>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-slate-900/50" aria-hidden="true" onClick={onClose} />
          <div className="relative flex h-full w-72 max-w-[85%] flex-col bg-white shadow-xl">
            <div className="flex h-16 items-center justify-between px-4">
              <Brand />
              <button
                type="button"
                onClick={onClose}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close navigation"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <NavItems />
          </div>
        </div>
      )}
    </>
  );
}
