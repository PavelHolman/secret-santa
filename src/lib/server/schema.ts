/**
 * Idempotent schema. Pairs and link tokens are stored encrypted (`*_sealed`),
 * so reading the database directly reveals nothing about who gives to whom.
 */
export const SCHEMA = /* surql */ `
DEFINE TABLE IF NOT EXISTS event SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS title ON event TYPE string;
DEFINE FIELD IF NOT EXISTS budget ON event TYPE string;
DEFINE FIELD IF NOT EXISTS date ON event TYPE string;
DEFINE FIELD IF NOT EXISTS place ON event TYPE string;
DEFINE FIELD IF NOT EXISTS drawn_at ON event TYPE option<string>;
DEFINE FIELD IF NOT EXISTS circle_sealed ON event TYPE option<string>;
DEFINE FIELD IF NOT EXISTS evening_started_at ON event TYPE option<string>;
DEFINE FIELD IF NOT EXISTS evening_step ON event TYPE int DEFAULT 0;

DEFINE TABLE IF NOT EXISTS person SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS name ON person TYPE string;
DEFINE FIELD IF NOT EXISTS created_at ON person TYPE string;
DEFINE FIELD IF NOT EXISTS position ON person TYPE int;
DEFINE FIELD IF NOT EXISTS token_hash ON person TYPE option<string>;
DEFINE FIELD IF NOT EXISTS token_sealed ON person TYPE option<string>;
DEFINE FIELD IF NOT EXISTS receiver_sealed ON person TYPE option<string>;
DEFINE FIELD IF NOT EXISTS first_opened_at ON person TYPE option<string>;
DEFINE FIELD IF NOT EXISTS pulled_at ON person TYPE option<string>;
DEFINE FIELD IF NOT EXISTS replays ON person TYPE int DEFAULT 0;
DEFINE FIELD IF NOT EXISTS last_seen_at ON person TYPE option<string>;
DEFINE INDEX IF NOT EXISTS person_token ON person FIELDS token_hash UNIQUE;

DEFINE TABLE IF NOT EXISTS exclusion SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS a ON exclusion TYPE record<person>;
DEFINE FIELD IF NOT EXISTS b ON exclusion TYPE record<person>;

DEFINE TABLE IF NOT EXISTS visit SCHEMAFULL;
DEFINE FIELD IF NOT EXISTS person ON visit TYPE record<person>;
DEFINE FIELD IF NOT EXISTS kind ON visit TYPE string ASSERT $value IN ['open', 'pull', 'replay', 'view'];
DEFINE FIELD IF NOT EXISTS device ON visit TYPE string;
DEFINE FIELD IF NOT EXISTS at ON visit TYPE string;
DEFINE INDEX IF NOT EXISTS visit_person ON visit FIELDS person;
`;
