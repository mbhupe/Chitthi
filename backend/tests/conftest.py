
import os
import sys
import tempfile
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

# Add backend directory to Python import path.
BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

# Configure isolated test database.
TEST_DB_DIR = tempfile.TemporaryDirectory(prefix="chithi-test-")
os.environ["CHITHI_DATABASE"] = str(
    Path(TEST_DB_DIR.name) / "test_chithi.db"
)
os.environ["FRONTEND_ORIGIN"] = "http://localhost:3000"
os.environ["APP_ENV"] = "test"

import main


@pytest.fixture
def client():
    with TestClient(main.app) as test_client:
        yield test_client


@pytest.fixture(autouse=True)
def clean_database():
    main.initialize_database()

    connection = main.get_connection()
    connection.execute("DELETE FROM sessions")
    connection.execute("DELETE FROM letters")
    connection.execute("DELETE FROM users")
    connection.commit()
    connection.close()

