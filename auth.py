"""Verifies Supabase Auth tokens (JWTs) sent by the frontend.

Supabase signs tokens with an asymmetric key (ES256). We verify them against the
project's public keys (JWKS), so no secret is needed on the backend.
"""

import logging
import os
import uuid
from functools import lru_cache

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import PyJWKClient
from jwt.exceptions import PyJWKClientConnectionError

from config import require_env

logger = logging.getLogger(__name__)

bearer_scheme = HTTPBearer(auto_error=False)


def _base_url() -> str:
    require_env("SUPABASE_URL")
    return os.environ["SUPABASE_URL"].strip().rstrip("/")


@lru_cache
def _jwks_client() -> PyJWKClient:
    return PyJWKClient(f"{_base_url()}/auth/v1/.well-known/jwks.json", cache_keys=True)


def get_current_user_id(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> uuid.UUID:
    """FastAPI dependency: returns the logged-in user's id or raises 401."""
    if creds is None:
        raise HTTPException(status_code=401, detail="Not logged in.")
    try:
        signing_key = _jwks_client().get_signing_key_from_jwt(creds.credentials)
        payload = jwt.decode(
            creds.credentials,
            signing_key.key,
            algorithms=["ES256", "RS256"],  # asymmetric only
            audience="authenticated",
            issuer=f"{_base_url()}/auth/v1",
        )
        return uuid.UUID(payload["sub"])
    except PyJWKClientConnectionError:
        logger.error("Could not fetch Supabase signing keys")
        raise HTTPException(status_code=503, detail="Could not reach the auth service.")
    except (jwt.PyJWTError, KeyError, ValueError) as e:
        # Log only the error type, never the token itself.
        logger.info("Rejected auth token: %s", type(e).__name__)
        raise HTTPException(status_code=401, detail="Session expired. Please log in again.")
