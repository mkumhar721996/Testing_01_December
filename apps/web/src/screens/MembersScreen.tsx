import { useCallback, useEffect, useState } from 'react';
import { createMember, listMembers } from '../api';
import type { Member } from '../api';
import CreateMemberModal from './CreateMemberModal';
import type { Draft } from './CreateMemberModal';
import styles from './MembersScreen.module.css';

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; members: Member[] };

const EMPTY_DRAFT: Draft = { name: '', email: '' };

function added(iso: string) {
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export default function MembersScreen() {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [pending, setPending] = useState(false);
  const [created, setCreated] = useState<Member | null>(null);
  const [createFailed, setCreateFailed] = useState(false);

  const fetchMembers = useCallback(() => {
    setLoad({ status: 'loading' });
    listMembers()
      .then((members) => setLoad({ status: 'ready', members }))
      .catch(() => setLoad({ status: 'error' }));
  }, []);

  useEffect(fetchMembers, [fetchMembers]);

  function openModal() {
    setCreated(null);
    setCreateFailed(false);
    setModalOpen(true);
  }

  async function submit() {
    setPending(true);
    try {
      const member = await createMember(draft.name.trim(), draft.email.trim());
      setCreated(member);
      setDraft(EMPTY_DRAFT);
      setLoad((prev) =>
        prev.status === 'ready' ? { status: 'ready', members: [...prev.members, member] } : prev,
      );
    } catch {
      setCreateFailed(true);
    }
    setPending(false);
    setModalOpen(false);
  }

  const members = load.status === 'ready' ? load.members : [];

  return (
    <>
      <div className="page-header">
        <div className="page-title">
          <h2 className={styles.title}>Team members</h2>
          <span className={styles.muted}>Everyone here has the same access to the whole dashboard.</span>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary btn-lg" type="button" onClick={openModal}>
            Create account
          </button>
        </div>
      </div>
      {created && (
        <div className="alert alert-success" role="status">
          Account created for {created.name}. We emailed {created.email} a link to set their own
          password.
        </div>
      )}
      {createFailed && (
        <div className="alert alert-danger" role="alert">
          <div className="stack stack-sm">
            <strong>We couldn't create the account.</strong>
            <span>Nothing was saved and no email was sent. Check the email address and try again.</span>
            <span>
              <button className="btn btn-secondary btn-sm" type="button" onClick={openModal}>
                Back to the form
              </button>
            </span>
          </div>
        </div>
      )}
      {load.status === 'loading' && (
        <div className="card" aria-busy="true" role="status" aria-label="Loading team members">
          {[1, 2, 3].map((n) => (
            <div key={n} className={`skeleton ${styles.skeletonRow}`} />
          ))}
        </div>
      )}
      {load.status === 'error' && (
        <div className="alert alert-danger" role="alert">
          <div className="stack stack-sm">
            <strong>We couldn't load the team members.</strong>
            <span>
              <button className="btn btn-secondary btn-sm" type="button" onClick={fetchMembers}>
                Try again
              </button>
            </span>
          </div>
        </div>
      )}
      {load.status === 'ready' && members.length === 0 && (
        <div className="card">
          <div className="empty-state">
            <h3>No team members yet</h3>
            <p>Create an account for each teammate. They set their own password from an emailed link.</p>
          </div>
        </div>
      )}
      {members.length > 0 && (
        <div className="card card-flush">
          <table className={styles.tbl}>
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th className={styles.hideSm}>Added</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.id}>
                  <td>{m.name}</td>
                  <td>{m.email}</td>
                  <td className={styles.hideSm}>{added(m.created_at)}</td>
                  <td>
                    <span className={`badge ${m.status === 'Active' ? 'badge-success' : 'badge-warning'}`}>
                      {m.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modalOpen && (
        <CreateMemberModal
          draft={draft}
          pending={pending}
          onChange={setDraft}
          onSubmit={submit}
          onClose={() => setModalOpen(false)}
        />
      )}
    </>
  );
}
