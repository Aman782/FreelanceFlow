import { cn } from '../../utils/cn.js';
import Button from './Button.jsx';

const CONTROL = cn(
  'block w-full rounded-lg border-0 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm ring-1 ring-inset',
  'placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:outline-none',
  'disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500',
);
const VALID = 'ring-slate-300 focus:ring-indigo-600';
const INVALID = 'ring-rose-400 focus:ring-rose-500';

/**
 * Label + control + error/hint, wired for accessibility: the label is linked
 * by id, and the error is announced through aria-describedby/aria-invalid.
 */
function Field({ id, label, error, hint, required, className, children }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-rose-500"> *</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-xs text-rose-600">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-xs text-slate-500">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

function controlProps({ id, error, hint, required }) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-required': required || undefined,
    'aria-describedby': error ? `${id}-error` : hint ? `${id}-hint` : undefined,
    className: cn(CONTROL, error ? INVALID : VALID),
  };
}

export function TextField({ id, label, error, hint, required, className, ...inputProps }) {
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <input {...inputProps} {...controlProps({ id, error, hint, required })} />
    </Field>
  );
}

export function SelectField({ id, label, error, hint, required, className, children, ...selectProps }) {
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <select {...selectProps} {...controlProps({ id, error, hint, required })}>
        {children}
      </select>
    </Field>
  );
}

export function TextAreaField({ id, label, error, hint, required, className, rows = 3, ...textareaProps }) {
  return (
    <Field id={id} label={label} error={error} hint={hint} required={required} className={className}>
      <textarea rows={rows} {...textareaProps} {...controlProps({ id, error, hint, required })} />
    </Field>
  );
}

/** Cancel + submit row at the bottom of every form. */
export function FormActions({ onCancel, submitting, submitLabel }) {
  return (
    <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
      <Button variant="secondary" onClick={onCancel} disabled={submitting}>
        Cancel
      </Button>
      <Button type="submit" loading={submitting}>
        {submitLabel}
      </Button>
    </div>
  );
}
