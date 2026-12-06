import { Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { formatTimestamp } from '../../utils/dates.js';
import { IconButton } from '../ui/Button.jsx';

function RowActions({ client, onEdit, onDelete }) {
  return (
    <div className="flex justify-end gap-1">
      <IconButton icon={Pencil} label={`Edit ${client.name}`} onClick={() => onEdit(client)} />
      <IconButton icon={Trash2} label={`Delete ${client.name}`} tone="danger" onClick={() => onDelete(client)} />
    </div>
  );
}

const projectsLabel = (count) => `${count} ${count === 1 ? 'project' : 'projects'}`;

/** Table on md+ screens, stacked cards on phones. */
export default function ClientTable({ clients, onEdit, onDelete }) {
  return (
    <>
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50 text-left text-xs font-medium tracking-wide text-slate-500 uppercase">
            <tr>
              <th scope="col" className="px-4 py-3">Client</th>
              <th scope="col" className="px-4 py-3">Contact</th>
              <th scope="col" className="px-4 py-3">Projects</th>
              <th scope="col" className="px-4 py-3">Added</th>
              <th scope="col" className="px-4 py-3"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {clients.map((client) => (
              <tr key={client.id} className="hover:bg-slate-50">
                <td className="px-4 py-3">
                  <Link to={`/clients/${client.id}`} className="font-medium text-slate-900 hover:text-indigo-600">
                    {client.name}
                  </Link>
                  <p className="text-slate-500">{client.company || '—'}</p>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  <p>{client.email || '—'}</p>
                  {client.phone && <p className="text-slate-500">{client.phone}</p>}
                </td>
                <td className="px-4 py-3 text-slate-600">{projectsLabel(client.projectCount)}</td>
                <td className="px-4 py-3 whitespace-nowrap text-slate-500">{formatTimestamp(client.createdAt)}</td>
                <td className="px-4 py-3">
                  <RowActions client={client} onEdit={onEdit} onDelete={onDelete} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="divide-y divide-slate-100 md:hidden">
        {clients.map((client) => (
          <li key={client.id} className="flex items-start justify-between gap-3 px-4 py-4">
            <div className="min-w-0">
              <Link to={`/clients/${client.id}`} className="font-medium text-slate-900 hover:text-indigo-600">
                {client.name}
              </Link>
              <p className="truncate text-sm text-slate-500">{[client.company, client.email].filter(Boolean).join(' · ') || '—'}</p>
              <p className="mt-1 text-xs text-slate-400">{projectsLabel(client.projectCount)}</p>
            </div>
            <RowActions client={client} onEdit={onEdit} onDelete={onDelete} />
          </li>
        ))}
      </ul>
    </>
  );
}
