-- Read-only role for PGaas. Run as the database owner, in the app's database.
-- Replace 'change-me' and the database name (orders).
CREATE ROLE pgaas_reader LOGIN PASSWORD 'change-me';
ALTER ROLE pgaas_reader SET default_transaction_read_only = on;
GRANT CONNECT ON DATABASE orders TO pgaas_reader;
GRANT pg_monitor TO pgaas_reader;                       -- see all sessions and stats
GRANT USAGE ON SCHEMA public TO pgaas_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO pgaas_reader;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO pgaas_reader;
