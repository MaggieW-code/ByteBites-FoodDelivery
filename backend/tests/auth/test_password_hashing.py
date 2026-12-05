import pytest

from backend.app.services.accounts.password_hashing import (
    SCRYPT_HASHER,
    MalformedPasswordHashError,
    hash_password,
    verify_password,
)


# The real scrypt hash; the shared test_password_hash fixture is a fake. Hashed once, as scrypt is slow.
@pytest.fixture(scope="module")
def scrypt_hash() -> str:
    return hash_password("correct-horse-battery")


def test_hash_is_not_the_password(scrypt_hash: str) -> None:
    assert "correct-horse-battery" not in scrypt_hash
    assert scrypt_hash.startswith("scrypt$")


def test_verify_accepts_right_password_and_rejects_wrong(scrypt_hash: str) -> None:
    assert verify_password("correct-horse-battery", scrypt_hash) is True
    assert verify_password("Correct-horse-battery", scrypt_hash) is False


def test_scrypt_hasher_uses_the_scrypt_functions(scrypt_hash: str) -> None:
    assert SCRYPT_HASHER.verify("correct-horse-battery", scrypt_hash) is True
    assert SCRYPT_HASHER.hash("x").startswith("scrypt$")


def test_same_password_gets_a_different_salt_each_time() -> None:
    assert hash_password("same password") != hash_password("same password")


@pytest.mark.parametrize("stored_hash", ["", "bcrypt$abc", "scrypt$16384$8$1$not-base64!$x"])
def test_malformed_hash_raises(stored_hash: str) -> None:
    with pytest.raises(MalformedPasswordHashError):
        verify_password("anything", stored_hash)
