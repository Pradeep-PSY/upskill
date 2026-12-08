import os
from pathlib import Path

import pytest


@pytest.fixture(scope="session", autouse=True)
def backend_environment():
    os.chdir(Path(__file__).resolve().parents[1])
