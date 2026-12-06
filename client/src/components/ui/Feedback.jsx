import { CircleAlert, Inbox, LoaderCircle } from 'lucide-react';
import { cn } from '../../utils/cn.js';
import Button from './Button.jsx';

/** Loading, empty and error states, used by every page. */

export function Spinner({ className }) {
  return <LoaderCircle className={cn('size-5 animate-spin text-indigo-600', className)} aria-hidden="true" />;
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div role="status" className="flex flex-col items-center justify-center gap-3 py-16 text-sm text-slate-500">
      <Spinner className="size-6" />
      {label}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}>
      <div className="flex size-12 items-center justify-center rounded-full bg-indigo-50 text-indigo-600">
        <Icon className="size-6" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-sm font-semibold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-slate-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorAlert({ title, message, onRetry, className }) {
  return (
    <div role="alert" className={cn('flex items-start gap-3 rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm', className)}>
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-rose-500" aria-hidden="true" />
      <div className="flex-1 text-rose-800">
        {title && <p className="font-medium">{title}</p>}
        {message && <p className={cn(title && 'mt-0.5 text-rose-700')}>{message}</p>}
      </div>
      {onRetry && (
        <Button size="sm" variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
