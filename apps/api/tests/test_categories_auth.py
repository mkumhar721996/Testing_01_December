def test_categories_require_admin(anon_client):
    url = "/api/categories"
    assert anon_client.get(url).status_code == 401
    assert anon_client.post(url, json={"name": "A"}).status_code == 401
    assert anon_client.patch(f"{url}/1", json={"name": "A"}).status_code == 401
    assert anon_client.delete(f"{url}/1").status_code == 401
