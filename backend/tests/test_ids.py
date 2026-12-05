from backend.app.services import ids
from backend.app.services.ids import new_unique_id


def test_new_unique_id_is_eight_characters() -> None:
    assert len(new_unique_id(lambda _: False)) == 8


def test_new_unique_id_retries_until_free(monkeypatch) -> None:
    candidates = iter(["aaaaaaaa0000", "bbbbbbbb0000"])
    monkeypatch.setattr(ids, "uuid4", lambda: type("FakeUuid", (), {"hex": next(candidates)})())

    assert new_unique_id({"aaaaaaaa"}.__contains__) == "bbbbbbbb"
