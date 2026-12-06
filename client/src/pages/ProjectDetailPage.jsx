import { ArrowLeft, CalendarClock, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { followUpsApi, projectsApi } from '../api/endpoints.js';
import FollowUpForm from '../components/followUps/FollowUpForm.jsx';
import FollowUpList from '../components/followUps/FollowUpList.jsx';
import { PaymentForm, PaymentList } from '../components/projects/Payments.jsx';
import ProjectForm from '../components/projects/ProjectForm.jsx';
import StatusBadge from '../components/projects/StatusBadge.jsx';
import Button from '../components/ui/Button.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { Badge, Card, CardHeader, PageHeader, ProgressBar } from '../components/ui/Display.jsx';
import { EmptyState, ErrorAlert, PageLoader } from '../components/ui/Feedback.jsx';
import Modal from '../components/ui/Modal.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { formatDay, formatTimestamp } from '../utils/dates.js';
import { formatMoney, percentPaid } from '../utils/money.js';

const BackLink = () => (
  <Link to="/projects" className="mb-2 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700">
    <ArrowLeft className="size-4" aria-hidden="true" /> Projects
  </Link>
);

function Money({ label, value, emphasis }) {
  return (
    <div>
      <dt className="text-sm text-slate-500">{label}</dt>
      <dd className={emphasis ? 'mt-1 text-2xl font-semibold text-slate-900' : 'mt-1 text-2xl font-semibold text-slate-700'}>{value}</dd>
    </div>
  );
}

function Detail({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right text-slate-900">{children}</dd>
    </div>
  );
}

export default function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const currency = user.currency;

  const project = useApi((signal) => projectsApi.get(projectId, signal), [projectId]);
  const followUps = useApi((signal) => followUpsApi.list({ project: projectId, limit: 50 }, signal), [projectId]);
  useDocumentTitle(project.data?.title ?? 'Project');

  const [dialog, setDialog] = useState(null); // { type, item }
  const close = () => setDialog(null);

  if (project.loading && !project.data) return <PageLoader label="Loading project…" />;
  if (project.error?.status === 404) {
    return (
      <EmptyState
        title="Project not found"
        description="It may have been deleted."
        action={<Link to="/projects" className="text-sm font-medium text-indigo-600">Back to projects</Link>}
      />
    );
  }
  if (project.error) return <ErrorAlert title="Couldn't load this project" message={project.error.message} onRetry={project.reload} />;

  const data = project.data;
  const percent = percentPaid(data.amountPaid, data.budget);
  const fullyPaid = data.budget > 0 && data.balanceDue === 0;

  function afterSave(message, ...lists) {
    toast.success(message);
    close();
    lists.forEach((list) => list.reload());
  }

  async function deleteProject() {
    await projectsApi.remove(data.id);
    toast.success(`${data.title} deleted`);
    navigate('/projects', { replace: true });
  }

  async function deletePayment() {
    await projectsApi.removePayment(data.id, dialog.item.id);
    afterSave('Payment deleted', project);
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
        title={data.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={data.status} />
            {data.client && (
              <Link to={`/clients/${data.client.id}`} className="hover:text-indigo-600">
                {data.client.name}
                {data.client.company && ` · ${data.client.company}`}
              </Link>
            )}
          </span>
        }
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => setDialog({ type: 'editProject' })}>Edit</Button>
            <Button variant="secondary" icon={Trash2} onClick={() => setDialog({ type: 'deleteProject' })}>Delete</Button>
          </>
        }
      />

      <Card className="p-5">
        <dl className="grid gap-6 sm:grid-cols-3">
          <Money label="Budget" value={formatMoney(data.budget, currency)} emphasis />
          <Money label="Received" value={formatMoney(data.amountPaid, currency)} />
          <Money label="Balance due" value={formatMoney(data.balanceDue, currency)} />
        </dl>
        <div className="mt-5">
          <div className="mb-1 flex justify-between text-xs text-slate-500">
            <span>Payment progress</span>
            <span>{percent}%</span>
          </div>
          <ProgressBar percent={percent} />
        </div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="h-fit">
          <CardHeader title="Details" />
          <dl className="divide-y divide-slate-100 px-5 py-2">
            <Detail label="Start date">{formatDay(data.startDate)}</Detail>
            <Detail label="Due date">{formatDay(data.dueDate)}</Detail>
            <Detail label="Created">{formatTimestamp(data.createdAt)}</Detail>
          </dl>
          {data.description && (
            <div className="border-t border-slate-100 px-5 py-4">
              <h3 className="text-xs font-medium tracking-wide text-slate-500 uppercase">Description</h3>
              <p className="mt-1 text-sm whitespace-pre-line text-slate-700">{data.description}</p>
            </div>
          )}
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader
              title="Payments"
              action={
                fullyPaid ? (
                  <Badge tone="emerald">Fully paid</Badge>
                ) : (
                  <Button size="sm" icon={Plus} disabled={data.budget === 0} onClick={() => setDialog({ type: 'newPayment' })}>
                    Record payment
                  </Button>
                )
              }
            />
            {data.budget === 0 && data.payments.length === 0 ? (
              <EmptyState title="No budget set" description="Edit the project to set a budget before recording payments." />
            ) : (
              <PaymentList payments={data.payments} currency={currency} onDelete={(item) => setDialog({ type: 'deletePayment', item })} />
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
              <EmptyState icon={CalendarClock} title="No follow-ups for this project" />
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

      <Modal open={dialog?.type === 'editProject'} onClose={close} title="Edit project" size="lg">
        <ProjectForm project={data} onSaved={() => afterSave('Project updated', project, followUps)} onCancel={close} />
      </Modal>

      <Modal open={dialog?.type === 'newPayment'} onClose={close} title="Record payment">
        <PaymentForm project={data} currency={currency} onSaved={() => afterSave('Payment recorded', project)} onCancel={close} />
      </Modal>

      <Modal
        open={dialog?.type === 'newFollowUp' || dialog?.type === 'editFollowUp'}
        onClose={close}
        title={dialog?.type === 'editFollowUp' ? 'Edit follow-up' : 'Add follow-up'}
      >
        <FollowUpForm
          followUp={dialog?.item}
          defaultClientId={data.client?.id}
          defaultProjectId={data.id}
          onSaved={() => afterSave(dialog?.item ? 'Follow-up updated' : 'Follow-up added', followUps)}
          onCancel={close}
        />
      </Modal>

      <ConfirmDialog
        open={dialog?.type === 'deleteProject'}
        title="Delete project?"
        message={`"${data.title}", its payment history and its follow-ups will be permanently deleted.`}
        onConfirm={deleteProject}
        onCancel={close}
      />
      <ConfirmDialog
        open={dialog?.type === 'deletePayment'}
        title="Delete payment?"
        message={dialog?.item ? `The payment of ${formatMoney(dialog.item.amount, currency)} on ${formatDay(dialog.item.paidOn)} will be removed.` : ''}
        onConfirm={deletePayment}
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
