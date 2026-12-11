"""PATCH /stores/me: onboarding categories, setup-tour fields and tagline."""


def auth(token):
    return {"Authorization": f"Bearer {token}"}


def test_onboarding_categories_saved(client, seller_token, sample_store):
    r = client.patch("/api/v1/stores/me", json={"categories": ["Makanan", "Minuman", "makanan"]},
                     headers=auth(seller_token))
    assert r.status_code == 200, r.text
    assert r.json()["categories"] == "Makanan,Minuman"


def test_setup_fields_saved_and_tagline_save_keeps_them(client, seller_token, sample_store):
    r = client.patch("/api/v1/stores/me", json={
        "description": "  Pizza oven batu  ", "theme": "terracotta",
        "promo": "Diskon 10% hari ini", "instagram": "pizzagaza",
    }, headers=auth(seller_token))
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["description"] == "Pizza oven batu"
    assert body["instagram"] == "@pizzagaza"

    # Tagline-only save must not wipe the setup fields.
    r = client.patch("/api/v1/stores/me", json={"tagline": "Pizza paling enak"}, headers=auth(seller_token))
    body = r.json()
    assert body["tagline"] == "Pizza paling enak"
    assert body["theme"] == "terracotta" and body["promo"] == "Diskon 10% hari ini"

    public = client.get(f"/api/v1/stores/{sample_store.slug}").json()
    assert public["theme"] == "terracotta" and public["instagram"] == "@pizzagaza"


def test_instagram_url_rejected(client, seller_token, sample_store):
    r = client.patch("/api/v1/stores/me", json={"instagram": "https://evil.example/x"}, headers=auth(seller_token))
    assert r.status_code == 422


def test_bad_theme_rejected(client, seller_token, sample_store):
    r = client.patch("/api/v1/stores/me", json={"theme": "neon"}, headers=auth(seller_token))
    assert r.status_code == 422


def test_requires_login(client, sample_store):
    assert client.patch("/api/v1/stores/me", json={"tagline": "x"}).status_code == 401


def test_category_with_comma_rejected(client, seller_token, sample_store):
    r = client.patch("/api/v1/stores/me", json={"categories": ["Hobi, Koleksi"]}, headers=auth(seller_token))
    assert r.status_code == 422