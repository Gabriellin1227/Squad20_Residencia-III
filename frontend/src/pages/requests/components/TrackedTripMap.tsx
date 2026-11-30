import { useMemo } from 'react'
import { Navigation } from 'lucide-react'
import { StateMessage } from '@/components/StateMessage'
import { classNames } from '@/utils/classNames'
import type { TrackedTrip } from '../types'
import type { DemoRoute } from '../services/demoRoutes'
import { RouteMap } from './RouteMap'
import styles from './TrackedTripMap.module.scss'

interface TrackedTripPreviewProps {
  trip: TrackedTrip
  route?: DemoRoute | undefined
  className?: string | undefined
}

export function TrackedTripPreview({ trip, route, className }: TrackedTripPreviewProps) {
  const points = useMemo(
    () => (trip.gpsTracking ? [] : route?.path.map(([lat, lng]) => ({ lat, lng }))),
    [route, trip.gpsTracking],
  )
  const position = trip.livePosition
    ? { lat: trip.livePosition.lat, lng: trip.livePosition.lng }
    : null
  const hasMap = trip.gpsTracking || points !== undefined
  return (
    <section className={styles.preview} aria-label="Prévia do trajeto">
      {hasMap ? (
        <div className={styles.panel}>
          <RouteMap
            label={`Mapa ${trip.gpsTracking ? 'GPS' : 'demonstrativo'} da rota #${trip.routeCode}`}
            points={trip.gpsTracking ? [] : points}
            currentPosition={position}
            className={classNames(styles.map, className)}
          >
            <output className={styles.mapBadge}>
              {trip.livePosition
                ? `GPS ao vivo · atualizado às ${new Date(trip.livePosition.updatedAt).toLocaleTimeString('pt-BR')}`
                : trip.gpsTracking
                  ? 'Aguardando a primeira posição GPS'
                  : `Rota #${trip.routeCode} · atualização ${route?.updatedLabel}`}
            </output>
          </RouteMap>
        </div>
      ) : (
        <StateMessage title="Trajeto indisponível" />
      )}
      <dl className={styles.summary}>
        <div>
          <dt>Origem</dt>
          <dd>{trip.origin}</dd>
        </div>
        <div>
          <dt>Destino</dt>
          <dd>{trip.destination}</dd>
        </div>
        {route && (
          <div className={styles.distance}>
            <dt className={styles.visuallyHidden}>Distância restante</dt>
            <dd>
              <Navigation size={14} aria-hidden="true" />
              {route.remainingDistance} restantes
            </dd>
          </div>
        )}
        {trip.gpsTracking && trip.livePosition && (
          <div>
            <dt>Precisão GPS</dt>
            <dd>±{Math.round(trip.livePosition.accuracyMeters)} m</dd>
          </div>
        )}
      </dl>
    </section>
  )
}
