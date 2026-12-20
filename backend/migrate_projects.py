
import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "constructsafe.db"

connection = sqlite3.connect(DB_PATH)
cursor = connection.cursor()

try:
    cursor.execute("PRAGMA table_info(projects)")
    existing_columns = {
        row[1] for row in cursor.fetchall()
    }

    if not existing_columns:
        raise RuntimeError(
            "Projects table does not exist. Migration stopped."
        )

    print("Existing columns:", existing_columns)

    # Add new columns without deleting existing data.
    new_columns = {
        "project_code": "VARCHAR(50)",
        "description": "VARCHAR(1000)",
        "site_address": "VARCHAR(300)",
        "city": "VARCHAR(100)",
        "state": "VARCHAR(100)",
        "pin_code": "VARCHAR(10)",
        "start_date": "VARCHAR(30)",
        "project_budget": "INTEGER",
    }

    for column_name, column_type in new_columns.items():
        if column_name not in existing_columns:
            cursor.execute(
                f"ALTER TABLE projects ADD COLUMN "
                f"{column_name} {column_type}"
            )
            print(f"Added column: {column_name}")

    # Fill missing values in existing project records.
    cursor.execute("""
        UPDATE projects
        SET
            project_code = COALESCE(project_code, 'LEGACY-' || id),
            description = COALESCE(description, ''),
            site_address = COALESCE(site_address, location, ''),
            city = COALESCE(city, ''),
            state = COALESCE(state, ''),
            pin_code = COALESCE(pin_code, ''),
            start_date = COALESCE(
                start_date,
                date('now')
            )
    """)

    connection.commit()

    print("\nProject database migration completed.")

    cursor.execute("PRAGMA table_info(projects)")
    print("\nUpdated columns:")
    for column in cursor.fetchall():
        print("-", column[1])

except Exception:
    connection.rollback()
    raise

finally:
    connection.close()
