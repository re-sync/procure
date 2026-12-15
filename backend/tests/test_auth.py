from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlmodel import Session


def test_seller_register_and_login_flow(client: TestClient):
    reg_payload = {
        "email": "kiki@pizzagaza.com",
        "password": "secretpassword123",
        "full_name": "Kiki Barkiah",
        "phone": "081298765432",
        "store_name": "Pizza Gaza Yogyakarta",
        "store_slug": "pizza-gaza-jogja",
    }
    res_reg = client.post("/api/v1/auth/register", json=reg_payload)
    assert res_reg.status_code == 201
    reg_data = res_reg.json()
    assert "access_token" in reg_data
    # Refresh token only in the HttpOnly cookie, never in the body (scripts must not be able to read it)
    assert "refresh_token" not in reg_data
    assert "HttpOnly" in res_reg.headers["Set-Cookie"]
    assert "token" not in reg_data
    assert reg_data["store"]["slug"] == "pizza-gaza-jogja"
    assert reg_data["store"]["name"] == "Pizza Gaza Yogyakarta"
    assert reg_data["user"]["email"] == "kiki@pizzagaza.com"

    res_login = client.post(
        "/api/v1/auth/login",
        json={"email": "kiki@pizzagaza.com", "password": "secretpassword123"},
    )
    assert res_login.status_code == 200
    login_data = res_login.json()
    assert "access_token" in login_data
    assert "refresh_token" not in login_data
    assert "HttpOnly" in res_login.headers["Set-Cookie"]
    assert "token" not in login_data
    assert login_data["store"]["slug"] == "pizza-gaza-jogja"
    assert login_data["user"]["email"] == "kiki@pizzagaza.com"


def test_seller_register_duplicate_email(client: TestClient):
    reg_payload1 = {
        "email": "owner@toko.com",
        "password": "password123",
        "full_name": "Owner Toko",
        "phone": "0811111111",
        "store_name": "Toko Pertama",
        "store_slug": "toko-pertama",
    }
    res1 = client.post("/api/v1/auth/register", json=reg_payload1)
    assert res1.status_code == 201

    reg_payload2 = {
        "email": "owner@toko.com",
        "password": "password456",
        "full_name": "Owner Toko Lain",
        "phone": "0822222222",
        "store_name": "Toko Kedua",
        "store_slug": "toko-kedua",
    }
    res2 = client.post("/api/v1/auth/register", json=reg_payload2)
    assert res2.status_code in (400, 409)
    assert "email" in res2.json()["detail"].lower()


def test_seller_register_duplicate_slug(client: TestClient):
    reg_payload1 = {
        "email": "owner1@toko.com",
        "password": "password123",
        "full_name": "Owner Toko 1",
        "phone": "0811111111",
        "store_name": "Toko Keren",
        "store_slug": "toko-keren",
    }
    res1 = client.post("/api/v1/auth/register", json=reg_payload1)
    assert res1.status_code == 201

    reg_payload2 = {
        "email": "owner2@toko.com",
        "password": "password456",
        "full_name": "Owner Toko 2",
        "phone": "0822222222",
        "store_name": "Toko Keren Lain",
        "store_slug": "toko-keren",
    }
    res2 = client.post("/api/v1/auth/register", json=reg_payload2)
    assert res2.status_code in (400, 409)
    assert "slug" in res2.json()["detail"].lower()


def test_seller_login_invalid_credentials(client: TestClient):
    reg_payload = {
        "email": "login_test@toko.com",
        "password": "correctpassword",
        "full_name": "Login Tester",
        "phone": "081234567890",
        "store_name": "Toko Login Test",
        "store_slug": "toko-login-test",
    }
    res_reg = client.post("/api/v1/auth/register", json=reg_payload)
    assert res_reg.status_code == 201

    # Wrong password
    res_wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "login_test@toko.com", "password": "wrongpassword"},
    )
    assert res_wrong_pw.status_code == 401

    # Non-existent email
    res_wrong_email = client.post(
        "/api/v1/auth/login",
        json={"email": "nonexistent@toko.com", "password": "correctpassword"},
    )
    assert res_wrong_email.status_code == 401


def test_get_current_seller_me_endpoint(client: TestClient):
    reg_payload = {
        "email": "seller_me@toko.com",
        "password": "password123",
        "full_name": "Seller Me",
        "phone": "081987654321",
        "store_name": "Toko Me",
        "store_slug": "toko-me",
    }
    res_reg = client.post("/api/v1/auth/register", json=reg_payload)
    assert res_reg.status_code == 201
    token = res_reg.json()["access_token"]

    # Valid token
    res_me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res_me.status_code == 200
    me_data = res_me.json()
    assert me_data["user"]["email"] == "seller_me@toko.com"
    assert me_data["store"]["slug"] == "toko-me"

    # Missing token
    res_no_auth = client.get("/api/v1/auth/me")
    assert res_no_auth.status_code == 401

    # Invalid token
    res_invalid_auth = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": "Bearer invalidtokendata12345"},
    )
    assert res_invalid_auth.status_code == 401


