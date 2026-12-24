export interface HrDashboardData {
  headcount: { total: number; by_department: { department: string; count: number }[] };
  leave: { on_leave_today: number; pending_requests: number };
  open_tasks: { id: number; title: string; due_date: string }[];
}

export class ApiError extends Error {
  status: number;

  constructor(status: number) {
    super(`Request failed with status ${status}`);
    this.status = status;
  }
}

export async function fetchHrDashboard(): Promise<HrDashboardData> {
  const response = await fetch('/api/hr/dashboard', { credentials: 'include' });
  if (!response.ok) {
    throw new ApiError(response.status);
  }
  return response.json();
}
