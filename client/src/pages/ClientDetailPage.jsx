import { ArrowLeft, Building2, CalendarClock, FolderKanban, Mail, Pencil, Phone, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { clientsApi, followUpsApi, projectsApi } from '../api/endpoints.js';
import ClientForm from '../components/clients/ClientForm.jsx';
import FollowUpForm from '../components/followUps/FollowUpForm.jsx';
import FollowUpList from '../components/followUps/FollowUpList.jsx';
import ProjectForm from '../components/projects/ProjectForm.jsx';
import ProjectTable from '../components/projects/ProjectTable.jsx';
import Button from '../components/ui/Button.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { Card, CardHeader, PageHeader } from '../components/ui/Display.jsx';
import { EmptyState, ErrorAlert, PageLoader } from '../components/ui/Feedback.jsx';
import Modal from '../components/ui/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatTimestamp } from '../utils/dates.js';

const BackLink = () => (
  <Link to="/clients" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
    <ArrowLeft className="size-4" aria-hidden="true" /> Clients
  </Link>
);

function ContactRow({ icon: Icon, children }) {
  return (
    <li className="flex items-start gap-3 text-sm text-slate-700">
      <Icon className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden="true" />
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

export default function ClientDetailPage() {
  const { clientId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();

  const client = useApi((signal) => clientsApi.get(clientId, signal), [clientId]);
  const projects = useApi((signal) => projectsApi.list({ client: clientId, limit: 50 }, signal), [clientId]);
  const followUps = useApi((signal) => followUpsApi.list({ client: clientId, limit: 50 }, signal), [clientId]);
  useDocumentTitle(client.data?.name ?? 'Client');

  // One dialog at a time: { type, item }
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  if (client.loading && !client.data) return <PageLoader label="Loading client…" />;
  if (client.error?.status === 404) {
    return (
      <EmptyState
        title="Client not found"
        description="It may have been deleted."
        action={<Link to="/clients" className="text-sm font-medium text-indigo-600">Back to clients</Link>}
      />
    );
  }
  if (client.error) return <ErrorAlert title="Couldn't load this client" message={client.error.message} onRetry={client.reload} />;

  const data = client.data;

  function afterSave(message, ...lists) {
    toast.success(message);
    close();
    lists.forEach((list) => list.reload());
  }

  async function deleteClient() {
    await clientsApi.remove(data.id);
    toast.success(`${data.name} deleted`);
    navigate('/clients', { replace: true });
  }

  async function deleteProject() {
    await projectsApi.remove(dialog.item.id);
    afterSave('Project deleted', projects, followUps, client);
  }

  async function deleteFollowUp() {
    await followUpsApi.remove(dialog.item.id);
    afterSave('Follow-up deleted', followUps);
  }

  async function toggleFollowUp(followUp) {
    try {
      await followUpsApi.update(followUp.id, { status: followUp.status === 'done' ? 'pending' : 'done' });
      followUps.reload();
    } catch (failure) {
      toast.error(failure.message);
    }
  }

  return (
    <>
      <PageHeader
        back={<BackLink />}
        title={data.name}
        description={data.company || undefined}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => setDialog({ type: 'editClient' })}>Edit</Button>
            <Button variant="secondary" icon={Trash2} onClick={() => setDialog({ type: 'deleteClient' })}>Delete</Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="h-fit">
          <CardHeader title="Contact details" />
          <ul className="space-y-3 px-5 py-4">
            <ContactRow icon={Building2}>{data.company || 'No company'}</ContactRow>
            <ContactRow icon={Mail}>
              {data.email ? <a href={`mailto:${data.email}`} className="text-indigo-600 hover:underline">{data.email}</a> : 'No email'}
            </ContactRow>
            <ContactRow icon={Phone}>
              {data.phone ? <a href={`tel:${data.phone.replace(/\s/g, '')}`} className="text-indigo-600 hover:underline">{data.phone}</a> : 'No phone'}
            </ContactRow>
          </ul>
          {data.notes && (
            <div className="border-t border-slate-100 px-5 py-4">
              <h3 className="text-xs font-medium tracking-wide text-slate-500 uppercase">Notes</h3>
              <p className="mt-1 text-sm whitespace-pre-line text-slate-700">{data.notes}</p>
            </div>
          )}
          <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-400">Client since {formatTimestamp(data.createdAt)}</p>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="Projects"
              action={<Button size="sm" icon={Plus} onClick={() => setDialog({ type: 'newProject' })}>New project</Button>}
            />
            {projects.loading && !projects.data ? (
              <PageLoader />
            ) : projects.error ? (
              <div className="p-4"><ErrorAlert message={projects.error.message} onRetry={projects.reload} /></div>
            ) : projects.data.length === 0 ? (
              <EmptyState icon={FolderKanban} title="No projects for this client yet" />
            ) : (
              <ProjectTable
                projects={projects.data}
                hideClient
                onEdit={(item) => setDialog({ type: 'editProject', item })}
                onDelete={(item) => setDialog({ type: 'deleteProject', item })}
              />
            )}
          </Card>

          <Card>
            <CardHeader
              title="Follow-ups"
              action={<Button size="sm" variant="secondary" icon={Plus} onClick={() => setDialog({ type: 'newFollowUp' })}>Add follow-up</Button>}
            />
            {followUps.loading && !followUps.data ? (
              <PageLoader />
            ) : followUps.error ? (
              <div className="p-4"><ErrorAlert message={followUps.error.message} onRetry={followUps.reload} /></div>
            ) : followUps.data.length === 0 ? (
              <EmptyState icon={CalendarClock} title="No follow-ups scheduled" />
            ) : (
              <FollowUpList
                followUps={followUps.data}
                showClient={false}
                onToggle={toggleFollowUp}
                onEdit={(item) => setDialog({ type: 'editFollowUp', item })}
                onDelete={(item) => setDialog({ type: 'deleteFollowUp', item })}
              />
            )}
          </Card>
        </div>
      </div>

      <Modal open={dialog?.type === 'editClient'} onClose={close} title="Edit client">
        <ClientForm client={data} onSaved={() => afterSave('Client updated', client)} onCancel={close} />
      </Modal>

      <Modal
        open={dialog?.type === 'newProject' || dialog?.type === 'editProject'}
        onClose={close}
        title={dialog?.type === 'editProject' ? 'Edit project' : 'New project'}
        size="lg"
      >
        <ProjectForm
          project={dialog?.item}
          defaultClientId={data.id}
          onSaved={() => afterSave(dialog?.item ? 'Project updated' : 'Project created', projects, client)}
          onCancel={close}
        />
      </Modal>

      <Modal
        open={dialog?.type === 'newFollowUp' || dialog?.type === 'editFollowUp'}
        onClose={close}
        title={dialog?.type === 'editFollowUp' ? 'Edit follow-up' : 'Add follow-up'}
      >
        <FollowUpForm
          followUp={dialog?.item}
          defaultClientId={data.id}
          onSaved={() => afterSave(dialog?.item ? 'Follow-up updated' : 'Follow-up added', followUps)}
          onCancel={close}
        />
      </Modal>

      <ConfirmDialog
        open={dialog?.type === 'deleteClient'}
        title="Delete client?"
        message={`${data.name} and their follow-ups will be permanently deleted. Clients with projects can't be deleted.`}
        onConfirm={deleteClient}
        onCancel={close}
      />
      <ConfirmDialog
        open={dialog?.type === 'deleteProject'}
        title="Delete project?"
        message={`"${dialog?.item?.title ?? ''}", its payments and follow-ups will be permanently deleted.`}
        onConfirm={deleteProject}
        onCancel={close}
      />
      <ConfirmDialog
        open={dialog?.type === 'deleteFollowUp'}
        title="Delete follow-up?"
        message="This reminder will be permanently deleted."
        onConfirm={deleteFollowUp}
        onCancel={close}
      />
    </>
  );
}