def test_security_helpers():
    from datetime import timedelta
    from app.common.security import (
        create_access_token,
        create_refresh_token,
        decode_access_token,
        decode_refresh_token,
        hash_password,
        verify_password,
    )

    hashed = hash_password("secret123")
    assert verify_password("secret123", hashed) is True
    assert verify_password("wrong", hashed) is False
    assert verify_password("secret123", "not-a-valid-hash") is False

    # Access token roundtrip
    token = create_access_token({"sub": "user_id_123", "store_id": "store_id_456"})
    payload = decode_access_token(token)
    assert payload is not None
    assert payload["sub"] == "user_id_123"
    assert payload["store_id"] == "store_id_456"
    assert payload["type"] == "access"

    # Refresh token roundtrip
    rt = create_refresh_token({"sub": "user_id_123", "store_id": "store_id_456"})
    rt_payload = decode_refresh_token(rt)
    assert rt_payload is not None
    assert rt_payload["sub"] == "user_id_123"
    assert rt_payload["type"] == "refresh"

    # Access token cannot be decoded as refresh
    assert decode_refresh_token(token) is None

    # Expired token
    expired = create_access_token({"sub": "user_id_123"}, expires_delta=timedelta(seconds=-10))
    assert decode_access_token(expired) is None

    # Expired refresh token
    expired_rt = create_refresh_token({"sub": "user_id_123"}, expires_delta=timedelta(seconds=-10))
    assert decode_refresh_token(expired_rt) is None

    # Invalid token string
    assert decode_access_token("random.string.value") is None
    assert decode_refresh_token("random.string.value") is None


def test_verify_token_endpoint_valid(client: TestClient):
    from app.common.security import create_access_token

    token = create_access_token({"sub": "uid1", "email": "a@b.com", "role": "seller", "store_id": "sid1"})
    res = client.post("/api/v1/auth/verify-token", params={"token": token})
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is True
    assert data["user_id"] == "uid1"
    assert data["email"] == "a@b.com"
    assert data["role"] == "seller"
    assert data["store_id"] == "sid1"
    assert data["token_type"] == "access"


def test_verify_token_endpoint_invalid(client: TestClient):
    res = client.post("/api/v1/auth/verify-token", params={"token": "invalid.token.here"})
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is False


def test_verify_token_endpoint_empty(client: TestClient):
    res = client.post("/api/v1/auth/verify-token")
    assert res.status_code == 200
    data = res.json()
    assert data["valid"] is False


def test_refresh_token_flow(client: TestClient):
    # Register to get tokens
    reg_payload = {
        "email": "refresh_test@toko.com",
        "password": "password123",
        "full_name": "Refresh Tester",
        "phone": "081234567890",
        "store_name": "Toko Refresh Test",
        "store_slug": "toko-refresh-test",
    }
    res_reg = client.post("/api/v1/auth/register", json=reg_payload)
    assert res_reg.status_code == 201
    reg_data = res_reg.json()
    assert "refresh_token" not in reg_data
    # The refresh token arrives only as the HttpOnly cookie; the test client keeps it, like a browser
    assert client.cookies.get("procura_refresh_token")

    # Refresh with the cookie alone (no body), the way the browser does it
    res_refresh = client.post("/api/v1/auth/refresh")
    assert res_refresh.status_code == 200
    refresh_data = res_refresh.json()
    assert "access_token" in refresh_data
    assert "refresh_token" not in refresh_data
    assert "HttpOnly" in res_refresh.headers["Set-Cookie"]
    assert "token" not in refresh_data
    assert refresh_data["token_type"] == "bearer"

    # New access token should work
    new_token = refresh_data["access_token"]
    res_me = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {new_token}"},
    )
    assert res_me.status_code == 200
    me_data = res_me.json()
    assert me_data["user"]["email"] == "refresh_test@toko.com"


def test_refresh_token_invalid(client: TestClient):
    res = client.post("/api/v1/auth/refresh", json={"refresh_token": "invalid.token"})
    assert res.status_code == 401


def test_browser_session_without_cookie_is_anonymous(client: TestClient):
    session_response = client.post("/api/v1/auth/session")
    assert session_response.status_code == 204
    assert session_response.content == b""
    assert session_response.headers["Cache-Control"] == "no-store"
    assert client.get("/api/v1/auth/me").status_code == 401


def test_browser_session_with_expired_cookie_clears_cookie(client: TestClient, sample_seller, sample_store):
    from app.common.security import create_refresh_token

    expired = create_refresh_token(
        {"sub": sample_seller.id, "store_id": sample_store.id},
        expires_delta=timedelta(seconds=-10),
    )
    client.cookies.set("procura_refresh_token", expired, path="/api/v1/auth")
    res = client.post("/api/v1/auth/session")
    assert res.status_code == 204
    assert "procura_refresh_token=" in res.headers["Set-Cookie"]
    assert "Max-Age=0" in res.headers["Set-Cookie"]


def test_browser_session_with_valid_cookie_restores_seller(client: TestClient, sample_seller, sample_store):
    from app.common.security import create_refresh_token

    refresh = create_refresh_token({"sub": sample_seller.id, "store_id": sample_store.id})
    client.cookies.set("procura_refresh_token", refresh, path="/api/v1/auth")
    res = client.post("/api/v1/auth/session")
    assert res.status_code == 200
    data = res.json()
    assert data["user"]["id"] == sample_seller.id
    assert data["store"]["id"] == sample_store.id
    assert "refresh_token" not in data
    assert "HttpOnly" in res.headers["Set-Cookie"]
    assert res.headers["Cache-Control"] == "no-store"
    assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {data['access_token']}"}).status_code == 200


def test_refresh_with_access_token_rejected(client: TestClient):
    from app.common.security import create_access_token

    # An access token should NOT be accepted as a refresh token
    access_token = create_access_token({"sub": "user123", "store_id": "store123"})
    res = client.post("/api/v1/auth/refresh", json={"refresh_token": access_token})
    assert res.status_code == 401


def test_access_endpoint_rejects_refresh_token(client: TestClient):
    from app.common.security import create_refresh_token

    # A refresh token should NOT be accepted as a Bearer access token
    rt = create_refresh_token({"sub": "user123", "store_id": "store123"})
    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {rt}"},
    )
    assert res.status_code == 401


def test_current_seller_user_not_found(client: TestClient):
    from app.common.security import create_access_token

    # Token for non-existent user
    token = create_access_token({"sub": "non-existent-user-uuid"})
    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 401

