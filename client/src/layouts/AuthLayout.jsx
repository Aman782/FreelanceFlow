import { CalendarClock, CircleCheck, Users, Wallet } from 'lucide-react';
import { Outlet } from 'react-router';
import { ServerWakingBanner } from '../components/layout/StatusScreens.jsx';

const FEATURES = [
  { icon: Users, text: 'Every client and contact in one place' },
  { icon: Wallet, text: 'Budgets, payments and what is still owed' },
  { icon: CalendarClock, text: 'Follow-ups that never slip through the cracks' },
];

/** Split layout for the login and register pages. */
export default function AuthLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <ServerWakingBanner />
      <div className="flex flex-1">
        <div className="flex flex-1 flex-col justify-center px-4 py-12 sm:px-6 lg:flex-none lg:px-16 xl:px-24">
          <div className="mx-auto w-full max-w-sm">
            <div className="mb-8 flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-lg bg-indigo-600 font-bold text-white" aria-hidden="true">
                F
              </span>
              <span className="text-lg font-semibold text-slate-900">FreelanceFlow</span>
            </div>
            <Outlet />
          </div>
        </div>

        <div className="relative hidden flex-1 overflow-hidden bg-linear-to-br from-indigo-600 via-indigo-700 to-violet-800 lg:flex lg:items-center lg:justify-center">
          <div className="max-w-md px-12 text-white">
            <h2 className="text-3xl font-semibold tracking-tight">Run your freelance business without the spreadsheet chaos.</h2>
            <ul className="mt-8 space-y-4">
              {FEATURES.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 text-indigo-100">
                  <span className="flex size-9 items-center justify-center rounded-lg bg-white/10">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
            <p className="mt-10 flex items-center gap-2 text-sm text-indigo-200">
              <CircleCheck className="size-4" aria-hidden="true" /> Free to use. Your data stays private to your account.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
