import sqlite3

DB_PATH = "constructsafe.db"

conn = sqlite3.connect(DB_PATH)
cursor = conn.cursor()

# Read existing columns
cursor.execute("PRAGMA table_info(inspections)")
existing_columns = {
    row[1] for row in cursor.fetchall()
}

# Add only missing columns
new_columns = {
    "project_id": "INTEGER",
    "inspection_name": "VARCHAR(120)",
    "location": "VARCHAR(200)",
    "notes": "TEXT",
}

for column_name, column_type in new_columns.items():
    if column_name not in existing_columns:
        cursor.execute(
            f"ALTER TABLE inspections ADD COLUMN "
            f"{column_name} {column_type}"
        )
        print(f"Added column: {column_name}")
    else:
        print(f"Already exists: {column_name}")

conn.commit()

# Verify
cursor.execute("PRAGMA table_info(inspections)")
print("\nUpdated inspections table:")
for column in cursor.fetchall():
    print(column[1], column[2])

conn.close()

print("\nDatabase migration completed.")