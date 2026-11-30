import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import * as driverAppService from '../services/driverAppService'
import { useTripLocationSharing } from './useTripLocationSharing'

let onPosition: PositionCallback | undefined
let onError: PositionErrorCallback | undefined
const geolocation = {
  watchPosition: vi.fn<Geolocation['watchPosition']>(
    (success: PositionCallback, error?: PositionErrorCallback) => {
      onPosition = success
      onError = error
      return 27
    },
  ),
  clearWatch: vi.fn<Geolocation['clearWatch']>(),
}

beforeEach(() => {
  onPosition = undefined
  onError = undefined
  geolocation.watchPosition.mockClear()
  geolocation.clearWatch.mockClear()
  vi.stubGlobal('navigator', {
    ...navigator,
    geolocation,
  })
  vi.spyOn(driverAppService, 'reportDriverTripPosition').mockResolvedValue()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

function position(timestamp = Date.now()): GeolocationPosition {
  return {
    timestamp,
    coords: {
      latitude: -10.93,
      longitude: -37.06,
      accuracy: 12,
      altitude: null,
      altitudeAccuracy: null,
      heading: 90,
      speed: 5,
      toJSON: () => ({}),
    },
    toJSON: () => ({}),
  }
}

test('envia a posição da viagem com timestamp e encerra o watcher ao parar', async () => {
  const { result } = renderHook(() => useTripLocationSharing('trip-1', true))

  act(() => result.current.start())
  expect(geolocation.watchPosition).toHaveBeenCalledWith(
    expect.any(Function),
    expect.any(Function),
    { enableHighAccuracy: true, maximumAge: 5_000, timeout: 15_000 },
  )

  act(() => onPosition?.(position()))
  await waitFor(() =>
    expect(driverAppService.reportDriverTripPosition).toHaveBeenCalledWith(
      'trip-1',
      expect.objectContaining({
        latitude: -10.93,
        longitude: -37.06,
        accuracy_m: 12,
        captured_at: expect.any(String),
      }),
    ),
  )
  await waitFor(() => expect(result.current.lastReportedAt).toBeInstanceOf(Date))

  act(() => result.current.stop())
  expect(geolocation.clearWatch).toHaveBeenCalledWith(27)
  expect(result.current.state).toBe('idle')
})

test('para o compartilhamento e exibe mensagem quando a permissão é negada', () => {
  const { result } = renderHook(() => useTripLocationSharing('trip-1', true))
  act(() => result.current.start())
  act(() =>
    onError?.({
      code: 1,
      message: 'denied',
      PERMISSION_DENIED: 1,
      POSITION_UNAVAILABLE: 2,
      TIMEOUT: 3,
    }),
  )

  expect(result.current.error).toMatch(/permissão de localização foi negada/i)
  expect(result.current.state).toBe('idle')
  expect(geolocation.clearWatch).toHaveBeenCalledWith(27)
})

test('não inicia o watcher quando a feature está desativada', () => {
  const { result } = renderHook(() => useTripLocationSharing('trip-1', false))
  act(() => result.current.start())
  expect(geolocation.watchPosition).not.toHaveBeenCalled()
})
