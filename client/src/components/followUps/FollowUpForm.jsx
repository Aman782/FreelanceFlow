import { followUpsApi, projectsApi } from '../../api/endpoints.js';
import { useApi } from '../../hooks/useApi.js';
import { useClientOptions } from '../../hooks/useClientOptions.js';
import { useForm } from '../../hooks/useForm.js';
import { toDateInput, todayISO } from '../../utils/dates.js';
import { ErrorAlert, PageLoader } from '../ui/Feedback.jsx';
import { FormActions, SelectField, TextAreaField, TextField } from '../ui/FormFields.jsx';

function validate(values) {
  const errors = {};
  if (!values.client) errors.client = 'Choose a client';
  if (!values.dueDate) errors.dueDate = 'Pick a date';
  if (!values.note.trim()) errors.note = 'Write what the follow-up is about';
  return errors;
}

/** Add or edit a follow-up. Client and project can be pre-selected from a detail page. */
export default function FollowUpForm({ followUp, defaultClientId, defaultProjectId, onSaved, onCancel }) {
  const clients = useClientOptions();
  const form = useForm(
    {
      client: followUp?.client?.id ?? defaultClientId ?? '',
      project: followUp?.project?.id ?? defaultProjectId ?? '',
      dueDate: toDateInput(followUp?.dueDate) || todayISO(),
      note: followUp?.note ?? '',
    },
    {
      validate,
      submit: async (values) => {
        const body = { client: values.client, project: values.project || null, dueDate: values.dueDate, note: values.note };
        const response = followUp ? await followUpsApi.update(followUp.id, body) : await followUpsApi.create(body);
        return response.data;
      },
      onSuccess: onSaved,
    },
  );

  // The project list depends on the chosen client.
  const selectedClient = form.values.client;
  const projects = useApi(
    (signal) =>
      selectedClient ? projectsApi.list({ client: selectedClient, limit: 100, sort: 'title' }, signal) : Promise.resolve({ data: [] }),
    [selectedClient],
  );

  if (clients.loading && !clients.data) return <PageLoader label="Loading clients…" />;
  if (clients.error) return <ErrorAlert message={clients.error.message} onRetry={clients.reload} />;

  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-4">
      {form.formError && <ErrorAlert message={form.formError} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          id="followup-client"
          label="Client"
          required
          {...form.field('client')}
          onChange={(event) => {
            form.setField('client', event.target.value);
            form.setField('project', ''); // a project from the old client no longer fits
          }}
        >
          <option value="">Select a client…</option>
          {clients.data.map((client) => (
            <option key={client.id} value={client.id}>
              {client.name}
            </option>
          ))}
        </SelectField>
        <SelectField
          id="followup-project"
          label="Project"
          hint="Optional"
          disabled={!selectedClient || projects.loading}
          {...form.field('project')}
        >
          <option value="">No specific project</option>
          {(projects.data ?? []).map((project) => (
            <option key={project.id} value={project.id}>
              {project.title}
            </option>
          ))}
        </SelectField>
      </div>
      <TextField id="followup-date" label="Follow up on" type="date" required {...form.field('dueDate')} />
      <TextAreaField id="followup-note" label="What about?" required rows={2} placeholder="e.g. Send revised quote, chase invoice #12" {...form.field('note')} />
      <FormActions onCancel={onCancel} submitting={form.submitting} submitLabel={followUp ? 'Save changes' : 'Add follow-up'} />
    </form>
  );
}
