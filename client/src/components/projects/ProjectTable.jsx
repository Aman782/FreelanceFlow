import { Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatDay } from '../../utils/dates.js';
import { formatMoney, percentPaid } from '../../utils/money.js';
import { IconButton } from '../ui/Button.jsx';
import { ProgressBar } from '../ui/Display.jsx';
import StatusBadge from './StatusBadge.jsx';

function RowActions({ project, onEdit, onDelete }) {
  return (
    <div className="flex justify-end gap-1">
      <IconButton icon={Pencil} label={`Edit ${project.title}`} onClick={() => onEdit(project)} />
      <IconButton icon={Trash2} label={`Delete ${project.title}`} tone="danger" onClick={() => onDelete(project)} />
    </div>
  );
}

function PaymentProgress({ project, currency }) {
  return (
    <div className="min-w-32">
      <div className="flex justify-between gap-2 text-xs text-slate-500">
        <span>{formatMoney(project.amountPaid, currency)} paid</span>
        <span>{percentPaid(project.amountPaid, project.budget)}%</span>
      </div>
      <ProgressBar className="mt-1" percent={percentPaid(project.amountPaid, project.budget)} />
    </div>
  );
}

/** Table on md+ screens, stacked cards on phones. `hideClient` on a client's own page. */
export default function ProjectTable({ projects, onEdit, onDelete, hideClient = false }) {
  const { user } = useAuth();
  const currency = user.currency;

  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">Project</th>
              <th scope="col" className="px-4 py-3">Status</th>
              <th scope="col" className="px-4 py-3 text-right">Budget</th>
              <th scope="col" className="px-4 py-3">Payments</th>
              <th scope="col" className="px-4 py-3">Due</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {projects.map((project) => (
              <tr key={project.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link to={`/projects/${project.id}`} className="font-medium text-slate-900 hover:text-indigo-600">
                    {project.title}
                  </Link>
                  {!hideClient && project.client && (
                    <p className="text-slate-500">
                      <Link to={`/clients/${project.client.id}`} className="hover:text-indigo-600">
                        {project.client.name}
                      </Link>
                    </p>
                  )}
                </td>
                <td className="px-4 py-3">
                  <StatusBadge status={project.status} />
                </td>
                <td className="px-4 py-3 text-right font-medium whitespace-nowrap text-slate-900">
                  {formatMoney(project.budget, currency)}
                </td>
                <td className="px-4 py-3">
                  <PaymentProgress project={project} currency={currency} />
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatDay(project.dueDate)}</td>
                <td className="px-4 py-3">
                  <RowActions project={project} onEdit={onEdit} onDelete={onDelete} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 md:hidden">
        {projects.map((project) => (
          <li key={project.id} className="space-y-3 px-4 py-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Link to={`/projects/${project.id}`} className="font-medium text-slate-900 hover:text-indigo-600">
                  {project.title}
                </Link>
                {!hideClient && project.client && <p className="truncate text-sm text-slate-500">{project.client.name}</p>}
              </div>
              <RowActions project={project} onEdit={onEdit} onDelete={onDelete} />
            </div>
            <div className="flex items-center justify-between gap-3 text-sm">
              <StatusBadge status={project.status} />
              <span className="font-medium text-slate-900">{formatMoney(project.budget, currency)}</span>
            </div>
            <PaymentProgress project={project} currency={currency} />
          </li>
        ))}
      </ul>
    </>
  );
}
