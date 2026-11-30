import { useId } from 'react'
import { classNames } from '@/utils/classNames'
import type { GeoPoint } from '../../utils/routeGeometry'
import type { SergipePlace } from '../../services/sergipePlaces'
import { PlaceAutocomplete } from '../PlaceAutocomplete/PlaceAutocomplete'
import { RouteMap } from '../RouteMap'
import styles from './RouteCard.module.scss'

export interface RouteCardProps {
  origin: string
  destination: string
  originPlace: SergipePlace | null
  destinationPlace: SergipePlace | null
  routePoints: GeoPoint[]
  routeSummary: { distanceKm: number; durationMinutes: number } | null
  routeStatus: 'idle' | 'loading' | 'ready' | 'error'
  routeError: string | null
  onOriginChange: (value: string) => void
  onDestinationChange: (value: string) => void
  onOriginSelect: (place: SergipePlace | null) => void
  onDestinationSelect: (place: SergipePlace | null) => void
  originError?: string | undefined
  destinationError?: string | undefined
  originId: string
  destinationId: string
  /** id do <form>: os campos ficam fora dele no layout, mas são enviados com ele. */
  formId: string
  isDisabled?: boolean
  className?: string
}

/** Card "Rota da Solicitação" sobre o mapa, com origem e destino. */
export function RouteCard({
  origin,
  destination,
  originPlace,
  destinationPlace,
  routePoints,
  routeSummary,
  routeStatus,
  routeError,
  onOriginChange,
  onDestinationChange,
  onOriginSelect,
  onDestinationSelect,
  originError,
  destinationError,
  originId,
  destinationId,
  formId,
  isDisabled = false,
  className,
}: RouteCardProps) {
  const titleId = useId()

  return (
    <section className={classNames(styles.route, className)} aria-labelledby={titleId}>
      <RouteMap
        points={routePoints}
        origin={originPlace?.point ?? null}
        destination={destinationPlace?.point ?? null}
        className={styles.map}
        variant="minimal"
        label="Mapa da rota entre a origem e o destino"
      />

      <div className={styles.card}>
        <h2 id={titleId} className={styles.title}>
          Rota da Solicitação
        </h2>
        <div className={styles.stops}>
          <span className={styles.originMarker} aria-hidden="true" />
          <PlaceAutocomplete
            id={originId}
            form={formId}
            label="Origem"
            className={styles.field}
            value={origin}
            selected={originPlace !== null}
            onChange={onOriginChange}
            onSelect={onOriginSelect}
            placeholder="Digite um endereço em Sergipe..."
            disabled={isDisabled}
            isInvalid={!!originError}
            errorMessage={originError}
          />
          <span className={styles.line} aria-hidden="true" />
          <span className={styles.destinationMarker} aria-hidden="true" />
          <PlaceAutocomplete
            id={destinationId}
            form={formId}
            label="Destino"
            className={styles.field}
            placeholder="Digite um endereço em Sergipe..."
            value={destination}
            selected={destinationPlace !== null}
            onChange={onDestinationChange}
            onSelect={onDestinationSelect}
            disabled={isDisabled}
            isInvalid={!!destinationError}
            errorMessage={destinationError}
          />
        </div>
        <p className={styles.routeStatus} aria-live="polite">
          {routeStatus === 'loading' && 'Calculando trajeto…'}
          {routeStatus === 'error' && routeError}
          {routeStatus === 'ready' &&
            routeSummary &&
            `Trajeto aproximado: ${routeSummary.distanceKm.toFixed(1)} km · ${routeSummary.durationMinutes} min`}
          {routeStatus === 'idle' && 'Sugestões e rotas disponíveis somente em Sergipe.'}
        </p>
      </div>

      <p className={styles.badge}>Visualização do Mapa SVO</p>
    </section>
  )
}
