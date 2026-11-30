-- Up Migration
CREATE TABLE viagens_posicoes_atuais (
  viagem_id uuid PRIMARY KEY REFERENCES viagens(id) ON DELETE CASCADE,
  motorista_id uuid NOT NULL REFERENCES motoristas(id) ON DELETE RESTRICT,
  latitude double precision NOT NULL CHECK (latitude BETWEEN -90 AND 90),
  longitude double precision NOT NULL CHECK (longitude BETWEEN -180 AND 180),
  accuracy_m double precision NOT NULL CHECK (accuracy_m BETWEEN 0 AND 10000),
  heading_deg double precision CHECK (heading_deg IS NULL OR heading_deg BETWEEN 0 AND 360),
  speed_mps double precision CHECK (speed_mps IS NULL OR speed_mps BETWEEN 0 AND 100),
  captured_at timestamptz NOT NULL,
  received_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX viagens_posicoes_atuais_recebida_idx
  ON viagens_posicoes_atuais (received_at DESC);

-- Down Migration
DROP TABLE viagens_posicoes_atuais;
