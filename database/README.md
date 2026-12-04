# Database migrations

Flyway migrations for PostgreSQL 16. The backend build copies this folder onto the classpath
(`db/migration`), so this is the single source of truth.

- Never edit a migration that has already run anywhere; add `V2__...sql` instead.
- `pg_trgm` is required (bundled with the official Postgres image) for duplicate detection.

See [docs/database-schema.md](../docs/database-schema.md) for the ER diagram.
