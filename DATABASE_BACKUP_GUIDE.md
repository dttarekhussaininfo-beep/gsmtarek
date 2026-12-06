# Local SQLite Database Backup & Restore Guide

**TRUST MOBILE SERVICING & TRAINING CENTER** uses an embedded **SQLite 3** engine (`sql.js` WebAssembly) that runs 100% locally with zero internet or cloud dependency.

## Automatic Saving

- Every Admin registration, product edit, stock adjustment, POS sale, invoice void, and settings change immediately writes to SQLite and persists the binary database to local **IndexedDB** (`trust_mobile_offline_storage`).
- In the **Windows Desktop (.exe)** build, the database is also automatically mirrored to:
  `%APPDATA%\trust-mobile-admin-hub\sqlite_data\trust_mobile_local.sqlite`

## Creating a Backup

1. Sign in as an Administrator.
2. Open **Admin Panel** -> **Backup & Audit**.
3. Choose either:
   - **Export .sqlite Backup**: Downloads a genuine SQLite 3 binary file (`TRUST_MOBILE_BACKUP_YYYY-MM-DD.sqlite`). You can inspect this file with *DB Browser for SQLite* or restore it on any Android or Windows device running this app.
   - **Export .json Snapshot**: Downloads a human-readable JSON archive of all database tables.

## Restoring a Backup

1. Open **Admin Panel** -> **Backup & Audit** (or click **Restore .sqlite** in the bottom-left corner of the **Admin Sign In** screen when setting up a new device).
2. Select your `.sqlite` / `.db` or `.json` backup file.
3. The app validates the SQLite 3 file header and required schema tables (`admins`, `products`, `invoices`, `invoice_items`) before replacing the active database.
4. Once restored, sign in using your administrator credentials from the backup.
