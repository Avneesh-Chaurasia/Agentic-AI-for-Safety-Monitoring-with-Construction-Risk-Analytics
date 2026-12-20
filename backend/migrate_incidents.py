import sqlite3
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent / "constructsafe.db"
conn = sqlite3.connect(DB_PATH)

try:
    cursor = conn.cursor()

    columns = {
        row[1]
        for row in cursor.execute(
            "PRAGMA table_info(incidents)"
        ).fetchall()
    }

    required_columns = {
        "user_id": "INTEGER REFERENCES users(id)",
        "project_id": "INTEGER REFERENCES projects(id)",
        "inspection_id": "INTEGER REFERENCES inspections(id)",
    }

    for column_name, column_definition in required_columns.items():
        if column_name not in columns:
            cursor.execute(
                f"ALTER TABLE incidents ADD COLUMN "
                f"{column_name} {column_definition}"
            )
            print(f"Added incidents.{column_name}")
        else:
            print(f"incidents.{column_name} already exists")

    conn.commit()

    print("\nMigration completed.")
    print("\nFinal incidents schema:")

    for column in cursor.execute(
        "PRAGMA table_info(incidents)"
    ).fetchall():
        print(column[1], "| NOT NULL:", bool(column[3]))

    print("\nExisting incident records:")
    print(
        cursor.execute(
            "SELECT COUNT(*) FROM incidents"
        ).fetchone()[0]
    )

    print(
        "\nRecords without user ownership:",
        cursor.execute(
            "SELECT COUNT(*) FROM incidents WHERE user_id IS NULL"
        ).fetchone()[0]
    )

except Exception:
    conn.rollback()
    raise

finally:
    conn.close()
