CREATE TABLE IF NOT EXISTS diet_checks (week_start date NOT NULL, section text NOT NULL CHECK (section IN ('meals','shopping','batch')), item text NOT NULL CHECK (length(item) <= 32), checked boolean NOT NULL DEFAULT true, updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (week_start,section,item), CHECK (extract(isodow from week_start)=1));

CREATE TABLE IF NOT EXISTS diet_prices (
  week_start date NOT NULL CHECK (extract(isodow from week_start)=1),
  item text NOT NULL CHECK (item ~ '^[0-8]$'),
  price numeric(7,2) NOT NULL CHECK (price BETWEEN 0 AND 99999),
  PRIMARY KEY (week_start,item)
);
CREATE TABLE IF NOT EXISTS diet_login_limits (
  bucket smallint PRIMARY KEY CHECK (bucket=1),
  started_at timestamptz NOT NULL,
  attempts integer NOT NULL
);
