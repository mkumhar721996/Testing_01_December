import { useCallback, useEffect, useState, type MouseEvent } from 'react';
import {
  AccessDeniedError,
  fetchSchoolOverview,
  type ClassStatus,
  type SchoolOverviewData,
} from '../api/schoolOverview';
import Icon from '../components/Icon';
import { goTo } from '../navigation';
import styles from './SchoolOverview.module.css';

type LoadState =
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'denied' }
  | { kind: 'ready'; data: SchoolOverviewData };

const STATUS: Record<ClassStatus, { label: string; badge: string }> = {
  attendance_taken: { label: 'Attendance taken', badge: 'badge-success' },
  due_now: { label: 'Due now', badge: 'badge-warning' },
  upcoming: { label: 'Upcoming', badge: 'badge-primary' },
};

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});

function initials(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2);
}

function link(url: string) {
  return (event: MouseEvent) => {
    event.preventDefault();
    goTo(url);
  };
}

function Loading() {
  return (
    <div className="stack-lg" role="status" aria-busy="true">
      <span className="sr-only">Loading the school overview</span>
      <div className="grid grid-4" aria-hidden="true">
        {[0, 1, 2, 3].map((n) => (
          <div className="card" key={n}>
            <div className={`skeleton ${styles.skelLine}`} />
            <div className={`skeleton ${styles.skelLine}`} />
          </div>
        ))}
      </div>
      <div className={styles.mainGrid} aria-hidden="true">
        {[4, 3].map((lines) => (
          <div className="card" key={lines}>
            {Array.from({ length: lines }, (_, n) => (
              <div className={`skeleton ${styles.skelLine}`} key={n} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Overview({ data }: { data: SchoolOverviewData }) {
  const { tiles, classes, needs_attention: attention } = data;
  const attendance = tiles.attendance_today;
  const oldest = tiles.fees_overdue.oldest_days;

  return (
    <div className="stack-lg">
      <div className="grid grid-4">
        <div className="card stat">
          <span className="stat-label">Students enrolled</span>
          <span className="stat-value">{tiles.students_enrolled.count}</span>
          <span className="stat-delta">
            {tiles.students_enrolled.joined_this_term} joined this term
          </span>
        </div>
        <div className="card stat">
          <span className="stat-label">Attendance today</span>
          <span className="stat-value">
            {attendance.percentage === null ? '–' : `${attendance.percentage}%`}
          </span>
          <span className="stat-delta">
            {attendance.present} of {attendance.expected} so far
          </span>
        </div>
        <div className="card stat">
          <span className="stat-label">Classes today</span>
          <span className="stat-value">{tiles.classes_today.count}</span>
          <span className="stat-delta">
            {tiles.classes_today.awaiting_attendance} still to take attendance
          </span>
        </div>
        <div className="card stat">
          <span className="stat-label">Fees overdue</span>
          <span className="stat-value">{tiles.fees_overdue.count}</span>
          <span className="stat-delta">
            {oldest === null ? 'No overdue accounts' : `Oldest overdue by ${oldest} days`}
          </span>
        </div>
      </div>

      <div className={styles.mainGrid}>
        <section className="card card-flush" aria-labelledby="classes-title">
          <div className={`card-header ${styles.flushHeader}`}>
            <h3 id="classes-title">Today's classes</h3>
            <button
              className="btn btn-secondary btn-sm"
              type="button"
              onClick={() => goTo(`/timetable?date=${data.today}`)}
            >
              View timetable
            </button>
          </div>
          <div className={`table-wrap ${styles.flushTable}`}>
            <table className="table">
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Class</th>
                  <th scope="col">Teacher</th>
                  <th scope="col">Room</th>
                  <th scope="col" className="num">
                    Present
                  </th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {classes.map((row) => (
                  <tr key={row.id}>
                    <td className="mono">{row.start_time}</td>
                    <td>{row.name}</td>
                    <td>
                      <span className={styles.teacher}>
                        <span className="avatar" aria-hidden="true">
                          {initials(row.teacher)}
                        </span>
                        {row.teacher}
                      </span>
                    </td>
                    <td>{row.room}</td>
                    <td className="num">{row.present}</td>
                    <td>
                      <span className={`badge ${STATUS[row.status].badge}`}>
                        {STATUS[row.status].label}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card" aria-labelledby="attention-title">
          <div className="card-header">
            <h3 id="attention-title">Needs attention</h3>
            <span className="badge badge-warning">
              {attention.count} {attention.count === 1 ? 'item' : 'items'}
            </span>
          </div>
          <ul className={styles.attnList}>
            {attention.items.map((item) => (
              <li key={item.id}>
                <div>
                  <span className={styles.attnName}>{item.name}</span>
                  <div className={styles.muted}>{item.reason}</div>
                </div>
                {item.student_id !== null && (
                  <a
                    className={styles.rowLink}
                    href={`/students/${item.student_id}`}
                    onClick={link(`/students/${item.student_id}`)}
                  >
                    Follow up
                  </a>
                )}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

export default function SchoolOverview() {
  const [state, setState] = useState<LoadState>({ kind: 'loading' });

  const load = useCallback(() => {
    setState({ kind: 'loading' });
    fetchSchoolOverview().then(
      (data) => setState({ kind: 'ready', data }),
      (error) => setState({ kind: error instanceof AccessDeniedError ? 'denied' : 'error' }),
    );
  }, []);

  useEffect(load, [load]);

  const data = state.kind === 'ready' ? state.data : null;
  const showHeaderAction = data !== null && data.has_data;

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h2 className="page-title">School overview</h2>
          {data && (
            <p className={styles.muted}>
              {dateFormat.format(new Date(`${data.today}T00:00:00Z`))}
              {data.term && `, ${data.term.name}, week ${data.term.week_number}`}
            </p>
          )}
        </div>
        {showHeaderAction && (
          <button
            className="btn btn-primary"
            type="button"
            onClick={() => goTo('/attendance?status=pending')}
          >
            <Icon name="check" />
            Take attendance
          </button>
        )}
      </div>

      <div className="page-body stack-lg">
        {state.kind === 'loading' && <Loading />}
        {state.kind === 'error' && (
          <div className="alert alert-danger" role="alert">
            <div className="stack-sm">
              <strong>Could not load the school overview</strong>
              <span>Your data is safe. Try again in a moment.</span>
              <div>
                <button className="btn btn-secondary btn-sm" type="button" onClick={load}>
                  Retry
                </button>
              </div>
            </div>
          </div>
        )}
        {state.kind === 'denied' && (
          <div className="card empty-state">
            <h3>You do not have access to the school overview</h3>
          </div>
        )}
        {data && !data.has_data && (
          <div className="card empty-state">
            <Icon name="users" />
            <h3>There is no data for this term yet</h3>
          </div>
        )}
        {data && data.has_data && <Overview data={data} />}
      </div>
    </div>
  );
}
