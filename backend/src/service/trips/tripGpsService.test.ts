import service from "./tripGpsService";
import model from "../../models/tripGpsModel";
import profiles from "../../models/profileModel";

jest.mock("../../models/tripGpsModel", () => ({
  __esModule: true,
  default: {
    reportPosition: jest.fn(),
    listActiveTrips: jest.fn(),
  },
}));
jest.mock("../../models/profileModel", () => ({
  __esModule: true,
  default: { permissions: jest.fn() },
}));

const tripId = "11111111-1111-4111-8111-111111111111";
const userId = "22222222-2222-4222-8222-222222222222";
const body = {
  latitude: -10.93,
  longitude: -37.06,
  accuracy_m: 12,
  heading_deg: 90,
  speed_mps: 5,
  captured_at: new Date().toISOString(),
};

beforeEach(() => jest.resetAllMocks());

test("valida e armazena a posição do motorista autenticado", async () => {
  jest
    .mocked(model.reportPosition)
    .mockResolvedValue({ recebido: true } as never);
  expect(await service.reportPosition(tripId, body, userId)).toMatchObject({
    status: 200,
    message: { recebido: true },
  });
  expect(model.reportPosition).toHaveBeenCalledWith(userId, tripId, body);
});

test.each([
  { ...body, usuario_id: userId },
  { ...body, latitude: 91 },
  { ...body, longitude: -181 },
  { ...body, accuracy_m: -1 },
])("rejeita posição inválida sem gravar: %j", async (invalid) => {
  expect((await service.reportPosition(tripId, invalid, userId)).status).toBe(
    400,
  );
  expect(model.reportPosition).not.toHaveBeenCalled();
});

test("rejeita horário de captura expirado", async () => {
  expect(
    (
      await service.reportPosition(
        tripId,
        {
          ...body,
          captured_at: new Date(Date.now() - 6 * 60_000).toISOString(),
        },
        userId,
      )
    ).status,
  ).toBe(400);
  expect(model.reportPosition).not.toHaveBeenCalled();
});

test("exige sessão válida para registrar ou consultar posições", async () => {
  expect((await service.reportPosition(tripId, body)).status).toBe(401);
  expect((await service.listActiveTrips()).status).toBe(401);
  expect(model.reportPosition).not.toHaveBeenCalled();
  expect(profiles.permissions).not.toHaveBeenCalled();
});

test("restringe a consulta ao gestor de viagens", async () => {
  jest.mocked(profiles.permissions).mockResolvedValue(["viagens:ler-proprias"]);
  expect((await service.listActiveTrips(userId)).status).toBe(403);
  expect(model.listActiveTrips).not.toHaveBeenCalled();
});

test("retorna viagens ativas ao gestor", async () => {
  const rows = [{ id: tripId, latitude: -10.93, longitude: -37.06 }];
  jest.mocked(profiles.permissions).mockResolvedValue(["viagens:gerenciar"]);
  jest.mocked(model.listActiveTrips).mockResolvedValue(rows as never);

  expect(await service.listActiveTrips(userId)).toEqual({
    status: 200,
    message: rows,
  });
});
