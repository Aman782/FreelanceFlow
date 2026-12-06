import { Briefcase, CalendarClock, Plus, Users, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import { dashboardApi, followUpsApi } from '../api/endpoints.js';
import StatCard from '../components/dashboard/StatCard.jsx';
import FollowUpList from '../components/followUps/FollowUpList.jsx';
import StatusBadge from '../components/projects/StatusBadge.jsx';
import { buttonClasses } from '../components/ui/Button.jsx';
import { Badge, Card, CardHeader, PageHeader, ProgressBar } from '../components/ui/Display.jsx';
import { EmptyState, ErrorAlert, PageLoader } from '../components/ui/Feedback.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { PROJECT_STATUSES } from '../utils/constants.js';
import { todayISO } from '../utils/dates.js';
import { formatMoney, percentPaid } from '../utils/money.js';

function GettingStarted() {
  const steps = [
    { title: 'Add your first client', text: 'Name, company and contact details.', to: '/clients?new=1' },
    { title: 'Create a project', text: 'Set a budget, status and due date.', to: '/projects?new=1' },
    { title: 'Track money and follow-ups', text: 'Record payments and schedule reminders.', to: '/follow-ups' },
  ];
  return (
    <Card className="mb-6 p-5">
      <h2 className="text-sm font-semibold text-slate-900">Get started in three steps</h2>
      <ol className="mt-4 grid gap-3 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title}>
            <Link to={step.to} className="block h-full rounded-lg border border-slate-200 p-4 transition hover:border-indigo-300 hover:bg-indigo-50/40">
              <span className="text-xs font-semibold text-indigo-600">Step {index + 1}</span>
              <p className="mt-1 font-medium text-slate-900">{step.title}</p>
              <p className="mt-0.5 text-sm text-slate-500">{step.text}</p>
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function StatusBreakdown({ counts, total }) {
  if (total === 0) return <EmptyState icon={Briefcase} title="No projects yet" />;
  const max = Math.max(...Object.values(counts), 1);
  return (
    <ul className="space-y-3 px-5 py-4">
      {PROJECT_STATUSES.map((status) => (
        <li key={status.value} className="flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0">
            <StatusBadge status={status.value} />
          </span>
          <ProgressBar className="flex-1" percent={Math.round((counts[status.value] / max) * 100)} />
          <span className="w-6 text-right font-medium text-slate-900">{counts[status.value]}</span>
        </li>
      ))}
    </ul>
  );
}

function ActiveWork({ projects, currency }) {
  if (projects.length === 0) {
    return <EmptyState icon={Briefcase} title="No active projects" description="Projects marked Active or On hold appear here." />;
  }
  return (
    <ul className="divide-y divide-slate-100">
      {projects.map((project) => {
        const percent = percentPaid(project.amountPaid, project.budget);
        return (
          <li key={project.id} className="grid gap-3 px-5 py-3 sm:grid-cols-[1fr_auto_12rem] sm:items-center">
            <div className="min-w-0">
              <Link to={`/projects/${project.id}`} className="font-medium text-slate-900 hover:text-indigo-600">
                {project.title}
              </Link>
              <p className="truncate text-sm text-slate-500">{project.client?.name}</p>
            </div>
            <div>
              <StatusBadge status={project.status} />
            </div>
            <div>
              <div className="flex justify-between text-xs text-slate-500">
                <span>{formatMoney(project.balanceDue, currency)} due</span>
                <span>{percent}% paid</span>
              </div>
              <ProgressBar className="mt-1" percent={percent} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function DashboardPage() {
  useDocumentTitle('Dashboard');
  const { user } = useAuth();
  const toast = useToast();
  const summary = useApi((signal) => dashboardApi.summary({ today: todayISO() }, signal), []);

  if (summary.loading && !summary.data) return <PageLoader label="Loading your dashboard…" />;
  if (summary.error && !summary.data) {
    return <ErrorAlert title="Couldn't load the dashboard" message={summary.error.message} onRetry={summary.reload} />;
  }

  const data = summary.data;
  const currency = user.currency;
  const { overdueCount, dueThisWeekCount, agenda } = data.followUps;

  async function toggleFollowUp(followUp) {
    try {
      await followUpsApi.update(followUp.id, { status: followUp.status === 'done' ? 'pending' : 'done' });
      toast.success('Follow-up marked as done');
      summary.reload();
    } catch (error) {
      toast.error(error.message);
    }
  }

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.name.split(' ')[0]}`}
        description="Here's what's happening with your freelance work."
        actions={
          <>
            <Link to="/clients?new=1" className={buttonClasses({ variant: 'secondary' })}>
              <Plus className="size-4" aria-hidden="true" /> New client
            </Link>
            <Link to="/projects?new=1" className={buttonClasses()}>
              <Plus className="size-4" aria-hidden="true" /> New project
            </Link>
          </>
        }
      />

      {data.clientCount === 0 && <GettingStarted />}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Clients" value={data.clientCount} icon={Users} tone="sky" />
        <StatCard
          label="Active projects"
          value={data.activeProjectCount}
          hint={`${data.projectCount} ${data.projectCount === 1 ? 'project' : 'projects'} in total`}
          icon={Briefcase}
          tone="indigo"
        />
        <StatCard
          label="Total budget"
          value={formatMoney(data.totalBudget, currency)}
          hint="Agreed work, excl. leads"
          icon={Wallet}
          tone="emerald"
        />
        <StatCard
          label="Pending payments"
          value={formatMoney(data.pendingPayments, currency)}
          hint={`${formatMoney(data.totalReceived, currency)} received so far`}
          icon={CalendarClock}
          tone="amber"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader
            title="Follow-ups"
            description="Overdue and due in the next 7 days"
            action={
              <div className="flex items-center gap-2">
                {overdueCount > 0 && <Badge tone="rose">{overdueCount} overdue</Badge>}
                {dueThisWeekCount > 0 && <Badge tone="amber">{dueThisWeekCount} this week</Badge>}
                <Link to="/follow-ups" className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
                  View all
                </Link>
              </div>
            }
          />
          {agenda.length === 0 ? (
            <EmptyState icon={CalendarClock} title="You're all caught up" description="No follow-ups due this week." />
          ) : (
            <FollowUpList followUps={agenda} onToggle={toggleFollowUp} />
          )}
        </Card>

        <Card>
          <CardHeader title="Projects by status" />
          <StatusBreakdown counts={data.projectsByStatus} total={data.projectCount} />
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Active work"
          description="Active and on-hold projects, most recently updated first"
          action={
            <Link to="/projects?status=active" className="text-sm font-medium text-indigo-600 hover:text-indigo-500">
              View all
            </Link>
          }
        />
        <ActiveWork projects={data.recentProjects} currency={currency} />
      </Card>
    </>
  );
}
