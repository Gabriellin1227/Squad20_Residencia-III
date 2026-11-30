import { useCallback, useEffect, useRef, useState } from 'react'
import {
  reportDriverTripPosition,
  type DriverTripPosition,
} from '../services/driverAppService'

const MIN_REPORT_INTERVAL_MS = 10_000

export type LocationSharingState = 'idle' | 'watching'

function geolocationErrorMessage(error: GeolocationPositionError): string {
  if (error.code === error.PERMISSION_DENIED)
    return 'A permissão de localização foi negada. Habilite-a nas configurações do navegador.'
  if (error.code === error.POSITION_UNAVAILABLE)
    return 'O aparelho não conseguiu determinar a localização.'
  return 'A leitura da localização demorou demais. Tente novamente.'
}

export function useTripLocationSharing(tripId: string, enabled: boolean) {
  const [watchingTripId, setWatchingTripId] = useState<string | null>(null)
  const [feedback, setFeedback] = useState<{
    tripId: string
    error: string
    lastReportedAt: Date | null
  } | null>(null)
  const watchId = useRef<number | null>(null)
  const watchingTripIdRef = useRef<string | null>(null)
  const lastAttemptAt = useRef(0)
  const requestInFlight = useRef(false)
  const mounted = useRef(true)

  const stop = useCallback(() => {
    if (watchId.current !== null && typeof navigator !== 'undefined') {
      navigator.geolocation?.clearWatch(watchId.current)
      watchId.current = null
      watchingTripIdRef.current = null
    }
    setWatchingTripId(null)
  }, [])

  const start = useCallback(() => {
    if (!enabled || watchId.current !== null) return
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setFeedback({
        tripId,
        error: 'Este navegador não oferece suporte à localização.',
        lastReportedAt: null,
      })
      return
    }

    setFeedback({ tripId, error: '', lastReportedAt: null })
    setWatchingTripId(tripId)
    lastAttemptAt.current = 0
    watchingTripIdRef.current = tripId
    watchId.current = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now()
        if (
          requestInFlight.current ||
          now - lastAttemptAt.current < MIN_REPORT_INTERVAL_MS
        )
          return

        const payload: DriverTripPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy_m: position.coords.accuracy,
          ...(position.coords.heading === null
            ? {}
            : { heading_deg: position.coords.heading }),
          ...(position.coords.speed === null ? {} : { speed_mps: position.coords.speed }),
          captured_at: new Date(position.timestamp).toISOString(),
        }
        lastAttemptAt.current = now
        requestInFlight.current = true
        void reportDriverTripPosition(tripId, payload)
          .then(() => {
            if (mounted.current) {
              setFeedback((current) =>
                current?.tripId === tripId
                  ? { ...current, error: '', lastReportedAt: new Date() }
                  : current,
              )
            }
          })
          .catch((cause: unknown) => {
            if (mounted.current)
              setFeedback((current) =>
                current?.tripId === tripId
                  ? {
                      ...current,
                      error:
                        cause instanceof Error
                          ? cause.message
                          : 'Não foi possível enviar a localização.',
                    }
                  : current,
              )
          })
          .finally(() => {
            requestInFlight.current = false
          })
      },
      (cause) => {
        if (mounted.current)
          setFeedback({
            tripId,
            error: geolocationErrorMessage(cause),
            lastReportedAt: null,
          })
        stop()
      },
      { enableHighAccuracy: true, maximumAge: 5_000, timeout: 15_000 },
    )
  }, [enabled, stop, tripId])

  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
      if (watchId.current !== null && typeof navigator !== 'undefined') {
        navigator.geolocation?.clearWatch(watchId.current)
        watchId.current = null
        watchingTripIdRef.current = null
      }
    }
  }, [])

  useEffect(
    () => () => {
      if (
        watchingTripIdRef.current === tripId &&
        watchId.current !== null &&
        typeof navigator !== 'undefined'
      ) {
        navigator.geolocation?.clearWatch(watchId.current)
        watchId.current = null
        watchingTripIdRef.current = null
      }
    },
    [tripId],
  )

  const state: LocationSharingState =
    enabled && watchingTripId === tripId ? 'watching' : 'idle'
  const currentFeedback = feedback?.tripId === tripId ? feedback : null
  return {
    state,
    error: currentFeedback?.error ?? '',
    lastReportedAt: currentFeedback?.lastReportedAt ?? null,
    start,
    stop,
  }
}
