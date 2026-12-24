export class AccessDeniedError extends Error {}

export type ClassStatus = 'attendance_taken' | 'due_now' | 'upcoming';

export interface SchoolOverviewData {
  today: string;
  term: { name: string; week_number: number } | null;
  has_data: boolean;
  tiles: {
    students_enrolled: { count: number; joined_this_term: number };
    attendance_today: { percentage: number | null; present: number; expected: number };
    classes_today: { count: number; awaiting_attendance: number };
    fees_overdue: { count: number; oldest_days: number | null };
  };
  classes: {
    id: number;
    start_time: string;
    name: string;
    teacher: string;
    room: string;
    present: string;
    status: ClassStatus;
  }[];
  needs_attention: {
    count: number;
    items: { id: number; name: string; reason: string; student_id: number | null }[];
  };
}

export async function fetchSchoolOverview(): Promise<SchoolOverviewData> {
  const response = await fetch('/api/school/overview', { credentials: 'same-origin' });
  if (response.status === 401 || response.status === 403) {
    throw new AccessDeniedError('Access denied');
  }
  if (!response.ok) {
    throw new Error(`Overview request failed with ${response.status}`);
  }
  return response.json();
}
