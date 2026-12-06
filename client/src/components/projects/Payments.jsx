import { Trash2 } from 'lucide-react';
import { projectsApi } from '../../api/endpoints.js';
import { useForm } from '../../hooks/useForm.js';
import { formatDay, todayISO } from '../../utils/dates.js';
import { formatMoney, toMinorUnits } from '../../utils/money.js';
import { IconButton } from '../ui/Button.jsx';
import { EmptyState, ErrorAlert } from '../ui/Feedback.jsx';
import { FormActions, TextField } from '../ui/FormFields.jsx';

/** Record a payment. Resolves with the updated project (new balance included). */
export function PaymentForm({ project, currency, onSaved, onCancel }) {
  const form = useForm(
    { amount: '', paidOn: todayISO(), note: '' },
    {
      validate: (values) => {
        const errors = {};
        const amount = toMinorUnits(values.amount);
        if (!values.amount.trim()) errors.amount = 'Amount is required';
        else if (amount === null || amount <= 0) errors.amount = 'Enter an amount like 15000 or 15000.50';
        else if (amount > project.balanceDue) errors.amount = `Only ${formatMoney(project.balanceDue, currency)} is still due`;
        if (!values.paidOn) errors.paidOn = 'Payment date is required';
        return errors;
      },
      submit: async (values) => {
        const body = { amount: toMinorUnits(values.amount), paidOn: values.paidOn, note: values.note };
        return (await projectsApi.addPayment(project.id, body)).data;
      },
      onSuccess: onSaved,
    },
  );

  return (
    <form onSubmit={form.handleSubmit} noValidate className="space-y-4">
      {form.formError && <ErrorAlert message={form.formError} />}
      <p className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">
        Still due: <span className="font-semibold text-slate-900">{formatMoney(project.balanceDue, currency)}</span>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="payment-amount" label={`Amount (${currency})`} required inputMode="decimal" {...form.field('amount')} />
        <TextField id="payment-date" label="Paid on" type="date" required {...form.field('paidOn')} />
      </div>
      <TextField id="payment-note" label="Note" placeholder="e.g. Advance, Invoice #12, UPI" {...form.field('note')} />
      <FormActions onCancel={onCancel} submitting={form.submitting} submitLabel="Record payment" />
    </form>
  );
}

/** Payment history, newest first. */
export function PaymentList({ payments, currency, onDelete }) {
  if (payments.length === 0) {
    return <EmptyState title="No payments yet" description="Record a payment when the client pays an invoice or advance." />;
  }
  const sorted = [...payments].sort((a, b) => b.paidOn.localeCompare(a.paidOn));

  return (
    <ul className="divide-y divide-slate-100">
      {sorted.map((payment) => (
        <li key={payment.id} className="flex items-center justify-between gap-4 px-5 py-3">
          <div className="min-w-0">
            <p className="font-medium text-slate-900">{formatMoney(payment.amount, currency)}</p>
            <p className="truncate text-sm text-slate-500">
              {formatDay(payment.paidOn)}
              {payment.note && ` · ${payment.note}`}
            </p>
          </div>
          <IconButton icon={Trash2} tone="danger" label={`Delete payment of ${formatMoney(payment.amount, currency)}`} onClick={() => onDelete(payment)} />
        </li>
      ))}
    </ul>
  );
}
