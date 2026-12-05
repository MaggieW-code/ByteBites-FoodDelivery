from backend.app.models.accounts.account_model import (
    Account,
    AccountCreationRequest,
    CreateDeliveryAddressRequest,
    DeliveryAddress,
    RestaurantAccount,
    Role,
    StoredAccount,
    StoredCustomerAccount,
    StoredRestaurantAccount,
    UpdateCustomerRequest,
    UpdateDeliveryAddressRequest,
    account_adapter,
    stored_account_adapter,
)
from backend.app.repositories.accounts.account_repository import AccountRepository
from backend.app.repositories.accounts.session_repository import SessionRepository
from backend.app.services.accounts.account_factory import AccountFactory
from backend.app.services.ids import IdGenerator, new_unique_id


class AccountError(Exception):
    pass


class EmailAlreadyRegisteredError(AccountError):
    pass


class AccountNotFoundError(AccountError):
    pass


class DeliveryAddressNotFoundError(AccountError):
    pass


class AccountService:
    def __init__(
        self,
        account_repository: AccountRepository,
        session_repository: SessionRepository,
        *,
        account_factory: AccountFactory | None = None,
        new_id: IdGenerator = new_unique_id,
    ) -> None:
        self.account_repository = account_repository
        self.session_repository = session_repository
        self.account_factory = account_factory or AccountFactory()
        self.new_id = new_id

    def register_account(self, request: AccountCreationRequest, role: Role = "customer") -> Account:
        if self.account_repository.get_by_email(request.email) is not None:
            raise EmailAlreadyRegisteredError(f"Email already registered: {request.email}")

        stored = self.account_factory.create(request, role, account_id=self.new_account_id())
        self.account_repository.add(stored)
        return to_public(stored)

    def get_account(self, account_id: str) -> Account:
        return to_public(self.get_stored_account(account_id))

    def get_restaurant_owner(self, account_id: str) -> RestaurantAccount:
        account = self.get_account(account_id)
        if not isinstance(account, RestaurantAccount) or not account.is_active:
            raise AccountNotFoundError(f"Active restaurant owner '{account_id}' not found")
        return account

    def ensure_owns(self, owner_id: str, restaurant_id: str) -> None:
        """Raise `AccountNotFoundError` unless `owner_id` is an active owner of `restaurant_id`.

        Callers turn it into their own not-found error, so foreign restaurants look missing.
        """
        if restaurant_id not in self.get_restaurant_owner(owner_id).owned_restaurant_ids:
            raise AccountNotFoundError(f"Restaurant owner '{owner_id}' does not own '{restaurant_id}'")

    def set_restaurant_ownership(self, account_id: str, restaurant_id: str, *, is_owned: bool) -> None:
        """Add or remove a restaurant on an owner's list. Only an active owner can gain one."""
        not_found = AccountNotFoundError(f"Restaurant owner '{account_id}' not found")

        def change(account: StoredAccount) -> StoredAccount:
            if not isinstance(account, StoredRestaurantAccount) or (is_owned and not account.is_active):
                raise not_found
            owned = dict.fromkeys(account.owned_restaurant_ids)
            if is_owned:
                owned[restaurant_id] = None
            else:
                owned.pop(restaurant_id, None)
            return account.model_copy(update={"owned_restaurant_ids": list(owned)})

        if self.account_repository.update_with(account_id, change) is None:
            raise not_found

    def update_customer(self, account_id: str, request: UpdateCustomerRequest) -> Account:
        stored = self.get_stored_customer(account_id)

        changes = request.model_dump(exclude_unset=True)
        if "email" in changes:
            owner_of_email = self.account_repository.get_by_email(changes["email"])
            if owner_of_email is not None and owner_of_email.id != account_id:
                raise EmailAlreadyRegisteredError(f"Email already registered: {changes['email']}")

        # Validate the merged record, so the saved account obeys the same rules as a new one.
        updated = stored_account_adapter.validate_python(stored.model_dump() | changes)
        self.account_repository.update(updated)
        return to_public(updated)

    def add_address(self, account_id: str, request: CreateDeliveryAddressRequest) -> DeliveryAddress:
        customer = self.get_stored_customer(account_id)
        address = DeliveryAddress(id=self.new_address_id(customer), **request.model_dump())
        self.save_addresses(customer, [*customer.delivery_addresses, address])
        return address

    def get_delivery_address(self, account_id: str, address_id: str) -> DeliveryAddress:
        customer = self.get_stored_customer(account_id)
        if not customer.is_active:
            raise DeliveryAddressNotFoundError(f"Delivery address '{address_id}' not found")
        return find_address(customer, address_id)

    def update_address(self, account_id: str, address_id: str, request: UpdateDeliveryAddressRequest) -> DeliveryAddress:
        customer = self.get_stored_customer(account_id)
        existing = find_address(customer, address_id)
        updated = existing.model_copy(update=request.model_dump(exclude_unset=True))
        addresses = [updated if address.id == address_id else address for address in customer.delivery_addresses]
        self.save_addresses(customer, addresses)
        return updated

    def remove_address(self, account_id: str, address_id: str) -> None:
        customer = self.get_stored_customer(account_id)
        find_address(customer, address_id)
        self.save_addresses(customer, [address for address in customer.delivery_addresses if address.id != address_id])

    def save_addresses(self, customer: StoredCustomerAccount, addresses: list[DeliveryAddress]) -> None:
        self.account_repository.update(customer.model_copy(update={"delivery_addresses": addresses}))

    def deactivate_account(self, account_id: str) -> Account:
        """Mark the account inactive and end all its sessions, so its tokens stop working at once (401)."""
        stored = self.get_stored_account(account_id).model_copy(update={"is_active": False})
        self.account_repository.update(stored)
        self.session_repository.delete_by_account_id(account_id)
        return to_public(stored)

    def get_stored_account(self, account_id: str) -> StoredAccount:
        account = self.account_repository.get_by_id(account_id)
        if account is None:
            raise AccountNotFoundError(f"Account '{account_id}' not found")
        return account

    def get_stored_customer(self, account_id: str) -> StoredCustomerAccount:
        account = self.get_stored_account(account_id)
        if not isinstance(account, StoredCustomerAccount):
            raise AccountNotFoundError(f"Customer '{account_id}' not found")
        return account

    def new_account_id(self) -> str:
        return self.new_id(lambda account_id: self.account_repository.get_by_id(account_id) is not None)

    def new_address_id(self, customer: StoredCustomerAccount) -> str:
        """Unique within this customer only: address IDs are always looked up through their customer."""
        taken_ids = {address.id for address in customer.delivery_addresses}
        return self.new_id(taken_ids.__contains__)


def find_address(customer: StoredCustomerAccount, address_id: str) -> DeliveryAddress:
    address = next((address for address in customer.delivery_addresses if address.id == address_id), None)
    if address is None:
        raise DeliveryAddressNotFoundError(f"Delivery address '{address_id}' not found")
    return address


def to_public(stored: StoredAccount) -> Account:
    return account_adapter.validate_python(stored.model_dump(exclude={"password_hash"}))
