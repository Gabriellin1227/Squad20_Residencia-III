import { useState } from 'react'
import { Badge } from '@/components/Badge'
import { Button } from '@/components/Button'
import { ButtonLink } from '@/components/ButtonLink'
import { Card } from '@/components/Card'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatKm } from '@/utils/format'
import { confirmArrival } from '../../services/driverAppService'
import { useFeatureFlag } from '../../features/useFeatureFlags'
import { useTripLocationSharing } from '../../gps/useTripLocationSharing'
import { useDriverTrip } from './useDriverTrip'
import { TripState } from './TripState'
import styles from './DriverFlow.module.scss'
export function MobileTripPage() {
  useDocumentTitle('Minha viagem')
  const result = useDriverTrip()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const liveGpsEnabled = useFeatureFlag('motorista_live_gps')
  const trip = result.status === 'success' ? result.data : null
  const isTripActive =
    trip?.status === 'Em deslocamento' || trip?.status === 'Em andamento'
  const locationSharing = useTripLocationSharing(
    trip?.id ?? '',
    liveGpsEnabled && isTripActive,
  )
  if (result.status !== 'success' || !trip)
    return (
      <TripState
        error={result.status === 'error' ? result.error : undefined}
        reload={result.reload}
      />
    )
  async function arrive(tripId: string) {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      await confirmArrival(tripId)
      result.reload()
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'Não foi possível alterar o status.',
      )
    } finally {
      setSaving(false)
    }
  }
  return (
    <section className={styles.content}>
      <div className={styles.summary}>
        <h1>Viagem #{trip.id.slice(0, 8)}</h1>
        <Badge variant="info">{trip.status}</Badge>
      </div>
      <Card title="Veículo atribuído">
        <p>
          {trip.modelo} · {trip.placa}
        </p>
        <p>{trip.categoria ?? 'Categoria não informada'}</p>
        {trip.data_necessidade && (
          <p>Necessidade: {new Date(trip.data_necessidade).toLocaleString('pt-BR')}</p>
        )}
        {liveGpsEnabled && isTripActive ? (
          <section aria-label="Compartilhamento GPS">
            <h2>Localização da viagem</h2>
            <p className={styles.muted}>
              Compartilhe a localização do aparelho enquanto acompanha esta viagem.
              Mantenha esta tela aberta durante o deslocamento.
            </p>
            {locationSharing.state === 'watching' ? (
              <Button variant="secondary" onClick={locationSharing.stop}>
                Parar compartilhamento
              </Button>
            ) : (
              <Button onClick={locationSharing.start}>Compartilhar localização</Button>
            )}
            <output aria-live="polite">
              {locationSharing.state === 'watching'
                ? locationSharing.lastReportedAt
                  ? `Localização enviada às ${locationSharing.lastReportedAt.toLocaleTimeString('pt-BR')}.`
                  : 'Obtendo localização do aparelho…'
                : 'Compartilhamento desligado.'}
            </output>
            {locationSharing.error && (
              <p role="alert" className={styles.error}>
                {locationSharing.error}
              </p>
            )}
          </section>
        ) : (
          <p className={styles.muted}>
            {!liveGpsEnabled
              ? 'O compartilhamento GPS está desativado nesta versão.'
              : 'O compartilhamento fica disponível durante uma viagem em andamento.'}
          </p>
        )}
      </Card>
      <Card title="Quilometragem">
        <p>
          Inicial:{' '}
          {trip.km_inicial === null ? 'Não registrada' : formatKm(trip.km_inicial)}
        </p>
        <p>
          Final: {trip.km_final === null ? 'Não registrada' : formatKm(trip.km_final)}
        </p>
        {trip.km_final !== null && trip.km_inicial !== null && (
          <p>Percorrido: {formatKm(trip.km_final - trip.km_inicial)}</p>
        )}
      </Card>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      <div className={styles.actions}>
        {trip.status === 'Agendada' && (
          <ButtonLink to={`/viagens/${trip.id}/inicio/identificar`}>
            Identificar veículo
          </ButtonLink>
        )}
        {trip.status === 'Em deslocamento' && (
          <Button isLoading={saving} onClick={() => void arrive(trip.id)}>
            Confirmar chegada
          </Button>
        )}
        {trip.status === 'Em andamento' && (
          <ButtonLink to={`/viagens/${trip.id}/fim/painel`}>Finalizar viagem</ButtonLink>
        )}
        <ButtonLink to="/abastecimento" variant="secondary">
          Abastecer
        </ButtonLink>
        <Button variant="secondary" onClick={result.reload}>
          Atualizar viagem
        </Button>
      </div>
    </section>
  )
}
