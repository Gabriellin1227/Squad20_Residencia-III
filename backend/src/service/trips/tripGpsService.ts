import { userIdSchema } from "../../auth/identity";
import model from "../../models/tripGpsModel";
import profiles from "../../models/profileModel";
import { tripIdSchema } from "../../middleware/validations/schemas/tripSchema";
import { tripGpsPositionSchema } from "../../middleware/validations/schemas/tripGpsSchema";
import { DomainError, execute, parse } from "../../utils/serviceUtils";

const identity = (id?: string) => {
  if (!userIdSchema.safeParse(id).success)
    throw new DomainError(401, "Autenticação necessária");
  return id as string;
};

const reportPosition = (tripId: string, body: unknown, userId?: string) =>
  execute(async () => {
    const position = parse(tripGpsPositionSchema, body);
    const capturedAt = new Date(position.captured_at).getTime();
    const now = Date.now();
    if (capturedAt < now - 5 * 60_000 || capturedAt > now + 60_000)
      throw new DomainError(
        400,
        "O horário da posição GPS é inválido ou expirou",
      );
    return model.reportPosition(
      identity(userId),
      parse(tripIdSchema, tripId),
      position,
    );
  });

const listActiveTrips = (userId?: string) =>
  execute(async () => {
    const actor = identity(userId);
    const permissions = await profiles.permissions(actor);
    if (permissions === null)
      throw new DomainError(401, "Usuário inativo ou inexistente");
    if (!permissions.includes("viagens:gerenciar"))
      throw new DomainError(403, "Sem permissão para acompanhar viagens");
    return model.listActiveTrips();
  });

export default { reportPosition, listActiveTrips };
