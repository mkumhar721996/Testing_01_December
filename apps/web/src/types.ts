export const STATUSES = ['Active', 'On leave', 'Terminated'] as const;
export type Status = (typeof STATUSES)[number];

export interface Employee {
  id: number;
  employee_number: string;
  name: string;
  work_email: string;
  department: string;
  job_title: string;
  manager_id: number | null;
  start_date: string;
  status: Status;
  phone: string | null;
  address: string | null;
  date_of_birth: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
}

export interface Options {
  departments: string[];
  managers: { id: number; name: string }[];
}

export type EmployeeInput = Record<string, string>;
