import { pool } from "../db";
import type { TripGpsPosition } from "../middleware/validations/schemas/tripGpsSchema";
import { DomainError } from "../utils/serviceUtils";
import { transaction } from "../utils/transaction";
import { authorizeTripActor } from "./tripAuthorization";

const reportPosition = (
  userId: string,
  tripId: string,
  position: TripGpsPosition,
) =>
  transaction(async (client) => {
    await authorizeTripActor(client, userId, true);
    const trip = (
      await client.query<{ id: string; motorista_id: string; status: string }>(
        `SELECT v.id, v.motorista_id, v.status
         FROM viagens v
         JOIN usuarios u ON u.id = $1 AND u.motorista_id = v.motorista_id
           AND u.ativo AND u.deletado_em IS NULL
         JOIN motoristas m ON m.id = v.motorista_id
           AND m.ativo AND m.deletado_em IS NULL
         WHERE v.id = $2
         FOR UPDATE OF v`,
        [userId, tripId],
      )
    ).rows[0];

    if (!trip) throw new DomainError(404, "Viagem não encontrada");
    if (!["Em deslocamento", "Em andamento"].includes(trip.status))
      throw new DomainError(
        409,
        "O compartilhamento GPS só está disponível durante uma viagem ativa",
      );

    const saved = await client.query(
      `INSERT INTO viagens_posicoes_atuais
        (viagem_id, motorista_id, latitude, longitude, accuracy_m,
         heading_deg, speed_mps, captured_at, received_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())
       ON CONFLICT (viagem_id) DO UPDATE SET
         motorista_id = EXCLUDED.motorista_id,
         latitude = EXCLUDED.latitude,
         longitude = EXCLUDED.longitude,
         accuracy_m = EXCLUDED.accuracy_m,
         heading_deg = EXCLUDED.heading_deg,
         speed_mps = EXCLUDED.speed_mps,
         captured_at = EXCLUDED.captured_at,
         received_at = NOW()
       WHERE EXCLUDED.captured_at > viagens_posicoes_atuais.captured_at
       RETURNING viagem_id`,
      [
        trip.id,
        trip.motorista_id,
        position.latitude,
        position.longitude,
        position.accuracy_m,
        position.heading_deg ?? null,
        position.speed_mps ?? null,
        position.captured_at,
      ],
    );
    if (!saved.rows[0])
      throw new DomainError(
        409,
        "A posição recebida é mais antiga que a última posição registrada",
      );
    return { viagem_id: trip.id, recebido: true };
  });

const listActiveTrips = async () => {
  const { rows } = await pool.query(
    `SELECT v.id,
       LEFT(REPLACE(v.id::text, '-', ''), 8) AS codigo_rota,
       c.placa,
       m.nome AS motorista_nome,
       'Origem não informada'::text AS origem,
       'Destino não informado'::text AS destino,
       CASE WHEN v.status = 'Em deslocamento' THEN 'a_caminho' ELSE 'em_viagem' END AS status,
       NULL::integer AS atraso_min,
       p.latitude,
       p.longitude,
       p.accuracy_m,
       p.heading_deg,
       p.speed_mps,
       p.captured_at,
       p.received_at
     FROM viagens v
     JOIN veiculos c ON c.id = v.veiculo_id AND c.deletado_em IS NULL
     JOIN motoristas m ON m.id = v.motorista_id AND m.deletado_em IS NULL
     LEFT JOIN viagens_posicoes_atuais p ON p.viagem_id = v.id
     WHERE v.status IN ('Em deslocamento', 'Em andamento')
     ORDER BY v.data_inicio DESC NULLS LAST, v.criado_em DESC`,
  );
  return rows;
};

export default { reportPosition, listActiveTrips };
