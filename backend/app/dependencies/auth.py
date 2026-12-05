"""FastAPI dependencies that answer "who is calling?" (401) and "may they?" (403) before a route runs."""

from collections.abc import Callable
from typing import Annotated, Any

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from backend.app.config import get_accounts_data_path, get_auth_token_lifetime, get_sessions_data_path
from backend.app.models.accounts.account_model import RestaurantAccount, Role
from backend.app.models.accounts.auth_model import AuthenticatedAccount
from backend.app.repositories.accounts.account_repository import AccountRepository
from backend.app.repositories.accounts.session_repository import SessionRepository
from backend.app.services.accounts.account_service import AccountNotFoundError, AccountService
from backend.app.services.accounts.auth_service import (
    AccountDeactivatedError,
    AuthService,
    InvalidTokenError,
    SessionExpiredError,
)

bearer_scheme = HTTPBearer(auto_error=False, description="Token from POST /auth/sign-in")
BEARER_CHALLENGE = {"WWW-Authenticate": "Bearer"}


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


def get_bearer_token(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> str:
    if credentials is None or not credentials.credentials:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Authentication required", headers=BEARER_CHALLENGE)
    return credentials.credentials


def get_current_account(
    token: Annotated[str, Depends(get_bearer_token)], auth_service: AuthServiceDependency
) -> AuthenticatedAccount:
    try:
        return auth_service.resolve_token(token)
    except (InvalidTokenError, SessionExpiredError) as error:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(error), headers=BEARER_CHALLENGE) from error
    except AccountDeactivatedError as error:
        raise HTTPException(status.HTTP_403_FORBIDDEN, str(error)) from error


def require_role(*allowed_roles: Role) -> Callable[[AuthenticatedAccount], AuthenticatedAccount]:
    """Build a dependency that lets only `allowed_roles` through: `Depends(require_role("restaurant_owner"))`."""

    def check_role(account: Annotated[AuthenticatedAccount, Depends(get_current_account)]) -> AuthenticatedAccount:
        if account.role not in allowed_roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"Requires role: {', '.join(allowed_roles)}")
        return account

    return check_role


CurrentCustomer = Annotated[AuthenticatedAccount, Depends(require_role("customer"))]
CurrentRestaurantOwner = Annotated[AuthenticatedAccount, Depends(require_role("restaurant_owner"))]


def get_current_restaurant_owner(identity: CurrentRestaurantOwner, accounts: AccountServiceDependency) -> RestaurantAccount:
    try:
        return accounts.get_restaurant_owner(identity.id)
    except AccountNotFoundError as error:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "An active restaurant owner account is required") from error


RestaurantOwnerProfile = Annotated[RestaurantAccount, Depends(get_current_restaurant_owner)]


def auth_responses(role: Role | None = None) -> dict[int | str, dict[str, Any]]:
    """OpenAPI docs for the 401 and 403 these dependencies raise. Merge a route's own codes with `|`.

    With no role, the 403 is the deactivated-account case of `get_current_account`.
    """
    return {
        401: {
            "description": "Missing, invalid, expired, or signed-out bearer token",
            "headers": {"WWW-Authenticate": {"schema": {"type": "string", "example": "Bearer"}}},
        },
        403: {"description": f"Requires an active {role} account" if role else "Account is deactivated"},
    }


restaurant_manager_responses = auth_responses("restaurant_owner")
