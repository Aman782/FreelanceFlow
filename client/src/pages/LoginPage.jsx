import { Link } from 'react-router';
import Button from '../components/ui/Button.jsx';
import { ErrorAlert } from '../components/ui/Feedback.jsx';
import { TextField } from '../components/ui/FormFields.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useForm } from '../hooks/useForm.js';
import { EMAIL_REGEX } from '../utils/constants.js';

function validate(values) {
  const errors = {};
  if (!values.email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_REGEX.test(values.email.trim())) errors.email = 'Enter a valid email address';
  if (!values.password) errors.password = 'Password is required';
  return errors;
}

export default function LoginPage() {
  useDocumentTitle('Log in');
  const { login, sessionExpired } = useAuth();
  // On success the auth status becomes 'authenticated' and PublicOnlyRoute
  // redirects to the page the user originally wanted (or the dashboard).
  const form = useForm({ email: '', password: '' }, { validate, submit: login });

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Welcome back</h1>
      <p className="mt-1 text-sm text-slate-500">Log in to manage your clients and projects.</p>

      {sessionExpired && (
        <p role="status" className="mt-6 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Your session has ended. Please log in again.
        </p>
      )}

      <form onSubmit={form.handleSubmit} noValidate className="mt-8 space-y-5">
        {form.formError && <ErrorAlert message={form.formError} />}
        <TextField id="login-email" label="Email address" type="email" autoComplete="email" {...form.field('email')} />
        <TextField id="login-password" label="Password" type="password" autoComplete="current-password" {...form.field('password')} />
        <Button type="submit" className="w-full" loading={form.submitting}>
          Log in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-600">
        New to FreelanceFlow?{' '}
        <Link to="/register" className="font-medium text-indigo-600 hover:text-indigo-500">
          Create an account
        </Link>
      </p>
    </div>
  );
}
