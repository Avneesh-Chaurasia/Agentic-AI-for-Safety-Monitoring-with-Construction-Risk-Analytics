from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker


# --------------------------------------------------
# Database Configuration
# --------------------------------------------------

# Get the backend directory path
BASE_DIR = Path(__file__).resolve().parents[1]

# SQLite database file path
DATABASE_URL = f"sqlite:///{BASE_DIR / 'constructsafe.db'}"


# --------------------------------------------------
# Database Engine
# --------------------------------------------------

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
)


# --------------------------------------------------
# Database Session
# --------------------------------------------------

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


# --------------------------------------------------
# Base Class for Database Models
# --------------------------------------------------

Base = declarative_base()


# --------------------------------------------------
# Database Dependency
# --------------------------------------------------

def get_db():
    """
    Provide a database session to API endpoints
    and close it after the request finishes.
    """
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()