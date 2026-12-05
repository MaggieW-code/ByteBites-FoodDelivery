"""Plain values and helpers shared by auth tests. Fixtures stay in conftest.py; import these instead."""

from datetime import datetime, timedelta
from functools import partial
from unittest.mock import Mock

from backend.app.models.accounts.account_model import RestaurantAccount
from backend.app.services.accounts.account_service import AccountService

TEST_PASSWORD = "correct-horse-battery"
TOKEN_LIFETIME = timedelta(minutes=60)


class FakeClock:
    """A clock the test moves by hand, so expiry is tested without sleeping."""

    def __init__(self, start: datetime) -> None:
        self.current_time = start

    def __call__(self) -> datetime:
        return self.current_time

    def advance(self, duration: timedelta) -> None:
        self.current_time += duration


class FakePasswordHasher:
    """Stands in for scrypt so auth tests stay fast. Not a real hash: never use outside tests."""

    def hash(self, password: str) -> str:
        return f"hashed:{password}"

    def verify(self, password: str, stored_hash: str) -> bool:
        return stored_hash == self.hash(password)


def accounts_for_owner(owner: RestaurantAccount) -> Mock:
    """A mocked AccountService whose signed-in owner is `owner`. `ensure_owns` runs the real rule."""
    accounts = Mock(spec=AccountService)
    accounts.get_account.return_value = owner
    accounts.get_restaurant_owner.return_value = owner
    accounts.ensure_owns.side_effect = partial(AccountService.ensure_owns, accounts)
    return accounts
