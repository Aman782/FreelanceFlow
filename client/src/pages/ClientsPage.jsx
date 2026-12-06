import { Plus, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { clientsApi } from '../api/endpoints.js';
import ClientForm from '../components/clients/ClientForm.jsx';
import ClientTable from '../components/clients/ClientTable.jsx';
import Button from '../components/ui/Button.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { Card, PageHeader } from '../components/ui/Display.jsx';
import { EmptyState, ErrorAlert, PageLoader } from '../components/ui/Feedback.jsx';
import { Pagination, SearchInput, SortSelect } from '../components/ui/ListControls.jsx';
import Modal from '../components/ui/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useOpenFromQuery, useQueryParams, useSearchParamInput } from '../hooks/useQueryParams.js';
import { PAGE_SIZE } from '../utils/constants.js';

const SORT_OPTIONS = [
  { value: '-createdAt', label: 'Newest first' },
  { value: 'createdAt', label: 'Oldest first' },
  { value: 'name', label: 'Name A–Z' },
  { value: '-name', label: 'Name Z–A' },
];

export default function ClientsPage() {
  useDocumentTitle('Clients');
  const toast = useToast();
  const { get, update } = useQueryParams();
  const [searchText, setSearchText, search] = useSearchParamInput('q');
  const page = Number(get('page', '1')) || 1;
  const sort = get('sort', '-createdAt');

  const { data: clients, meta, loading, error, reload } = useApi(
    (signal) => clientsApi.list({ search, page, limit: PAGE_SIZE, sort }, signal),
    [search, page, sort],
  );

  // null = closed · {} = adding · a client = editing
  const [formTarget, setFormTarget] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const editing = Boolean(formTarget?.id);
  useOpenFromQuery(() => setFormTarget({}));

  // Deleting the last client on the last page: step back a page.
  useEffect(() => {
    if (!loading && clients?.length === 0 && page > 1) update({ page: page - 1 });
  }, [loading, clients, page, update]);

  function handleSaved(client) {
    toast.success(editing ? 'Client updated' : `${client.name} added`);
    setFormTarget(null);
    reload();
  }

  async function handleDelete() {
    await clientsApi.remove(deleteTarget.id); // a 409 (has projects) is shown inside the dialog
    toast.success(`${deleteTarget.name} deleted`);
    setDeleteTarget(null);
    reload();
  }

  let content;
  if (loading && !clients) content = <PageLoader label="Loading clients…" />;
  else if (error) content = <div className="p-4"><ErrorAlert title="Couldn't load clients" message={error.message} onRetry={reload} /></div>;
  else if (clients.length === 0) {
    content = search ? (
      <EmptyState title="No matching clients" description={`Nothing matches "${search}". Try a different name, company or email.`} />
    ) : (
      <EmptyState
        icon={Users}
        title="No clients yet"
        description="Add the people and companies you work with to start tracking projects."
        action={<Button icon={Plus} onClick={() => setFormTarget({})}>Add your first client</Button>}
      />
    );
  } else {
    content = <ClientTable clients={clients} onEdit={setFormTarget} onDelete={setDeleteTarget} />;
  }

  return (
    <>
      <PageHeader
        title="Clients"
        description="Everyone you work with, in one place."
        actions={<Button icon={Plus} onClick={() => setFormTarget({})}>Add client</Button>}
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <SearchInput value={searchText} onChange={setSearchText} placeholder="Search name, company or email" label="Search clients" />
          <SortSelect value={sort} onChange={(value) => update({ sort: value })} options={SORT_OPTIONS} />
        </div>
        {content}
        <Pagination meta={meta} onPageChange={(next) => update({ page: next })} itemLabel="clients" />
      </Card>

      <Modal open={formTarget !== null} onClose={() => setFormTarget(null)} title={editing ? 'Edit client' : 'Add client'}>
        <ClientForm client={editing ? formTarget : undefined} onSaved={handleSaved} onCancel={() => setFormTarget(null)} />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete client?"
        message={`${deleteTarget?.name ?? 'This client'} and their follow-ups will be permanently deleted. Clients with projects can't be deleted.`}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
