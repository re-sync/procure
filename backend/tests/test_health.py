from sqlmodel import text


def test_health_check(client):
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "service": "procura-backend"}


def test_cors_headers_localhost(client):
    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_cors_headers_vercel(client):
    response = client.options(
        "/api/v1/health",
        headers={
            "Origin": "https://procura-preview.vercel.app",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "https://procura-preview.vercel.app"


def test_database_session(session):
    assert session is not None
    result = session.exec(text("SELECT 1")).scalar()
    assert result == 1
