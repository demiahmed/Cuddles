"""Explicit, idempotent schema migrations for the SQLite database.

The app already creates missing tables on boot (db.create_all), so these are the
"belt and braces" version you run on purpose, before deploying new code:

    python -m app.migrations.run --status     # what has / hasn't been applied
    python -m app.migrations.run --dry-run    # show what would run, change nothing
    python -m app.migrations.run              # back up the DB, then apply anything pending

Rules every migration here follows:
  * additive only: CREATE ... IF NOT EXISTS, never DROP / ALTER / DELETE
  * runs in one transaction, so a failure leaves the database unchanged
  * a full copy of the database is taken first (instance/backups/pre-migration-*.db)
  * applied migrations are recorded in the schema_migrations table, so re-running is a no-op

It uses plain sqlite3, not the Flask app, so it never starts the scheduler or sends anything.
"""
import argparse
import os
import sqlite3
import sys
from datetime import datetime

DEFAULT_DB_URI = 'sqlite:////app/instance/menses.db'

# (id, description, [statements])
MIGRATIONS = [
    (
        '001_pregnancy',
        'Pregnancy mode: pregnancy, kicks, weights, journal, checklists',
        [
            """CREATE TABLE IF NOT EXISTS pregnancy (
                id INTEGER NOT NULL PRIMARY KEY,
                created_at VARCHAR(40),
                status VARCHAR(10) NOT NULL,
                basis VARCHAR(12) NOT NULL,
                reference_date VARCHAR(10) NOT NULL,
                lmp_date VARCHAR(10) NOT NULL,
                due_date VARCHAR(10) NOT NULL,
                test_date VARCHAR(10),
                ended_on VARCHAR(10),
                outcome VARCHAR(20)
            )""",
            """CREATE TABLE IF NOT EXISTS pregnancy_kick (
                id INTEGER NOT NULL PRIMARY KEY,
                created_at VARCHAR(40),
                pregnancy_id INTEGER NOT NULL REFERENCES pregnancy (id),
                date VARCHAR(10) NOT NULL,
                time VARCHAR(8) NOT NULL
            )""",
            'CREATE INDEX IF NOT EXISTS ix_pregnancy_kick_date ON pregnancy_kick (date)',
            """CREATE TABLE IF NOT EXISTS pregnancy_weight (
                id INTEGER NOT NULL PRIMARY KEY,
                created_at VARCHAR(40),
                pregnancy_id INTEGER NOT NULL REFERENCES pregnancy (id),
                date VARCHAR(10) NOT NULL,
                weight_kg FLOAT NOT NULL
            )""",
            'CREATE INDEX IF NOT EXISTS ix_pregnancy_weight_date ON pregnancy_weight (date)',
            """CREATE TABLE IF NOT EXISTS pregnancy_journal (
                id INTEGER NOT NULL PRIMARY KEY,
                created_at VARCHAR(40),
                pregnancy_id INTEGER NOT NULL REFERENCES pregnancy (id),
                date VARCHAR(10) NOT NULL,
                week INTEGER,
                note TEXT,
                photo VARCHAR(64)
            )""",
            'CREATE INDEX IF NOT EXISTS ix_pregnancy_journal_date ON pregnancy_journal (date)',
            """CREATE TABLE IF NOT EXISTS pregnancy_checklist (
                id INTEGER NOT NULL PRIMARY KEY,
                created_at VARCHAR(40),
                pregnancy_id INTEGER NOT NULL REFERENCES pregnancy (id),
                kind VARCHAR(10) NOT NULL,
                text VARCHAR(200) NOT NULL,
                done BOOLEAN NOT NULL,
                position INTEGER NOT NULL
            )""",
        ],
    ),
]


def db_path() -> str:
    uri = os.environ.get('DATABASE_URL') or DEFAULT_DB_URI
    if not uri.startswith('sqlite:///'):
        sys.exit(f'Only sqlite databases are supported (got {uri!r})')
    return uri.replace('sqlite:///', '', 1)


def applied_ids(conn: sqlite3.Connection) -> set:
    conn.execute(
        'CREATE TABLE IF NOT EXISTS schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL)'
    )
    return {row[0] for row in conn.execute('SELECT id FROM schema_migrations')}


def backup(path: str, label: str) -> str:
    folder = os.path.join(os.path.dirname(path), 'backups')
    os.makedirs(folder, exist_ok=True)
    target = os.path.join(folder, f"pre-migration-{label}-{datetime.now().strftime('%Y%m%d-%H%M%S')}.db")
    src = sqlite3.connect(path)
    dst = sqlite3.connect(target)
    try:
        src.backup(dst)  # consistent copy even if the app is writing
    finally:
        dst.close()
        src.close()
    return target


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--dry-run', action='store_true', help='show pending migrations, change nothing')
    parser.add_argument('--status', action='store_true', help='list applied and pending migrations')
    args = parser.parse_args(argv)

    path = db_path()
    existed = os.path.exists(path)
    print(f'Database: {path} ({"exists" if existed else "will be created"})')

    # --status / --dry-run must not modify anything, so read the ledger without creating it.
    if (args.status or args.dry_run) and existed:
        conn = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
        has_ledger = conn.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'"
        ).fetchone()
        done = {r[0] for r in conn.execute('SELECT id FROM schema_migrations')} if has_ledger else set()
        conn.close()
    elif args.status or args.dry_run:
        done = set()
    else:
        conn = sqlite3.connect(path)
        done = applied_ids(conn)
        conn.close()

    pending = [m for m in MIGRATIONS if m[0] not in done]
    for mid, desc, _ in MIGRATIONS:
        print(f"  [{'x' if mid in done else ' '}] {mid} - {desc}")

    if args.status or args.dry_run:
        print(f'{len(pending)} pending' + (' (dry run, nothing changed)' if args.dry_run else ''))
        return 0
    if not pending:
        print('Nothing to do.')
        return 0

    if existed:
        print(f'Backed up to {backup(path, pending[0][0])}')

    conn = sqlite3.connect(path)
    conn.isolation_level = None  # manage the transaction explicitly
    try:
        conn.execute('BEGIN')
        for mid, desc, statements in pending:
            for stmt in statements:
                conn.execute(stmt)
            conn.execute(
                'INSERT INTO schema_migrations (id, applied_at) VALUES (?, ?)',
                (mid, datetime.now().isoformat(timespec='seconds')),
            )
            print(f'Applied {mid}')
        conn.execute('COMMIT')
    except Exception as exc:
        conn.execute('ROLLBACK')
        print(f'FAILED, database left unchanged: {exc}', file=sys.stderr)
        return 1
    finally:
        conn.close()
    return 0


if __name__ == '__main__':
    sys.exit(main())
