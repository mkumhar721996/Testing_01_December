import { useState, type FormEvent } from 'react';
import { register } from '../api/auth';
import { ApiError } from '../api/client';
import { EMAIL_FORMAT_MESSAGE, isEmail } from '../validation';

type Field = 'name' | 'email' | 'password';
type Errors = Partial<Record<Field, string>>;

const FIELDS: Field[] = ['name', 'email', 'password'];

export default function RegisterPanel({ onCreated }: { onCreated: (email: string) => void }) {
  const [values, setValues] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);

  function edit(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const found: Errors = {};
    if (!values.name.trim()) found.name = 'Enter your name.';
    if (!isEmail(values.email)) found.email = EMAIL_FORMAT_MESSAGE;
    if (values.password.length < 8) found.password = 'Use at least 8 characters.';
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setPending(true);
    try {
      await register(values.name, values.email, values.password);
      onCreated(values.email.trim().toLowerCase());
    } catch (failure) {
      if (failure instanceof ApiError && failure.code === 'email_taken') {
        setErrors({ email: 'An account with this email address already exists. Sign in instead.' });
      } else if (failure instanceof ApiError && failure.status === 422) {
        const mapped: Errors = {};
        for (const field of FIELDS) {
          if (failure.fields[field]) mapped[field] = failure.fields[field];
        }
        setErrors(mapped);
      } else {
        setErrors({ email: 'We could not create your account. Try again in a moment.' });
      }
    } finally {
      setPending(false);
    }
  }

  const props = (field: Field, id: string) => ({
    id,
    value: values[field],
    onChange: (e: { target: { value: string } }) => edit(field, e.target.value),
    className: `input${errors[field] ? ' is-invalid' : ''}`,
    'aria-invalid': errors[field] ? (true as const) : undefined,
    'aria-describedby': errors[field] ? `${id}-err` : undefined,
  });
  const error = (field: Field, id: string) =>
    errors[field] && (
      <p className="field-error" id={`${id}-err`}>
        {errors[field]}
      </p>
    );

  return (
    <section className="card stack" aria-labelledby="register-title">
      <h2 className="text-xl" id="register-title">
        Create an account
      </h2>
      <form className="stack" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="reg-name">Name</label>
          <input type="text" autoComplete="name" placeholder="Your name" {...props('name', 'reg-name')} />
          {error('name', 'reg-name')}
        </div>
        <div className="field">
          <label htmlFor="reg-email">Email</label>
          <input
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            {...props('email', 'reg-email')}
          />
          <p className="field-hint">We send your order updates and a verification link here.</p>
          {error('email', 'reg-email')}
        </div>
        <div className="field">
          <label htmlFor="reg-password">Password</label>
          <input type="password" autoComplete="new-password" {...props('password', 'reg-password')} />
          <p className="field-hint">At least 8 characters.</p>
          {error('password', 'reg-password')}
        </div>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          Create account
        </button>
      </form>
    </section>
  );
}
