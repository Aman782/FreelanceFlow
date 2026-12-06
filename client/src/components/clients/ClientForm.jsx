import { clientsApi } from '../../api/endpoints.js';
import { useForm } from '../../hooks/useForm.js';
import { EMAIL_REGEX } from '../../utils/constants.js';
import { ErrorAlert } from '../ui/Feedback.jsx';
import { FormActions, TextAreaField, TextField } from '../ui/FormFields.jsx';

function validate(values) {
  const errors = {};
  if (!values.name.trim()) errors.name = 'Name is required';
  if (values.email.trim() && !EMAIL_REGEX.test(values.email.trim())) errors.email = 'Enter a valid email address';
  if (!/^[0-9+()\-.\s]*$/.test(values.phone)) errors.phone = 'Phone can only contain digits, spaces and + ( ) - .';
  return errors;
}

/** Add or edit a client. Pass `client` to edit; omit it to create. */
export default function ClientForm({ client, onSaved, onCancel }) {
  const form = useForm(
    {
      name: client?.name ?? '',
      company: client?.company ?? '',
      email: client?.email ?? '',
      phone: client?.phone ?? '',
      notes: client?.notes ?? '',
    },
    {
      validate,
      submit: async (values) => {
        const response = client ? await clientsApi.update(client.id, values) : await clientsApi.create(values);
        return response.data;
      },
      onSuccess: onSaved,
    },
  );

  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-4">
      {form.formError && <ErrorAlert message={form.formError} />}
      <TextField id="client-name" label="Contact name" required autoComplete="off" {...form.field('name')} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="client-company" label="Company" autoComplete="off" {...form.field('company')} />
        <TextField id="client-phone" label="Phone" type="tel" {...form.field('phone')} />
      </div>
      <TextField id="client-email" label="Email" type="email" autoComplete="off" {...form.field('email')} />
      <TextAreaField id="client-notes" label="Notes" hint="Anything worth remembering: preferences, billing details…" {...form.field('notes')} />
      <FormActions onCancel={onCancel} submitting={form.submitting} submitLabel={client ? 'Save changes' : 'Add client'} />
    </form>
  );
}
