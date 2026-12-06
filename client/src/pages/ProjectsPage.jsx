import { FolderKanban, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { projectsApi } from '../api/endpoints.js';
import ProjectForm from '../components/projects/ProjectForm.jsx';
import ProjectTable from '../components/projects/ProjectTable.jsx';
import Button from '../components/ui/Button.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { Card, FilterTabs, PageHeader } from '../components/ui/Display.jsx';
import { EmptyState, ErrorAlert, PageLoader } from '../components/ui/Feedback.jsx';
import { Pagination, SearchInput, SortSelect } from '../components/ui/ListControls.jsx';
import Modal from '../components/ui/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { useClientOptions } from '../hooks/useClientOptions.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useOpenFromQuery, useQueryParams, useSearchParamInput } from '../hooks/useQueryParams.js';
import { PAGE_SIZE, PROJECT_STATUSES } from '../utils/constants.js';

const STATUS_TABS = [{ value: '', label: 'All' }, ...PROJECT_STATUSES.map(({ value, label }) => ({ value, label }))];

const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Newest first' },
  { value: 'dueDate', label: 'Due date' },
  { value: '-budget', label: 'Budget: high to low' },
  { value: 'budget', label: 'Budget: low to high' },
  { value: 'title', label: 'Title A–Z' },
];

export default function ProjectsPage() {
  useDocumentTitle('Projects');
  const toast = useToast();
  const { get, update } = useQueryParams();
  const [searchText, setSearchText, search] = useSearchParamInput('q');
  const status = get('status');
  const client = get('client');
  const sort = get('sort', '-createdAt');
  const page = Number(get('page', '1')) || 1;

  const clients = useClientOptions();
  const { data: projects, meta, loading, error, reload } = useApi(
    (signal) => projectsApi.list({ status, client, search, page, limit: PAGE_SIZE, sort }, signal),
    [status, client, search, page, sort],
  );

  const [formTarget, setFormTarget] = useState(null); // null · {} new · project
  const [deleteTarget, setDeleteTarget] = useState(null);
  const editing = Boolean(formTarget?.id);
  useOpenFromQuery(() => setFormTarget({}));

  useEffect(() => {
    if (!loading && projects?.length === 0 && page > 1) update({ page: page - 1 });
  }, [loading, projects, page, update]);

  const filtered = Boolean(status || client || search);

  function handleSaved(project) {
    toast.success(editing ? 'Project updated' : `${project.title} created`);
    setFormTarget(null);
    reload();
  }

  async function handleDelete() {
    await projectsApi.remove(deleteTarget.id);
    toast.success(`${deleteTarget.title} deleted`);
    setDeleteTarget(null);
    reload();
  }

  let content;
  if (loading && !projects) content = <PageLoader label="Loading projects…" />;
  else if (error) content = <div className="p-4"><ErrorAlert title="Couldn't load projects" message={error.message} onRetry={reload} /></div>;
  else if (projects.length === 0) {
    content = filtered ? (
      <EmptyState
        title="No matching projects"
        description="Try another status, client or search."
        action={<Button variant="secondary" onClick={() => update({ status: null, client: null, q: null })}>Clear filters</Button>}
      />
    ) : (
      <EmptyState
        icon={FolderKanban}
        title="No projects yet"
        description="Create a project to track its budget, payments and deadlines."
        action={<Button icon={Plus} onClick={() => setFormTarget({})}>Create your first project</Button>}
      />
    );
  } else {
    content = <ProjectTable projects={projects} onEdit={setFormTarget} onDelete={setDeleteTarget} />;
  }

  return (
    <>
      <PageHeader
        title="Projects"
        description="Budgets, payments and deadlines for all your work."
        actions={<Button icon={Plus} onClick={() => setFormTarget({})}>New project</Button>}
      />

      <div className="mb-4">
        <FilterTabs label="Filter by status" options={STATUS_TABS} value={status} onChange={(value) => update({ status: value })} />
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 lg:flex-row lg:items-center lg:justify-between">
          <SearchInput value={searchText} onChange={setSearchText} placeholder="Search project titles" label="Search projects" />
          <div className="flex flex-col gap-3 sm:flex-row">
            <select
              aria-label="Filter by client"
              value={client}
              onChange={(event) => update({ client: event.target.value })}
              className="rounded-lg border-0 bg-white py-2 pr-8 pl-3 text-sm text-slate-700 shadow-sm ring-1 ring-slate-300 ring-inset focus:ring-2 focus:ring-indigo-600 focus:outline-none"
            >
              <option value="">All clients</option>
              {(clients.data ?? []).map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </select>
            <SortSelect value={sort} onChange={(value) => update({ sort: value })} options={SORT_OPTIONS} />
          </div>
        </div>
        {content}
        <Pagination meta={meta} onPageChange={(next) => update({ page: next })} itemLabel="projects" />
      </Card>

      <Modal open={formTarget !== null} onClose={() => setFormTarget(null)} title={editing ? 'Edit project' : 'New project'} size="lg">
        <ProjectForm
          project={editing ? formTarget : undefined}
          defaultClientId={client || undefined}
          onSaved={handleSaved}
          onCancel={() => setFormTarget(null)}
        />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete project?"
        message={`"${deleteTarget?.title ?? ''}", its payment history and its follow-ups will be permanently deleted.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
