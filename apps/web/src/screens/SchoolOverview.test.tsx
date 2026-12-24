import { fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import SchoolOverview from './SchoolOverview';
import { goTo } from '../navigation';

vi.mock('../navigation', () => ({ goTo: vi.fn() }));

const overview = {
  today: '2026-12-24',
  term: { name: 'Autumn term', week_number: 14 },
  has_data: true,
  tiles: {
    students_enrolled: { count: 482, joined_this_term: 6 },
    attendance_today: { percentage: 94, present: 52, expected: 55 },
    classes_today: { count: 18, awaiting_attendance: 2 },
    fees_overdue: { count: 7, oldest_days: 12 },
  },
  classes: [
    { id: 1, start_time: '08:30', name: 'Year 7 Maths', teacher: 'Amara Okafor', room: 'B12', present: '28 of 29', status: 'attendance_taken' },
    { id: 2, start_time: '10:45', name: 'Year 8 English', teacher: 'Priya Nair', room: 'A03', present: '–', status: 'due_now' },
    { id: 3, start_time: '12:15', name: 'Year 11 History', teacher: 'Tom Lindqvist', room: 'C07', present: '–', status: 'upcoming' },
  ],
  needs_attention: {
    count: 4,
    items: [
      { id: 1, name: 'Oldest item', reason: 'Class started 10:45', student_id: null },
      { id: 2, name: 'Noah Fischer', reason: 'Absent 3 days', student_id: 9 },
      { id: 3, name: 'Third item', reason: 'Term fees unpaid', student_id: null },
      { id: 4, name: 'Newest item', reason: 'Cover needed', student_id: null },
    ],
  },
};

function stubFetch(status: number, body?: unknown) {
  const mock = vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body });
  vi.stubGlobal('fetch', mock);
  return mock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

describe('SchoolOverview', () => {
  it('shows the four tiles with figures and sub-lines', async () => {
    stubFetch(200, overview);
    render(<SchoolOverview />);
    const check = async (label: string, main: string, sub: string) => {
      const tile = (await screen.findByText(label)).closest('.stat') as HTMLElement;
      expect(within(tile).getByText(main)).toBeInTheDocument();
      expect(within(tile).getByText(sub)).toBeInTheDocument();
    };
    await check('Students enrolled', '482', '6 joined this term');
    await check('Attendance today', '94%', '52 of 55 so far');
    await check('Classes today', '18', '2 still to take attendance');
    await check('Fees overdue', '7', 'Oldest overdue by 12 days');
  });

  it('shows the classes table in API order and the header line', async () => {
    stubFetch(200, overview);
    render(<SchoolOverview />);
    await screen.findByText('Year 7 Maths');
    expect(screen.getAllByRole('columnheader').map((h) => h.textContent)).toEqual([
      'Time', 'Class', 'Teacher', 'Room', 'Present', 'Status',
    ]);
    expect(screen.getAllByRole('row')).toHaveLength(1 + overview.classes.length);
    const rows = screen.getAllByRole('row').slice(1).map((r) => r.textContent ?? '');
    expect(rows[0]).toContain('Year 7 Maths');
    expect(rows[1]).toContain('Year 8 English');
    expect(rows[2]).toContain('Year 11 History');
    expect(screen.getByText('Attendance taken')).toBeInTheDocument();
    expect(screen.getByText('Due now')).toBeInTheDocument();
    expect(screen.getByText('Upcoming')).toBeInTheDocument();
    expect(screen.getByText('Thursday 24 Dec, Autumn term, week 14')).toBeInTheDocument();
  });

  it('omits the term from the header when there is none', async () => {
    stubFetch(200, { ...overview, term: null });
    render(<SchoolOverview />);
    expect(await screen.findByText('Thursday 24 Dec')).toBeInTheDocument();
  });

  it('shows Needs attention with its count and items oldest first', async () => {
    stubFetch(200, overview);
    render(<SchoolOverview />);
    expect(await screen.findByRole('heading', { name: 'Needs attention' })).toBeInTheDocument();
    expect(screen.getByText('4 items')).toBeInTheDocument();
    expect(screen.getByText('Noah Fischer')).toBeInTheDocument();
    expect(screen.getByText('Absent 3 days')).toBeInTheDocument();
    const text = screen.getByRole('list').textContent ?? '';
    expect(text.indexOf('Oldest item')).toBeLessThan(text.indexOf('Noah Fischer'));
    expect(text.indexOf('Noah Fischer')).toBeLessThan(text.indexOf('Newest item'));
    expect(screen.getAllByRole('link', { name: 'Follow up' })).toHaveLength(1);
  });

  it('shows the actions and navigates from them', async () => {
    stubFetch(200, overview);
    render(<SchoolOverview />);
    fireEvent.click(await screen.findByRole('button', { name: 'Take attendance' }));
    expect(goTo).toHaveBeenCalledWith('/attendance?status=pending');
    fireEvent.click(screen.getByRole('button', { name: 'View timetable' }));
    expect(goTo).toHaveBeenCalledWith('/timetable?date=2026-12-24');
    fireEvent.click(screen.getByRole('link', { name: 'Follow up' }));
    expect(goTo).toHaveBeenCalledWith('/students/9');
  });

  it('announces loading and shows no tiles', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})));
    render(<SchoolOverview />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading the school overview');
    expect(screen.queryByText('Students enrolled')).not.toBeInTheDocument();
  });

  it('shows the error with a Retry that refetches', async () => {
    const mock = stubFetch(500);
    render(<SchoolOverview />);
    expect(await screen.findByText('Could not load the school overview')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(mock).toHaveBeenCalledTimes(2);
    await screen.findByText('Could not load the school overview');
  });

  it('shows one message and no tiles when there is no data', async () => {
    stubFetch(200, { ...overview, has_data: false });
    render(<SchoolOverview />);
    expect(await screen.findByText('There is no data for this term yet')).toBeInTheDocument();
    expect(screen.queryByText('Students enrolled')).not.toBeInTheDocument();
  });

  it.each([401, 403])('shows no overview on %s', async (status) => {
    stubFetch(status);
    render(<SchoolOverview />);
    expect(
      await screen.findByText('You do not have access to the school overview'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Students enrolled')).not.toBeInTheDocument();
  });
});
