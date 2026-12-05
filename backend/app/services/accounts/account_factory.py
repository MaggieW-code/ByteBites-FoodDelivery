"""Builds new stored accounts, so the defaults every new account gets live in one place."""

from backend.app.models.accounts.account_model import AccountCreationRequest, Role, StoredAccount, stored_account_adapter
from backend.app.services.accounts.password_hashing import SCRYPT_HASHER, PasswordHasher


class AccountFactory:
    """Turns a registration request into a new stored account for a role.

    The stored class comes from the `StoredAccount` union's `role` discriminator. The password hasher is
    injected so tests can make it fast and predictable.
    """

    def __init__(self, *, password_hasher: PasswordHasher = SCRYPT_HASHER) -> None:
        self.password_hasher = password_hasher

    def create(self, request: AccountCreationRequest, role: Role, *, account_id: str) -> StoredAccount:
        return stored_account_adapter.validate_python(
            {
                "id": account_id,
                "role": role,
                "full_name": request.full_name,
                "email": request.email,
                "phone": request.phone,
                "is_active": True,
                "password_hash": self.password_hasher.hash(request.password.get_secret_value()),
            }
        )
