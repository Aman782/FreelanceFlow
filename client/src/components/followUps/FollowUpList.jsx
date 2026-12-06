import { Circle, CircleCheck, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '../../utils/cn.js';
import { daysFromToday, formatDay, relativeDayLabel } from '../../utils/dates.js';
import { IconButton } from '../ui/Button.jsx';

/** "3 days overdue" in red, "Today" in amber, otherwise neutral. */
export function DueLabel({ date, done }) {
  if (done) return <span className="text-xs text-slate-400">{formatDay(date)}</span>;
  const days = daysFromToday(date);
  const tone = days < 0 ? 'text-rose-600 font-medium' : days === 0 ? 'text-amber-600 font-medium' : 'text-slate-500';
  return (
    <span className={cn('text-xs whitespace-nowrap', tone)} title={formatDay(date)}>
      {relativeDayLabel(date)}
    </span>
  );
}

/**
 * Follow-ups as a checklist. Clicking the circle marks one done (or reopens it).
 * Edit/delete buttons appear only when their handlers are passed.
 */
export default function FollowUpList({ followUps, onToggle, onEdit, onDelete, showClient = true }) {
  return (
    <ul className="divide-y divide-slate-100">
      {followUps.map((followUp) => {
        const done = followUp.status === 'done';
        return (
          <li key={followUp.id} className="flex items-start gap-3 px-5 py-3">
            <button
              type="button"
              onClick={() => onToggle(followUp)}
              className="mt-0.5 rounded-full text-slate-300 transition hover:text-indigo-500 focus-visible:outline-2 focus-visible:outline-indigo-600"
              aria-label={done ? `Reopen: ${followUp.note}` : `Mark done: ${followUp.note}`}
            >
              {done ? <CircleCheck className="size-5 text-emerald-500" aria-hidden="true" /> : <Circle className="size-5" aria-hidden="true" />}
            </button>

            <div className="min-w-0 flex-1">
              <p className={cn('text-sm break-words', done ? 'text-slate-400 line-through' : 'text-slate-900')}>{followUp.note}</p>
              <p className="mt-0.5 truncate text-xs text-slate-500">
                {showClient && followUp.client && (
                  <Link to={`/clients/${followUp.client.id}`} className="hover:text-indigo-600">
                    {followUp.client.name}
                  </Link>
                )}
                {showClient && followUp.client && followUp.project && ' · '}
                {followUp.project && (
                  <Link to={`/projects/${followUp.project.id}`} className="hover:text-indigo-600">
                    {followUp.project.title}
                  </Link>
                )}
              </p>
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1">
              <DueLabel date={followUp.dueDate} done={done} />
              {(onEdit || onDelete) && (
                <div className="flex gap-0.5">
                  {onEdit && <IconButton icon={Pencil} label={`Edit follow-up: ${followUp.note}`} onClick={() => onEdit(followUp)} />}
                  {onDelete && (
                    <IconButton icon={Trash2} tone="danger" label={`Delete follow-up: ${followUp.note}`} onClick={() => onDelete(followUp)} />
                  )}
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
