import { useEffect, useState } from 'react';
import { api } from './api';
import EmployeeForm from './EmployeeForm';
import { Employee } from './types';

export function NewEmployeePage() {
  return (
    <div className="stack">
      <h1>Add employee</h1>
      <EmployeeForm mode="create" />
    </div>
  );
}

export function EditEmployeePage({ id }: { id: number }) {
  const [employee, setEmployee] = useState<Employee | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api<Employee>(`/employees/${id}`)
      .then(setEmployee)
      .catch(() => setFailed(true));
  }, [id]);

  if (failed)
    return (
      <div className="empty-state">
        <h2>We couldn't find that employee</h2>
      </div>
    );
  if (!employee) return <div className="skeleton" aria-busy="true" aria-label="Loading employee" />;
  return (
    <div className="stack">
      <h1>Edit employee</h1>
      <EmployeeForm mode="edit" initial={employee} />
    </div>
  );
}
