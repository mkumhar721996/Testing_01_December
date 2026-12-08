import pytest


def names(client, q):
    return [i["name"] for i in client.get("/menu/search", params={"q": q}).json()]


def test_name_match(client):
    r = client.get("/menu/search", params={"q": "pizza"})
    assert r.status_code == 200
    assert "Margherita pizza" in [i["name"] for i in r.json()]


def test_description_only_match(client):
    items = client.get("/menu/search", params={"q": "basil"}).json()
    hit = next(i for i in items if i["name"] == "Margherita pizza")
    assert hit["matched_in"] == "description"


def test_cross_category_single_list(client):
    items = client.get("/menu/search", params={"q": "lemon"}).json()
    assert {i["category"] for i in items} >= {"Desserts", "Drinks"}
    flags = [i["matched_in"] for i in items]
    assert flags == sorted(flags, key=lambda m: m != "name")
    assert items[-1]["name"] == "Crispy calamari"


def test_search_needs_no_sign_in(client):
    r = client.get("/menu/search", params={"q": "pizza"}, headers={})
    assert r.status_code == 200


def test_no_match_returns_empty(client):
    assert client.get("/menu/search", params={"q": "xylophone"}).json() == []


@pytest.mark.parametrize("q", ["", " ", "%", "_"])
def test_blank_and_wildcards_return_empty(client, q):
    assert client.get("/menu/search", params={"q": q}).json() == []


def test_too_long_term_rejected(client):
    assert client.get("/menu/search", params={"q": "a" * 101}).status_code == 422


def test_result_shape(client):
    item = client.get("/menu/search", params={"q": "caesar"}).json()[0]
    assert item["price_cents"] == 1250
    assert item["photo_url"] == "/photos/caesar.jpg"
    assert isinstance(item["available"], bool)
    assert set(item) >= {"price_cents", "available", "description", "photo_url", "category"}


@pytest.mark.parametrize("q", ["aesar", "CHICKEN"])
def test_partial_and_case_insensitive(client, q):
    assert "Chicken Caesar Salad" in names(client, q)


def test_unavailable_item_listed(client):
    item = client.get("/menu/search", params={"q": "ragù"}).json()[0]
    assert item["available"] is False
