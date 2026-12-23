import { useState } from 'react';
import styles from './Auth.module.css';

type Props = {
  id: string;
  label: string;
  value: string;
  autoComplete: 'current-password' | 'new-password';
  describedBy?: string;
  onChange: (value: string) => void;
};

export default function PasswordField({
  id,
  label,
  value,
  autoComplete,
  describedBy,
  onChange,
}: Props) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <div className={styles.authPw}>
        <input
          className="input"
          id={id}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          aria-describedby={describedBy}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          className="btn btn-ghost"
          type="button"
          aria-controls={id}
          aria-pressed={shown}
          onClick={() => setShown(!shown)}
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
    </>
  );
}
