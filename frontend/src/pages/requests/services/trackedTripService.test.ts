import { afterEach, expect, test, vi } from 'vitest'
import { getSessionToken } from '@/service/api'
import { listLiveTrackedTrips } from './trackedTripService'

afterEach(() => vi.unstubAllGlobals())

test('consulta viagens ativas e converte a última posição GPS', async () => {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
    new Response(
      JSON.stringify({
        message: [
          {
            id: 'a1b2c3d4-0000-4000-8000-000000000000',
            codigo_rota: 'a1b2c3d4',
            placa: 'ABC-1D23',
            motorista_nome: 'Motorista Teste',
            origem: 'Origem não informada',
            destino: 'Destino não informado',
            status: 'a_caminho',
            atraso_min: null,
            latitude: -10.93,
            longitude: -37.06,
            accuracy_m: 12,
            heading_deg: 90,
            speed_mps: 5,
            captured_at: '2026-11-30T09:00:00.000Z',
            received_at: '2026-11-30T09:00:01.000Z',
          },
        ],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    ),
  )
  vi.stubGlobal('fetch', fetchMock)

  const [trip] = await listLiveTrackedTrips()

  expect(fetchMock).toHaveBeenCalledOnce()
  expect(String(fetchMock.mock.calls[0]?.[0])).toContain('/viagens/acompanhamento')
  expect(fetchMock.mock.calls[0]?.[1]?.headers).toBeInstanceOf(Headers)
  expect(getSessionToken()).toBeNull()
  expect(trip).toMatchObject({
    id: 'a1b2c3d4-0000-4000-8000-000000000000',
    routeCode: 'a1b2c3d4',
    status: 'a_caminho',
    gpsTracking: true,
    livePosition: {
      lat: -10.93,
      lng: -37.06,
      accuracyMeters: 12,
      updatedAt: '2026-11-30T09:00:00.000Z',
    },
  })
})

test('mantém viagem ativa sem fix GPS como aguardando posição', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          message: [
            {
              id: 'trip',
              codigo_rota: 'trip',
              placa: 'ABC-1D23',
              motorista_nome: 'Motorista Teste',
              origem: 'Origem não informada',
              destino: 'Destino não informado',
              status: 'em_viagem',
              atraso_min: null,
              latitude: null,
              longitude: null,
              accuracy_m: null,
              heading_deg: null,
              speed_mps: null,
              captured_at: null,
              received_at: null,
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    ),
  )

  const [trip] = await listLiveTrackedTrips()
  expect(trip?.gpsTracking).toBe(true)
  expect(trip?.livePosition).toBeNull()
})
