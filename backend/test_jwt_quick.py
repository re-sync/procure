"""Quick JWT functional test."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))

from datetime import timedelta
from app.common.security import (
    create_access_token,
    create_refresh_token,
    decode_access_token,
    decode_refresh_token,
)

# Test access token
at = create_access_token({"sub": "user123", "email": "test@test.com", "role": "seller", "store_id": "store123"})
print(f"Access Token: {at[:50]}...")
at_payload = decode_access_token(at)
print(f"Access Token Payload: {at_payload}")
print(f"Token type field: {at_payload.get('type')}")
assert at_payload["type"] == "access", "Access token should have type=access"
assert at_payload["sub"] == "user123"
assert at_payload["email"] == "test@test.com"

# Test refresh token
rt = create_refresh_token({"sub": "user123", "store_id": "store123"})
print(f"\nRefresh Token: {rt[:50]}...")
rt_payload = decode_refresh_token(rt)
print(f"Refresh Token Payload: {rt_payload}")
print(f"Token type field: {rt_payload.get('type')}")
assert rt_payload["type"] == "refresh", "Refresh token should have type=refresh"
assert rt_payload["sub"] == "user123"

# Test expired access token
expired_at = create_access_token({"sub": "user123"}, expires_delta=timedelta(seconds=-10))
result = decode_access_token(expired_at)
print(f"\nExpired AT decode: {result}")
assert result is None, "Expired access token should decode to None"

# Test expired refresh token
expired_rt = create_refresh_token({"sub": "user123"}, expires_delta=timedelta(seconds=-10))
result = decode_refresh_token(expired_rt)
print(f"Expired RT decode: {result}")
assert result is None, "Expired refresh token should decode to None"

# Test that access token is NOT decodable as refresh
result = decode_refresh_token(at)
print(f"\nAccess token as refresh: {result}")
assert result is None, "Access token should NOT be decodable as refresh token"

# Test that refresh token IS decodable as access (decode_access_token is generic)
result = decode_access_token(rt)
print(f"Refresh token as access decode: {result is not None}")

# Test invalid token string
result = decode_access_token("random.string.value")
print(f"Invalid token decode: {result}")
assert result is None, "Invalid token should decode to None"

print("\n✅ All JWT functional tests passed!")
