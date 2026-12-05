from collections.abc import Callable
from typing import TypeAlias
from uuid import uuid4

# Takes an `is_taken` check and returns a free ID. Services receive one so tests can fix the IDs.
IdGenerator: TypeAlias = Callable[[Callable[[str], bool]], str]


def new_unique_id(is_taken: Callable[[str], bool]) -> str:
    """A random 8-character ID that `is_taken` says is free."""
    while True:
        candidate = uuid4().hex[:8]
        if not is_taken(candidate):
            return candidate
