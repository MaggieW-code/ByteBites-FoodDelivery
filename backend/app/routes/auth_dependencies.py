from dataclasses import dataclass
from typing import Annotated, Literal

from fastapi import Depends

from backend.app.dependencies.auth import require_role
from backend.app.models.accounts.auth_model import AuthenticatedAccount


@dataclass(frozen=True)
class AuthenticatedCustomer:
    customer_id: str
    role: Literal["customer"] = "customer"


def get_current_active_customer(
    account: Annotated[AuthenticatedAccount, Depends(require_role("customer"))],
) -> AuthenticatedCustomer:
    return AuthenticatedCustomer(customer_id=account.id)


CurrentCustomer = Annotated[AuthenticatedCustomer, Depends(get_current_active_customer)]
