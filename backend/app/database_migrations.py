from sqlalchemy import Engine, inspect, text


_SQLITE_COLUMN_MIGRATIONS = {
    "users": [
        ("email_verified", "BOOLEAN NOT NULL DEFAULT 1"),
    ],
    "student_profiles": [
        ("gender", "VARCHAR(32)"),
        ("preferences_json", "TEXT"),
        ("consent_external_ai", "BOOLEAN NOT NULL DEFAULT 0"),
        ("notification_preferences_json", "TEXT"),
        ("profile_photo_filename", "VARCHAR(255)"),
        ("profile_photo_mime", "VARCHAR(80)"),
    ],
    "scholarships": [
        ("benefits", "TEXT"),
        ("scholarship_type", "VARCHAR(80)"),
        ("application_start_date", "DATE"),
        ("required_documents_json", "TEXT"),
        ("geographic_restrictions", "VARCHAR(255)"),
        ("source_url", "VARCHAR(500)"),
        ("last_verified_at", "DATETIME"),
        ("is_expired", "BOOLEAN NOT NULL DEFAULT 0"),
        ("content_hash", "VARCHAR(128)"),
        ("verification_label", "VARCHAR(80)"),
    ],
    "applications": [
        ("admin_message", "TEXT"),
        ("admin_notified_at", "DATETIME"),
    ],
    "student_documents": [
        ("preview_password_hash", "VARCHAR(255)"),
    ],
}


def apply_idempotent_migrations(engine: Engine) -> None:
    """Add any new Module 2 columns to existing tables without losing existing records."""
    inspector = inspect(engine)
    existing_tables = set(inspector.get_table_names())

    with engine.begin() as conn:
        for table_name, columns in _SQLITE_COLUMN_MIGRATIONS.items():
            if table_name not in existing_tables:
                continue
            existing_cols = {col["name"] for col in inspector.get_columns(table_name)}
            for col_name, col_ddl in columns:
                if col_name not in existing_cols:
                    conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_ddl}"))
