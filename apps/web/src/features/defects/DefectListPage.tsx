import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  getCurrentUserId,
  getDefectOptions,
  getMembers,
  getProjects,
  listDefects,
} from '../../api/client';
import type { DefectList, DefectOptions, ListParams, Member } from '../../api/types';
import { useToast } from '../../components/Toast';
import { CreateDefectModal } from './CreateDefectModal';
import { SeverityBadge, StatusBadge } from './DefectBadges';
import styles from './DefectListPage.module.css';
import { PersonCell } from './PersonCell';

const STATUSES = ['New', 'In progress', 'Resolved', 'Closed'];
const SEARCH_DEBOUNCE_MS = 250;
const NO_FILTERS = { status: '', severity: '', priority: '', assignee: '', reporter: '' };
const NO_OPTIONS: DefectOptions = { severities: [], priorities: [] };

type Filters = typeof NO_FILTERS;
type Load = { state: 'loading' } | { state: 'error' } | { state: 'ready'; data: DefectList };

function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" aria-hidden="true">
      <use href={`/icons.svg#i-${name}`} />
    </svg>
  );
}

export default function DefectListPage() {
  const projectId = Number(useParams().projectId);
  const [projectName, setProjectName] = useState('');
  const [members, setMembers] = useState<Member[]>([]);
  const [options, setOptions] = useState<DefectOptions>(NO_OPTIONS);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [load, setLoad] = useState<Load>({ state: 'loading' });
  const [creating, setCreating] = useState(false);
  const [toast, showToast] = useToast();
  const latestRequest = useRef(0);

  useEffect(() => {
    getProjects()
      .then((projects) => setProjectName(projects.find((p) => p.id === projectId)?.name ?? ''))
      .catch(() => undefined);
    getMembers(projectId)
      .then(setMembers)
      .catch(() => undefined);
    getDefectOptions()
      .then(setOptions)
      .catch(() => undefined);
  }, [projectId]);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchDefects = useCallback(() => {
    setLoad({ state: 'loading' });
    const params: ListParams = { q: query, ...filters };
    const request = ++latestRequest.current;
    // Only the newest request may update the page; older responses can arrive late.
    listDefects(projectId, params).then(
      (data) => request === latestRequest.current && setLoad({ state: 'ready', data }),
      () => request === latestRequest.current && setLoad({ state: 'error' }),
    );
  }, [projectId, query, filters]);

  useEffect(fetchDefects, [fetchDefects]);

  const filtering = query !== '' || Object.values(filters).some(Boolean);
  const viewerName = members.find((m) => m.id === getCurrentUserId())?.name ?? 'you';
  const setFilter = (key: keyof Filters) => (value: string) =>
    setFilters((current) => ({ ...current, [key]: value }));

  function clearAll() {
    setSearch('');
    setQuery('');
    setFilters(NO_FILTERS);
  }

  function reported(key: string) {
    setCreating(false);
    fetchDefects();
    showToast(`${key} reported. Status New, owner unassigned.`);
  }

  const openCreate = () => setCreating(true);

  return (
    <div className="page" data-layout="table">
      <div className="page-header">
        <div>
          <h1 className="page-title">Defects</h1>
          <p className="text-muted" style={{ margin: 0 }}>
            {projectName}
          </p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary" type="button" onClick={openCreate}>
            <Icon name="plus" />
            Report defect
          </button>
        </div>
      </div>

      <div className="page-body stack">
        <div className="toolbar">
          <form className={styles.filters} role="search" onSubmit={(e) => e.preventDefault()}>
            <div className={`field ${styles.search}`}>
              <label htmlFor="q">Search defects</label>
              <input
                id="q"
                className="input"
                type="search"
                placeholder="Search titles and descriptions, for example timeout"
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <span className="field-hint">
                Searches only projects you are a member of. Showing {projectName}.
              </span>
            </div>
            <FilterSelect id="f-status" label="Status" all="All statuses" value={filters.status}
              onChange={setFilter('status')}>
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </FilterSelect>
            <FilterSelect id="f-sev" label="Severity" all="All severities" value={filters.severity}
              onChange={setFilter('severity')}>
              {options.severities.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </FilterSelect>
            <FilterSelect id="f-pri" label="Priority" all="All priorities" value={filters.priority}
              onChange={setFilter('priority')}>
              {options.priorities.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </FilterSelect>
            <FilterSelect id="f-own" label="Owner" all="All owners" value={filters.assignee}
              onChange={setFilter('assignee')}>
              <option value="none">Unassigned</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </FilterSelect>
            <FilterSelect id="f-rep" label="Reporter" all="All reporters" value={filters.reporter}
              onChange={setFilter('reporter')}>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </FilterSelect>
          </form>
        </div>

        {load.state === 'loading' && (
          <div aria-busy="true">
            <div className="table-wrap">
              <div className="stack" style={{ padding: 'var(--density-padding)' }}>
                {[0, 1, 2, 3, 4].map((i) => (
                  <div key={i} className={`skeleton ${styles.skeletonRow}`} />
                ))}
              </div>
            </div>
            <p className={`text-sm text-muted ${styles.status}`} role="status">
              Loading defects…
            </p>
          </div>
        )}

        {load.state === 'error' && (
          <div className="alert alert-danger" role="alert">
            <div className="stack-sm">
              <strong>We couldn’t load the defects</strong>
              <span>Your changes are safe. Check your connection and try again.</span>
              <div>
                <button className="btn btn-secondary btn-sm" type="button" onClick={fetchDefects}>
                  Try again
                </button>
              </div>
            </div>
          </div>
        )}

        {load.state === 'ready' && load.data.total === 0 && !filtering && (
          <div className="empty-state">
            <h2>No defects reported yet</h2>
            <p className="text-muted">
              Defects you report in {projectName} appear here with their status, severity and owner.
            </p>
            <button className="btn btn-primary" type="button" onClick={openCreate}>
              <Icon name="plus" />
              Report defect
            </button>
          </div>
        )}

        {load.state === 'ready' && load.data.total === 0 && filtering && (
          <div className="empty-state">
            <h2>No defects match</h2>
            <p className="text-muted">
              Nothing in {projectName} matches your search and filters. Defects in projects you are
              not a member of are never searched.
            </p>
            <button className="btn btn-secondary" type="button" onClick={clearAll}>
              Clear search and filters
            </button>
          </div>
        )}

        {load.state === 'ready' && load.data.total > 0 && (
          <div>
            <p className={`text-sm text-muted ${styles.status}`} aria-live="polite">
              {load.data.total} {load.data.total === 1 ? 'defect' : 'defects'}
            </p>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">Key</th>
                    <th scope="col">Title</th>
                    <th scope="col">Status</th>
                    <th scope="col">Severity</th>
                    <th scope="col">Priority</th>
                    <th scope="col">Owner</th>
                  </tr>
                </thead>
                <tbody>
                  {load.data.items.map((defect) => (
                    <tr key={defect.id}>
                      <td className={styles.mono}>{defect.key}</td>
                      <td>
                        <Link className={styles.rowLink} to={`/defects/${defect.id}`}>
                          {defect.title}
                        </Link>
                      </td>
                      <td>
                        <StatusBadge status={defect.status} />
                      </td>
                      <td>
                        <SeverityBadge severity={defect.severity} />
                      </td>
                      <td>
                        {defect.priority ?? <span className="text-muted">Not set</span>}
                      </td>
                      <td>
                        <PersonCell person={defect.assignee} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {creating && (
        <CreateDefectModal
          projectId={projectId}
          options={options}
          viewerName={viewerName}
          onClose={() => setCreating(false)}
          onCreated={(defect) => reported(defect.key)}
        />
      )}
      {toast}
    </div>
  );
}

type FilterSelectProps = {
  id: string;
  label: string;
  all: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
};

function FilterSelect({ id, label, all, value, onChange, children }: FilterSelectProps) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">{all}</option>
        {children}
      </select>
    </div>
  );
}
