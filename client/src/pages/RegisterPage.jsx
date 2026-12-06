import { Link } from 'react-router';
import Button from '../components/ui/Button.jsx';
import { ErrorAlert } from '../components/ui/Feedback.jsx';
import { SelectField, TextField } from '../components/ui/FormFields.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useForm } from '../hooks/useForm.js';
import { CURRENCIES, EMAIL_REGEX } from '../utils/constants.js';

function validate(values) {
  const errors = {};
  if (values.name.trim().length < 2) errors.name = 'Enter your name (at least 2 characters)';
  if (!values.email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_REGEX.test(values.email.trim())) errors.email = 'Enter a valid email address';
  if (values.password.length < 8) errors.password = 'Password must be at least 8 characters';
  if (values.confirmPassword !== values.password) errors.confirmPassword = "Passwords don't match";
  return errors;
}

export default function RegisterPage() {
  useDocumentTitle('Create account');
  const { register } = useAuth();
  const form = useForm(
    { name: '', email: '', password: '', confirmPassword: '', currency: 'INR' },
    {
      validate,
      // confirmPassword is checked here in the browser only; the API never needs it.
      submit: ({ confirmPassword, ...details }) => register(details),
    },
  );

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Create your account</h1>
      <p className="mt-1 text-sm text-slate-500">Start organising your freelance work in minutes.</p>

      <form onSubmit={form.handleSubmit} noValidate className="mt-8 space-y-5">
        {form.formError && <ErrorAlert message={form.formError} />}
        <TextField id="register-name" label="Your name" autoComplete="name" {...form.field('name')} />
        <TextField id="register-email" label="Email address" type="email" autoComplete="email" {...form.field('email')} />
        <TextField
          id="register-password"
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters"
          {...form.field('password')}
        />
        <TextField id="register-confirm" label="Confirm password" type="password" autoComplete="new-password" {...form.field('confirmPassword')} />
        <SelectField id="register-currency" label="Currency" hint="Used for all budgets and payments" {...form.field('currency')}>
          {CURRENCIES.map((currency) => (
            <option key={currency.code} value={currency.code}>
              {currency.label}
            </option>
          ))}
        </SelectField>
        <Button type="submit" className="w-full" loading={form.submitting}>
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
          Log in
        </Link>
      </p>
    </div>
  );
}
