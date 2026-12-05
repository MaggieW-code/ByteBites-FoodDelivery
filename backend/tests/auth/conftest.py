"""Auth-only fixtures. The write_json and client fixtures come from backend/tests/conftest.py."""

from collections.abc import Callable
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from backend.app.dependencies.accounts import get_account_service, get_auth_service
from backend.app.models.accounts.auth_model import SignInRequest
from backend.app.repositories.accounts.account_repository import AccountRepository
from backend.app.repositories.accounts.session_repository import SessionRepository
from backend.app.services.accounts.account_factory import AccountFactory
from backend.app.services.accounts.account_service import AccountService
from backend.app.services.accounts.auth_service import AuthService
from backend.tests.auth.auth_helpers import TEST_PASSWORD, TOKEN_LIFETIME, FakeClock, FakePasswordHasher
from main import app


# scrypt is slow on purpose, so auth tests inject a fake hasher. test_password_hashing.py tests the real one.
@pytest.fixture
def password_hasher() -> FakePasswordHasher:
    return FakePasswordHasher()


@pytest.fixture
def test_password_hash(password_hasher: FakePasswordHasher) -> str:
    return password_hasher.hash(TEST_PASSWORD)


@pytest.fixture
def account_records(test_password_hash: str) -> list[dict[str, Any]]:
    shared = dict(phone="+12505550100", password_hash=test_password_hash)
    return [
        dict(id="cust_001", full_name="Cara Customer", email="cara@example.com", role="customer", is_active=True) | shared,
        dict(id="cust_002", full_name="Dana Inactive", email="dana@example.com", role="customer", is_active=False) | shared,
        dict(id="ownr_001", full_name="Omar Owner", email="omar@example.com", role="restaurant_owner", is_active=True)
        | shared,
    ]


@pytest.fixture
def session_records() -> list[dict[str, Any]]:
    return [
        dict(
            token_hash="hash_of_cara_token",
            account_id="cust_001",
            created_at="2026-11-22T12:00:00Z",
            expires_at="2026-11-22T13:00:00Z",
        ),
    ]


@pytest.fixture
def accounts_file(write_json: Callable[[str, Any], Path], account_records: list[dict[str, Any]]) -> Path:
    return write_json("accounts.json", account_records)


@pytest.fixture
def sessions_file(write_json: Callable[[str, Any], Path], session_records: list[dict[str, Any]]) -> Path:
    return write_json("sessions.json", session_records)


@pytest.fixture
def account_repository(accounts_file: Path) -> AccountRepository:
    return AccountRepository(accounts_file)


@pytest.fixture
def session_repository(sessions_file: Path) -> SessionRepository:
    return SessionRepository(sessions_file)


@pytest.fixture
def clock() -> FakeClock:
    return FakeClock(datetime(2026, 11, 22, 12, 30, tzinfo=timezone.utc))


@pytest.fixture
def auth_service(
    account_repository: AccountRepository,
    session_repository: SessionRepository,
    clock: FakeClock,
    password_hasher: FakePasswordHasher,
) -> AuthService:
    return AuthService(
        account_repository, session_repository, token_lifetime=TOKEN_LIFETIME, clock=clock, password_hasher=password_hasher
    )


@pytest.fixture
def account_service(
    account_repository: AccountRepository, session_repository: SessionRepository, password_hasher: FakePasswordHasher
) -> AccountService:
    return AccountService(
        account_repository, session_repository, account_factory=AccountFactory(password_hasher=password_hasher)
    )


@pytest.fixture
def deactivate_in_storage(account_repository: AccountRepository) -> Callable[[str], None]:
    """Mark an account inactive without signing it out, as if it were switched off outside AccountService.

    `AccountService.deactivate_account` also ends the account's sessions (so old tokens get 401).
    This keeps a live session for an inactive account, to test the 403 backstop in `resolve_token`.
    """

    def _deactivate(account_id: str) -> None:
        stored = account_repository.get_by_id(account_id)
        account_repository.update(stored.model_copy(update={"is_active": False}))

    return _deactivate


@pytest.fixture
def client(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, auth_service: AuthService, account_service: AccountService
) -> TestClient:
    monkeypatch.setitem(app.dependency_overrides, get_auth_service, lambda: auth_service)
    monkeypatch.setitem(app.dependency_overrides, get_account_service, lambda: account_service)
    return client


@pytest.fixture
def auth_headers(auth_service: AuthService) -> Callable[[str], dict[str, str]]:
    """Factory fixture that returns _headers(email)"""

    def _headers(email: str) -> dict[str, str]:
        sign_in_request = SignInRequest(email=email, password=TEST_PASSWORD)
        token = auth_service.sign_in(sign_in_request).access_token
        return {"Authorization": f"Bearer {token}"}

    return _headers
