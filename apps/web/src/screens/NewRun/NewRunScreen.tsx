import { useRef, useState, type FormEvent } from 'react';
import { createRun, type CreatedRun } from '../../api/runs';
import styles from './NewRunScreen.module.css';

type Outcome = 'unreachable' | 'failed' | null;

export default function NewRunScreen() {
  const [instructions, setInstructions] = useState('');
  // Credentials live only in this component's state and are cleared after every request.
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [instructionsError, setInstructionsError] = useState(false);
  const [credentialsError, setCredentialsError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [outcome, setOutcome] = useState<Outcome>(null);
  const [startedRun, setStartedRun] = useState<CreatedRun | null>(null);

  const instructionsRef = useRef<HTMLTextAreaElement>(null);
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const badInstructions = !instructions.trim();
    const badUsername = !username.trim();
    const badPassword = !password;
    setInstructionsError(badInstructions);
    setCredentialsError(badUsername || badPassword);
    if (badInstructions || badUsername || badPassword) {
      (badInstructions ? instructionsRef : badUsername ? usernameRef : passwordRef).current?.focus();
      return;
    }
    setSubmitting(true);
    setOutcome(null);
    const result = await createRun({ instructions: instructions.trim(), username, password });
    setUsername('');
    setPassword('');
    setSubmitting(false);
    if (result.kind === 'started') {
      setStartedRun(result.run);
    } else {
      setOutcome(result.kind);
    }
  }

  function startAnother() {
    setStartedRun(null);
    setInstructions('');
    setUsername('');
    setPassword('');
    setOutcome(null);
  }

  if (startedRun) {
    return (
      <div className="stack">
        <div className="page-header">
          <div className="page-title">
            <h2 className={styles.title}>Run started</h2>
            <span className={styles.muted}>
              <span className={styles.mono}>{startedRun.key}</span> is starting.
            </span>
          </div>
          <div className="page-actions">
            <button className="btn btn-primary btn-lg" type="button" onClick={startAnother}>
              Start another run
            </button>
          </div>
        </div>
        <div className="alert alert-success" role="status">
          Run started.
        </div>
        <div className="card stack">
          <dl className={styles.summary}>
            <dt>Run</dt>
            <dd>
              <span className={styles.mono}>{startedRun.key}</span>{' '}
              <span className="badge badge-primary">Starting</span>
            </dd>
            <dt>Instructions</dt>
            <dd>{startedRun.instructions}</dd>
            <dt>ARC test credentials</dt>
            <dd>Not shown. They were used to start this run and are not kept.</dd>
          </dl>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <div className="page-header">
        <div className="page-title">
          <h2 className={styles.title}>New run</h2>
          <span className={styles.muted}>
            Describe what to test in your own words, then start the run.
          </span>
        </div>
      </div>
      {outcome === 'unreachable' && (
        <div className="alert alert-danger" role="alert">
          <div className="stack stack-sm">
            <strong>We couldn't reach the test system.</strong>
            <span>
              No run was created. Your instructions are still below; enter the test credentials
              again and try again, or check that the test system is up.
            </span>
          </div>
        </div>
      )}
      {outcome === 'failed' && (
        <div className="alert alert-danger" role="alert">
          <div className="stack stack-sm">
            <strong>We couldn't start the run. Try again.</strong>
            <span>
              No run was created. Your instructions are still below; enter the test credentials
              again.
            </span>
          </div>
        </div>
      )}
      <div className={styles.setup}>
        <div className="card">
          <form className="stack" onSubmit={handleSubmit} noValidate>
            <div className="field">
              <label htmlFor="instructions">What should we test?</label>
              <textarea
                className={`input ${styles.textarea}`}
                id="instructions"
                ref={instructionsRef}
                rows={5}
                autoComplete="off"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                aria-invalid={instructionsError || undefined}
                aria-describedby="instructions-hint instructions-error"
                required
              />
              <span className="field-hint" id="instructions-hint">
                Plain language is fine, for example the journey a customer takes.
              </span>
              {instructionsError && (
                <span className="field-error" id="instructions-error" role="alert">
                  Describe what to test before starting the run.
                </span>
              )}
            </div>
            <fieldset className={`stack ${styles.credentials}`}>
              <legend className={styles.legend}>ARC's test credentials</legend>
              <span className="field-hint" id="credentials-hint">
                Enter them fresh for every run. They are never shown again once the run starts.
              </span>
              <div className="field">
                <label htmlFor="username">Username</label>
                <input
                  className="input"
                  id="username"
                  ref={usernameRef}
                  type="text"
                  autoComplete="off"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  aria-invalid={(credentialsError && !username.trim()) || undefined}
                  aria-describedby="credentials-hint credentials-error"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="password">Password</label>
                <input
                  className="input"
                  id="password"
                  ref={passwordRef}
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  aria-invalid={(credentialsError && !password) || undefined}
                  aria-describedby="credentials-error"
                  required
                />
                {credentialsError && (
                  <span className="field-error" id="credentials-error" role="alert">
                    Enter both the username and the password.
                  </span>
                )}
              </div>
            </fieldset>
            <div>
              <button className="btn btn-primary btn-lg" type="submit" disabled={submitting}>
                {submitting ? 'Starting run…' : 'Start run'}
              </button>
            </div>
          </form>
        </div>
        <aside className="card stack stack-sm" aria-labelledby="help-title">
          <h3 className={styles.helpTitle} id="help-title">
            What happens next
          </h3>
          <ol className={`${styles.steps} ${styles.muted}`}>
            <li>We check the test system can be reached.</li>
            <li>The run starts.</li>
            <li>The credentials are not shown again.</li>
          </ol>
        </aside>
      </div>
    </div>
  );
}
