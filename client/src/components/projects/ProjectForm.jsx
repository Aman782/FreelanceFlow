import { Link } from 'react-router';
import { projectsApi } from '../../api/endpoints.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useClientOptions } from '../../hooks/useClientOptions.js';
import { useForm } from '../../hooks/useForm.js';
import { PROJECT_STATUSES } from '../../utils/constants.js';
import { toDateInput } from '../../utils/dates.js';
import { toMajorInput, toMinorUnits } from '../../utils/money.js';
import { buttonClasses } from '../ui/Button.jsx';
import { EmptyState, ErrorAlert, PageLoader } from '../ui/Feedback.jsx';
import { FormActions, SelectField, TextAreaField, TextField } from '../ui/FormFields.jsx';

function validate(values) {
  const errors = {};
  if (!values.client) errors.client = 'Choose a client';
  if (!values.title.trim()) errors.title = 'Title is required';
  if (values.budget.trim() && toMinorUnits(values.budget) === null) errors.budget = 'Enter an amount like 25000 or 25000.50';
  if (values.startDate && values.dueDate && values.dueDate < values.startDate) {
    errors.dueDate = 'Due date must be on or after the start date';
  }
  return errors;
}

/** Add or edit a project. `defaultClientId` pre-selects a client (from the client page). */
export default function ProjectForm({ project, defaultClientId, onSaved, onCancel }) {
  const { user } = useAuth();
  const clients = useClientOptions();
  const form = useForm(
    {
      client: project?.client?.id ?? defaultClientId ?? '',
      title: project?.title ?? '',
      status: project?.status ?? 'lead',
      budget: project ? toMajorInput(project.budget) : '',
      startDate: toDateInput(project?.startDate),
      dueDate: toDateInput(project?.dueDate),
      description: project?.description ?? '',
    },
    {
      validate,
      submit: async (values) => {
        const body = {
          client: values.client,
          title: values.title,
          status: values.status,
          budget: toMinorUnits(values.budget || '0'),
          startDate: values.startDate || null,
          dueDate: values.dueDate || null,
          description: values.description,
        };
        const response = project ? await projectsApi.update(project.id, body) : await projectsApi.create(body);
        return response.data;
      },
      onSuccess: onSaved,
    },
  );

  if (clients.loading && !clients.data) return <PageLoader label="Loading clients…" />;
  if (clients.error) return <ErrorAlert message={clients.error.message} onRetry={clients.reload} />;
  if (clients.data.length === 0) {
    return (
      <EmptyState
        title="Add a client first"
        description="Every project belongs to a client. Create one, then come back to add the project."
        action={
          <Link to="/clients?new=1" className={buttonClasses()} onClick={onCancel}>
            Add a client
          </Link>
        }
      />
    );
  }

  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-4">
      {form.formError && <ErrorAlert message={form.formError} />}
      <TextField id="project-title" label="Project title" required autoComplete="off" {...form.field('title')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField id="project-client" label="Client" required {...form.field('client')}>
          <option value="">Select a client…</option>
          {clients.data.map((client) => (
            <option key={client.id} value={client.id}>
              {client.company ? `${client.name} (${client.company})` : client.name}
            </option>
          ))}
        </SelectField>
        <SelectField id="project-status" label="Status" {...form.field('status')}>
          {PROJECT_STATUSES.map((status) => (
            <option key={status.value} value={status.value}>
              {status.label}
            </option>
          ))}
        </SelectField>
      </div>
      <TextField
        id="project-budget"
        label={`Budget (${user.currency})`}
        inputMode="decimal"
        placeholder="e.g. 50000"
        hint="The total agreed price. Payments are recorded on the project page."
        {...form.field('budget')}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="project-start" label="Start date" type="date" {...form.field('startDate')} />
        <TextField id="project-due" label="Due date" type="date" {...form.field('dueDate')} />
      </div>
      <TextAreaField id="project-description" label="Description" rows={3} {...form.field('description')} />
      <FormActions onCancel={onCancel} submitting={form.submitting} submitLabel={project ? 'Save changes' : 'Create project'} />
    </form>
  );
}
