"""Run the Drupal page migration: inventory (kickoff), migrate, closeout."""

import argparse
import json
import sys

from app.db import SessionLocal, engine
from app.migration.completion import closeout_report
from app.migration.inventory import InvalidInventory, InventoryAlreadyTaken, take_inventory
from app.migration.migrate import migrate_all
from app.migration.models import Base


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="app.migration.cli")
    sub = parser.add_subparsers(dest="command", required=True)
    for name in ("inventory", "migrate"):
        sub.add_parser(name).add_argument("--export", required=True, help="Drupal export JSON")
    sub.add_parser("closeout")
    args = parser.parse_args(argv)

    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        if args.command == "closeout":
            report = closeout_report(session)
            print(json.dumps(report.__dict__, indent=2))
            return 0 if report.ok else 1
        with open(args.export) as f:
            nodes = json.load(f)
        if args.command == "inventory":
            try:
                print(json.dumps(take_inventory(session, nodes), indent=2))
            except (InventoryAlreadyTaken, InvalidInventory) as exc:
                print(exc, file=sys.stderr)
                return 1
        else:
            print(json.dumps(migrate_all(session, {n["nid"]: n for n in nodes}), indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
