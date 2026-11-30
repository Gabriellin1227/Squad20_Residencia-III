import { Router } from "express";
import controller from "../controller/tripController";
import gpsController from "../controller/tripGpsController";
import { authorize } from "../middleware/authorization";

const router = Router();
// O serviço valida permissão e escopo próprio; o app exige autenticação.
router.get(
  "/acompanhamento",
  authorize("viagens:gerenciar"),
  gpsController.listActiveTrips,
);
router.patch("/:id/status", controller.transition);
export default router;
