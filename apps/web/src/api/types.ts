export type Person = { id: number; name: string };
export type Member = Person & { role: 'manager' | 'member' };
export type Project = { id: number; name: string };

export type DefectSummary = {
  id: number;
  key: string;
  title: string;
  status: string;
  severity: string;
  priority: string | null;
  reporter: Person;
  assignee: Person | null;
  created_at: string;
};

export type HistoryEntry = {
  at: string;
  actor: Person;
  field: string | null;
  text: string;
};

export type DefectDetail = DefectSummary & {
  project_id: number;
  project_name: string;
  description: string;
  permissions: { can_edit_text: boolean; can_triage: boolean };
  history: HistoryEntry[];
};

export type DefectList = { items: DefectSummary[]; total: number };

export type DefectOptions = { severities: string[]; priorities: string[] };

export type ListParams = {
  q?: string;
  status?: string;
  severity?: string;
  priority?: string;
  assignee?: string;
  reporter?: string;
};

export type CreateDefectInput = {
  title: string;
  description?: string;
  severity: string;
  priority?: string;
};

export type PatchDefectInput = Partial<{
  title: string;
  description: string;
  severity: string;
  priority: string;
  assignee_id: number | null;
}>;
