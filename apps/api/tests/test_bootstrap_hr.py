from app.bootstrap_hr import bootstrap_hr
from app.models import Account, Employee


def test_bootstrap_idempotent(session):
    link1 = bootstrap_hr(session, "boss@northwind.example", "Boss")
    link2 = bootstrap_hr(session, "boss@northwind.example", "Boss")
    assert link1 and link2 is None
    acc = session.query(Account).one()
    emp = session.query(Employee).one()
    assert acc.is_hr and emp.manager_id == emp.id
