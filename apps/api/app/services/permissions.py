from app.models import Defect, ProjectMember, User


def can_edit_text(user: User, defect: Defect) -> bool:
    """Only the reporter edits the title and description, whatever the defect's status."""
    return user.id == defect.reporter_id


def can_triage(member: ProjectMember) -> bool:
    """Only a project manager sets severity, priority and owner."""
    return member.role == "manager"
