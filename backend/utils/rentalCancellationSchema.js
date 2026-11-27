// Kept equivalent to the additive rental_cancellation_requests DDL in schema.sql.
const RENTAL_CANCELLATION_SCHEMA = `
CREATE TABLE IF NOT EXISTS rental_cancellation_requests (
  id SERIAL PRIMARY KEY,
  rental_id INTEGER NOT NULL REFERENCES rentals(id),
  requested_by INTEGER NOT NULL REFERENCES users(id),
  reason TEXT,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  rental_status_at_request VARCHAR(50) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  is_direct BOOLEAN NOT NULL DEFAULT FALSE,
  reviewed_by INTEGER REFERENCES users(id),
  reviewed_at TIMESTAMPTZ,
  review_note TEXT,
  CHECK ((is_direct AND status = 'approved') OR (reason IS NOT NULL AND length(btrim(reason)) BETWEEN 1 AND 2000)),
  CHECK (reason IS NULL OR length(reason) <= 2000),
  CHECK (review_note IS NULL OR length(review_note) <= 2000),
  CHECK ((status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL)
    OR (status IN ('approved', 'rejected') AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_rental_cancellation_pending
  ON rental_cancellation_requests(rental_id) WHERE status = 'pending';
CREATE INDEX IF NOT EXISTS idx_rental_cancellation_history ON rental_cancellation_requests(rental_id, id DESC);
`;

module.exports = { RENTAL_CANCELLATION_SCHEMA };
