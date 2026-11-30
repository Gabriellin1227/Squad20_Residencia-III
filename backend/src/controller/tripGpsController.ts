import type { AuthenticatedRequest } from "../auth/session";
import service from "../service/trips/tripGpsService";
import { createHandler, idFrom } from "../utils/controllerUtils";

const handle = createHandler("Não foi possível carregar o rastreamento GPS", {
  noStore: true,
  logError: false,
});

export default {
  reportPosition: handle((req: AuthenticatedRequest) =>
    service.reportPosition(idFrom(req), req.body, req.user?.id),
  ),
  listActiveTrips: handle((req: AuthenticatedRequest) =>
    service.listActiveTrips(req.user?.id),
  ),
};
