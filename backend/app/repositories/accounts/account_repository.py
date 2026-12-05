from pathlib import Path

from filelock import FileLock
from pydantic import TypeAdapter, ValidationError

from backend.app.models.accounts.account_model import StoredAccount, StoredRestaurantAccount
from backend.app.repositories.json_list_store import DataFileMalformedError, JsonListStore

stored_accounts_adapter = TypeAdapter(list[StoredAccount])


class AccountRepository:
    def __init__(self, data_path: Path) -> None:
        self.store = JsonListStore(data_path)

    def get_by_id(self, account_id: str) -> StoredAccount | None:
        return next((account for account in self.load_all() if account.id == account_id), None)

    def get_by_email(self, email: str) -> StoredAccount | None:
        """`email` must already be normalised, as the `Email` and `LoginEmail` model types do."""
        return next((account for account in self.load_all() if account.email == email), None)

    def add(self, account: StoredAccount) -> StoredAccount:
        with self._lock():
            accounts = self.load_all()
            accounts.append(account)
            self.save_all(accounts)
        return account

    def update(self, account: StoredAccount) -> StoredAccount | None:
        with self._lock():
            accounts = self.load_all()
            for index, existing in enumerate(accounts):
                if existing.id == account.id:
                    accounts[index] = account
                    self.save_all(accounts)
                    return account
        return None

    def set_restaurant_ownership(self, account_id: str, restaurant_id: str, *, is_owned: bool) -> bool:
        with self._lock():
            accounts = self.load_all()
            for index, account in enumerate(accounts):
                if account.id != account_id or not isinstance(account, StoredRestaurantAccount):
                    continue
                if is_owned and not account.is_active:
                    return False
                owned = dict.fromkeys(account.owned_restaurant_ids)
                if is_owned:
                    owned[restaurant_id] = None
                else:
                    owned.pop(restaurant_id, None)
                accounts[index] = account.model_copy(update={"owned_restaurant_ids": list(owned)})
                self.save_all(accounts)
                return True
        return False

    def _lock(self) -> FileLock:
        path = self.store.data_path.resolve()
        path.parent.mkdir(parents=True, exist_ok=True)
        return FileLock(path.with_name(path.name + ".lock"), timeout=10)

    def load_all(self) -> list[StoredAccount]:
        try:
            return stored_accounts_adapter.validate_python(self.store.load())
        except ValidationError as error:
            raise DataFileMalformedError(f"Invalid account record in {self.store.data_path}") from error

    def save_all(self, accounts: list[StoredAccount]) -> None:
        self.store.save(stored_accounts_adapter.dump_python(accounts, mode="json"))
