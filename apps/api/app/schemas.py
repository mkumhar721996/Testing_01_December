from datetime import date

from pydantic import BaseModel


class Term(BaseModel):
    name: str
    week_number: int


class StudentsTile(BaseModel):
    count: int
    joined_this_term: int


class AttendanceTile(BaseModel):
    percentage: int | None
    present: int
    expected: int


class ClassesTile(BaseModel):
    count: int
    awaiting_attendance: int


class FeesTile(BaseModel):
    count: int
    oldest_days: int | None


class Tiles(BaseModel):
    students_enrolled: StudentsTile
    attendance_today: AttendanceTile
    classes_today: ClassesTile
    fees_overdue: FeesTile


class ClassRow(BaseModel):
    id: int
    start_time: str
    name: str
    teacher: str
    room: str
    present: str
    status: str  # attendance_taken, due_now or upcoming


class AttentionEntry(BaseModel):
    id: int
    name: str
    reason: str
    student_id: int | None


class NeedsAttention(BaseModel):
    count: int
    items: list[AttentionEntry]


class SchoolOverview(BaseModel):
    today: date
    term: Term | None
    has_data: bool
    tiles: Tiles
    classes: list[ClassRow]
    needs_attention: NeedsAttention
