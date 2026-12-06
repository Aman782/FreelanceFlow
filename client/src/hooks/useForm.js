import { useState } from 'react';

/**
 * Shared form logic for every add/edit form.
 *
 *   const form = useForm(initialValues, { validate, submit, onSuccess });
 *   <form onSubmit={form.handleSubmit}>
 *     <TextField id="name" label="Name" {...form.field('name')} />
 *
 * Flow on submit:
 *  1. Client-side `validate(values)` → { field: message }. Instant feedback, no request.
 *  2. `submit(values)` calls the API. The server validates again (it's the
 *     source of truth); its per-field errors are shown next to the same inputs.
 *  3. Errors that don't belong to a visible field are shown at the top of the form.
 */
export function useForm(initialValues, { validate, submit, onSuccess }) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  function setField(name, value) {
    setValues((current) => ({ ...current, [name]: value }));
    // Clear the field's error as soon as the user edits it.
    setErrors((current) => (current[name] ? { ...current, [name]: undefined } : current));
  }

  /** Props for an input: value, onChange, error. */
  function field(name) {
    return {
      name,
      value: values[name],
      onChange: (event) => setField(name, event.target.value),
      error: errors[name],
    };
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');

    const clientErrors = validate ? validate(values) : {};
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await submit(values);
      setErrors({});
      onSuccess?.(result);
    } catch (error) {
      const fieldErrors = error.fieldErrors ?? {};
      setErrors(fieldErrors);
      const hasHiddenErrors = Object.keys(fieldErrors).some((key) => !(key in values));
      if (Object.keys(fieldErrors).length === 0 || hasHiddenErrors) setFormError(error.message);
    } finally {
      setSubmitting(false);
    }
  }

  return { values, errors, formError, submitting, field, setField, handleSubmit };
}
