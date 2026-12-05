import json

from pytest import raises

from backend.app.models.menu_model import MenuItem, StoredMenu
from backend.app.repositories.menu_repository import (
    MenuDataError,
    MenuDataMalformedError,
    MenuDataNotFoundError,
    MenuRepository,
)


def _entry(item: MenuItem) -> dict:
    """How an item is stored inside a restaurant's 'items' list."""
    return item.model_dump(mode="json",exclude={"restaurant_id"})


def _saved(repository: MenuRepository) -> list[dict]:
    """The raw records in the menu file. Writes keep this shape; reads return StoredMenu models."""
    return json.loads(repository.data_path.read_text(encoding="utf-8"))


def _menus_with_two_items() -> list[dict]:
    return [
        {
            "restaurant_id": "rest_001",
            "currency": "CAD",
            "items": [
                {
                    "id": "menu_001",
                    "name": "Cheese Burger",
                    "category": "Mains",
                    "description": "",
                    "price": "15.99",
                    "is_available": True,
                },
                {
                    "id": "menu_002",
                    "name": "French Fries",
                    "category": "Sides",
                    "description": "",
                    "price": "4.99",
                    "is_available": True,
                },
            ],
        }
    ]


def test_get_all_menus_successful_load(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    _menus = _menus_with_two_items()
    test_file.write_text(json.dumps(_menus), encoding="utf-8")

    repository = MenuRepository(test_file)

    result = repository.get_all()

    assert result == [StoredMenu.model_validate(menu) for menu in _menus]


def test_get_all_menus_missing_file(tmp_path) -> None:
    test_file = tmp_path / "missing_menu.json"

    repository = MenuRepository(test_file)

    with raises(MenuDataNotFoundError):
        repository.get_all()


def test_get_all_menus_malformed_data(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    test_file.write_text(
        '{"id": "menu_001", "name": "Malformed Burger",',
        encoding="utf-8",
    )

    repository = MenuRepository(test_file)

    with raises(MenuDataMalformedError):
        repository.get_all()


def test_get_all_menus_list_error(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    test_file.write_text(
        '{"id": "menu_001", "name": "Not A List"}',
        encoding="utf-8",
    )

    repository = MenuRepository(test_file)

    with raises(MenuDataMalformedError):
        repository.get_all()


def test_add_menu_to_empty_file_creates_restaurant_menu(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    test_file.write_text("[]", encoding="utf-8")

    repository = MenuRepository(test_file)

    item = MenuItem(
        id="menu_001",
        restaurant_id="rest_001",
        name="Pho",
        category="Noodles",
        price=14.99,
        is_available=True,
    )

    repository.add(item)

    saved = json.loads(test_file.read_text(encoding="utf-8"))

    assert saved == [
        {
            "restaurant_id": "rest_001",
            "currency": "CAD",
            "items": [_entry(item)],
        }
    ]


def test_add_menu_keeps_existing_items(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    _menus = _menus_with_two_items()
    test_file.write_text(json.dumps(_menus), encoding="utf-8")

    repository = MenuRepository(test_file)

    item = MenuItem(
        id="menu_003",
        restaurant_id="rest_001",
        name="Pho",
        category="Noodles",
        price=14.99,
        is_available=True,
    )

    repository.add(item)

    saved = _saved(repository)

    assert len(saved) == 1
    assert len(saved[0]["items"]) == 3
    assert saved[0]["items"][:2] == _menus[0]["items"]
    assert saved[0]["items"][2] == _entry(item)


def test_add_menu_for_other_restaurant_adds_new_document(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    _menus = _menus_with_two_items()
    test_file.write_text(json.dumps(_menus), encoding="utf-8")

    repository = MenuRepository(test_file)

    item = MenuItem(
        id="menu_010",
        restaurant_id="rest_002",
        name="Salmon Roll",
        category="Sushi",
        price=9.0,
        is_available=True,
    )

    repository.add(item)

    saved = _saved(repository)

    assert len(saved) == 2
    assert saved[0] == _menus[0]
    assert saved[1]["restaurant_id"] == "rest_002"
    assert saved[1]["items"] == [_entry(item)]


def test_add_menu_missing_file(tmp_path) -> None:
    test_file = tmp_path / "missing_menu.json"

    repository = MenuRepository(test_file)

    item = MenuItem(
        id="menu_001",
        restaurant_id="rest_001",
        name="Pho",
        category="Noodles",
        price=14.99,
        is_available=True,
    )

    with raises(MenuDataNotFoundError):
        repository.add(item)


def test_update_menu_replaces_matching_item(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    _menus = _menus_with_two_items()
    test_file.write_text(json.dumps(_menus), encoding="utf-8")

    repository = MenuRepository(test_file)

    updated = MenuItem(
        id="menu_002",
        restaurant_id="rest_001",
        name="French Fries",
        category="Sides",
        price=3.99,
        is_available=False,
    )

    repository.update(updated)

    saved = _saved(repository)

    assert len(saved) == 1
    assert len(saved[0]["items"]) == 2
    assert saved[0]["items"][0] == _menus[0]["items"][0]
    assert saved[0]["items"][1] == _entry(updated)


def test_update_menu_no_matching_id_changes_nothing(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    _menus = _menus_with_two_items()
    test_file.write_text(json.dumps(_menus), encoding="utf-8")

    repository = MenuRepository(test_file)

    item = MenuItem(
        id="menu_999",
        restaurant_id="rest_001",
        name="Ghost Item",
        category="Mains",
        price=9.99,
        is_available=True,
    )

    repository.update(item)

    assert _saved(repository) == _menus


def test_find_item_returns_item_or_none(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    _menus = _menus_with_two_items()
    test_file.write_text(json.dumps(_menus), encoding="utf-8")

    repository = MenuRepository(test_file)

    assert repository.find_item("rest_001", "menu_001") == MenuItem(**_menus[0]["items"][0], restaurant_id="rest_001")
    assert repository.find_item("rest_001", "menu_999") is None
    assert repository.find_item("rest_999", "menu_001") is None


def test_update_menu_missing_file(tmp_path) -> None:
    test_file = tmp_path / "missing_menu.json"

    repository = MenuRepository(test_file)

    item = MenuItem(
        id="menu_001",
        restaurant_id="rest_001",
        name="Pho",
        category="Noodles",
        price=14.99,
        is_available=True,
    )

    with raises(MenuDataNotFoundError):
        repository.update(item)


def test_item_id_exists_checks_all_menus(tmp_path) -> None:
    test_file = tmp_path / "menus.json"
    test_file.write_text(json.dumps(_menus_with_two_items()), encoding="utf-8")

    repository = MenuRepository(test_file)

    assert repository.item_id_exists("menu_002") is True
    assert repository.item_id_exists("menu_999") is False


def test_menu_writes_are_locked_and_atomic(tmp_path, monkeypatch) -> None:
    # Regression: menus were rewritten in place with no lock, so a failed write could corrupt menus.json
    test_file = tmp_path / "menus.json"
    original = _menus_with_two_items()
    test_file.write_text(json.dumps(original), encoding="utf-8")
    repository = MenuRepository(test_file)
    item = MenuItem(id="menu_009", restaurant_id="rest_001", name="Tea", category="Drinks", price=2, is_available=True)
    locked_during_replace = []

    def fail_replace(source, destination):
        locked_during_replace.append(repository.store.lock().is_locked)
        raise OSError("disk full")

    monkeypatch.setattr("backend.app.repositories.json_list_store.os.replace", fail_replace)
    with raises(OSError, match="disk full"):
        repository.add(item)

    assert locked_during_replace == [True]
    assert json.loads(test_file.read_text(encoding="utf-8")) == original
    assert sorted(path.name for path in tmp_path.iterdir()) == ["menus.json", "menus.json.lock"]


def test_invalid_stored_item_is_skipped_logged_and_kept_in_the_file(tmp_path, caplog) -> None:
    # Owners can't save a bad price, but a hand edit can. One bad item must not break the menu.
    test_file = tmp_path / "menus.json"
    menus = _menus_with_two_items()
    menus[0]["items"][1]["price"] = "4.999"
    test_file.write_text(json.dumps(menus), encoding="utf-8")
    repository = MenuRepository(test_file)

    with caplog.at_level("WARNING", logger="backend.app.repositories.menu_repository"):
        menu = repository.get_by_restaurant_id("rest_001")

    assert [item.id for item in menu.items] == ["menu_001"]
    assert "menu_002" in caplog.text
    assert repository.item_id_exists("menu_002") is True

    tea = MenuItem(id="menu_003", restaurant_id="rest_001", name="Tea", category="Drinks", price=2, is_available=True)
    repository.add(tea)

    assert [item["id"] for item in _saved(repository)[0]["items"]] == ["menu_001", "menu_002", "menu_003"]


def test_unusable_menu_record_raises_menu_data_error(tmp_path) -> None:
    # A bad item is skipped, but a menu without a valid restaurant ID or currency can't be read
    test_file = tmp_path / "menus.json"
    test_file.write_text(json.dumps([{"restaurant_id": "rest_001", "items": []}]), encoding="utf-8")

    with raises(MenuDataError):
        MenuRepository(test_file).get_all()
