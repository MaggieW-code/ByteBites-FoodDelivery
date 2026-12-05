import json
import os
import stat
import tempfile
from pathlib import Path
from typing import Any

from filelock import FileLock

# What a new data file gets: owner read-write, everyone else read (like a file made with open()).
NEW_FILE_MODE = 0o644


class DataFileError(Exception):
    """A data file can't be read or written."""


class DataFileMissingError(DataFileError):
    pass


class DataFileMalformedError(DataFileError):
    pass


class JsonListStore:
    """One JSON file whose top level is a list of records. Writes replace the file atomically."""

    def __init__(self, data_path: Path, *, is_missing_file_empty: bool = False) -> None:
        self.data_path = data_path
        self.is_missing_file_empty = is_missing_file_empty
        resolved = Path(data_path).resolve()
        # A separate lock file, so replacing the data file can't invalidate the lock. One object per
        # store, so the same thread can re-enter it (e.g. checkout holds the cart lock while saving).
        self._lock = FileLock(resolved.with_name(resolved.name + ".lock"), timeout=10)

    def lock(self) -> FileLock:
        """Hold this across a read-change-write so no other writer, in any process, interleaves."""
        Path(self.data_path).parent.mkdir(parents=True, exist_ok=True)
        return self._lock

    def load(self) -> list[dict[str, Any]]:
        try:
            text = self.data_path.read_text(encoding="utf-8")
        except FileNotFoundError as error:
            if self.is_missing_file_empty:
                return []
            raise DataFileMissingError(f"Data file not found: {self.data_path}") from error

        try:
            records = json.loads(text)
        except json.JSONDecodeError as error:
            raise DataFileMalformedError(f"Data file is not valid JSON: {self.data_path}") from error

        if not isinstance(records, list):
            raise DataFileMalformedError(f"Data file must contain a list: {self.data_path}")
        return records

    def save(self, records: list[dict[str, Any]], *, sync_before_replace: bool = False) -> None:
        self.data_path.parent.mkdir(parents=True, exist_ok=True)
        file_descriptor, temporary_name = tempfile.mkstemp(dir=self.data_path.parent, suffix=".tmp")
        try:
            # mkstemp makes the file owner-only (0o600). Keep the data file's own mode instead.
            os.chmod(temporary_name, self._file_mode())
            with os.fdopen(file_descriptor, "w", encoding="utf-8") as temporary_file:
                json.dump(records, temporary_file, indent=2)
                temporary_file.write("\n")
                if sync_before_replace:
                    temporary_file.flush()
                    os.fsync(temporary_file.fileno())
            os.replace(temporary_name, self.data_path)
        except BaseException:
            Path(temporary_name).unlink(missing_ok=True)
            raise

    def _file_mode(self) -> int:
        try:
            return stat.S_IMODE(self.data_path.stat().st_mode)
        except FileNotFoundError:
            return NEW_FILE_MODE
