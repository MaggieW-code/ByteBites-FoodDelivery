"""Builds the account and auth services from `config.py` paths. Tests swap them with `app.dependency_overrides`."""

from typing import Annotated

from fastapi import Depends

from backend.app.config import get_accounts_data_path, get_auth_token_lifetime, get_sessions_data_path
from backend.app.repositories.accounts.account_repository import AccountRepository
from backend.app.repositories.accounts.session_repository import SessionRepository
from backend.app.services.accounts.account_service import AccountService
from backend.app.services.accounts.auth_service import AuthService


def get_auth_service() -> AuthService:
    return AuthService(
        AccountRepository(get_accounts_data_path()),
        SessionRepository(get_sessions_data_path()),
        token_lifetime=get_auth_token_lifetime(),
    )


def get_account_service() -> AccountService:
    return AccountService(AccountRepository(get_accounts_data_path()), SessionRepository(get_sessions_data_path()))


AuthServiceDependency = Annotated[AuthService, Depends(get_auth_service)]
AccountServiceDependency = Annotated[AccountService, Depends(get_account_service)]
