from datetime import date, time

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models, schemas


def _term_for(session: Session, today: date) -> models.Term | None:
    return session.scalars(
        select(models.Term)
        .where(models.Term.starts_on <= today, models.Term.ends_on >= today)
        .order_by(models.Term.starts_on.desc())
    ).first()


def _class_rows(session: Session, today: date, now: time) -> list[schemas.ClassRow]:
    records = {
        r.class_session_id: r
        for r in session.scalars(
            select(models.AttendanceRecord).where(models.AttendanceRecord.held_on == today)
        )
    }
    rows = session.execute(
        select(models.ClassSession, models.Teacher.full_name)
        .join(models.Teacher, models.Teacher.id == models.ClassSession.teacher_id)
        .where(models.ClassSession.weekday == today.weekday())
        .order_by(models.ClassSession.start_time)
    ).all()
    result = []
    for cs, teacher in rows:
        record = records.get(cs.id)
        if record:
            status, present = (
                "attendance_taken",
                f"{record.present_count} of {record.enrolled_count}",
            )
        else:
            status, present = ("due_now" if cs.start_time <= now else "upcoming"), "–"
        result.append(
            schemas.ClassRow(
                id=cs.id,
                start_time=cs.start_time.strftime("%H:%M"),
                name=cs.name,
                teacher=teacher,
                room=cs.room,
                present=present,
                status=status,
            )
        )
    return result


def build_overview(session: Session, today: date, now: time) -> schemas.SchoolOverview:
    term = _term_for(session, today)
    enrolled = models.Student.is_enrolled.is_(True)

    count = session.scalar(select(func.count()).select_from(models.Student).where(enrolled)) or 0
    joined = 0
    if term:
        joined = (
            session.scalar(
                select(func.count())
                .select_from(models.Student)
                .where(enrolled, models.Student.enrolled_on >= term.starts_on)
            )
            or 0
        )

    present, expected = session.execute(
        select(
            func.coalesce(func.sum(models.AttendanceRecord.present_count), 0),
            func.coalesce(func.sum(models.AttendanceRecord.enrolled_count), 0),
        ).where(models.AttendanceRecord.held_on == today)
    ).one()
    percentage = round(100 * present / expected) if expected else None

    classes = _class_rows(session, today, now)

    overdue = (
        models.FeeAccount.paid_on.is_(None),
        models.FeeAccount.due_on < today,
    )
    overdue_count, oldest_due = session.execute(
        select(func.count(), func.min(models.FeeAccount.due_on)).where(*overdue)
    ).one()

    items = [
        schemas.AttentionEntry(
            id=i.id, name=i.subject_name, reason=i.reason, student_id=i.student_id
        )
        for i in session.scalars(
            select(models.AttentionItem).order_by(models.AttentionItem.raised_at)
        )
    ]

    return schemas.SchoolOverview(
        today=today,
        term=schemas.Term(
            name=term.name, week_number=(today - term.starts_on).days // 7 + 1
        )
        if term
        else None,
        has_data=count > 0,
        tiles=schemas.Tiles(
            students_enrolled=schemas.StudentsTile(count=count, joined_this_term=joined),
            attendance_today=schemas.AttendanceTile(
                percentage=percentage, present=present, expected=expected
            ),
            classes_today=schemas.ClassesTile(
                count=len(classes),
                awaiting_attendance=sum(1 for c in classes if c.status == "due_now"),
            ),
            fees_overdue=schemas.FeesTile(
                count=overdue_count,
                oldest_days=(today - oldest_due).days if oldest_due else None,
            ),
        ),
        classes=classes,
        needs_attention=schemas.NeedsAttention(count=len(items), items=items),
    )
