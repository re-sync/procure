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
    assert "token" in reg_data
    assert "access_token" in reg_data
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
    assert "token" in login_data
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
        decode_access_token,
        hash_password,
        verify_password,
    )

    hashed = hash_password("secret123")
    assert verify_password("secret123", hashed) is True
    assert verify_password("wrong", hashed) is False
    assert verify_password("secret123", "not-a-valid-hash") is False

    # Token roundtrip
    token = create_access_token({"sub": "user_id_123", "store_id": "store_id_456"})
    payload = decode_access_token(token)
    assert payload is not None
    assert payload["sub"] == "user_id_123"
    assert payload["store_id"] == "store_id_456"

    # Expired token
    expired = create_access_token({"sub": "user_id_123"}, expires_delta=timedelta(seconds=-10))
    assert decode_access_token(expired) is None

    # Invalid token string
    assert decode_access_token("random.string.value") is None


def test_current_seller_user_not_found(client: TestClient):
    from app.common.security import create_access_token

    # Token for non-existent user
    token = create_access_token({"sub": "non-existent-user-uuid"})
    res = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"},
    )
    assert res.status_code == 401

