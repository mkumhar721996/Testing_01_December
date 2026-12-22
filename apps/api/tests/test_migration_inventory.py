import pytest

from app.migration.inventory import (
    InvalidInventory,
    InventoryAlreadyTaken,
    read_inventory,
    take_inventory,
)
from tests.conftest import node

FIXTURE_NODES = [
    node(1, "HomePage"),
    node(2, "LandingPage"),
    node(3, "LandingPage"),
    node(4, "ClientWork"),
    node(5, "ClientWork"),
    node(6, "ClientWork"),
    node(7, "Partner"),
    node(8, "services"),
    node(9, "services"),
    node(10, "Partner", status=0),
    node(11, "article"),
]


def test_inventory_lists_published_nodes_with_count_per_type(session):
    counts = take_inventory(session, FIXTURE_NODES)
    assert counts == {"HomePage": 1, "LandingPage": 2, "ClientWork": 3, "Partner": 1, "services": 2}
    assert len(read_inventory(session)) == 9


def test_unpublished_node_not_in_inventory(session):
    take_inventory(session, [node(1, "Partner", status=0)])
    assert read_inventory(session) == []


def test_other_node_type_not_in_inventory(session):
    take_inventory(session, [node(2, "article", status=1), node(3, "careers", status=1)])
    assert read_inventory(session) == []


def test_inventory_frozen_after_kickoff(session):
    take_inventory(session, [node(1, "Partner")])
    with pytest.raises(InventoryAlreadyTaken):
        take_inventory(session, [node(1, "Partner"), node(99, "Partner")])
    assert [e.node_id for e in read_inventory(session)] == [1]


def test_duplicate_nid_rejected_without_partial_insert(session):
    with pytest.raises(InvalidInventory, match="duplicate node id 1"):
        take_inventory(session, [node(1, "Partner"), node(1, "Partner", path="/other")])
    assert read_inventory(session) == []


def test_duplicate_path_rejected_without_partial_insert(session):
    with pytest.raises(InvalidInventory, match="duplicate path"):
        take_inventory(session, [node(1, "Partner", path="/a"), node(2, "Partner", path="a/")])
    assert read_inventory(session) == []
