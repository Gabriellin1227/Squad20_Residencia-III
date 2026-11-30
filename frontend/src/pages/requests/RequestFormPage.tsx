import { useEffect, useState } from 'react'
import { PageSkeleton } from '@/components/PageSkeleton/PageSkeleton'
import { useNavigate } from 'react-router-dom'
import { Alert } from '@/components/Alert'
import { PageHeader } from '@/components/PageHeader'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useVehicles } from '@/pages/vehicles/hooks/useVehicles'
import { RequestForm } from './components/RequestForm'
import { RouteCard } from './components/RouteCard'
import { BackLink } from '@/components/BackLink/BackLink'
import { REQUEST_FORM_ID, requestFieldId, useRequestForm } from './hooks/useRequestForm'
import { createRequest } from './services/requestService'
import { calculateDrivingRoute } from './services/sergipePlaces'
import type { DrivingRoute, SergipePlace } from './services/sergipePlaces'
import type { GeoPoint } from './utils/routeGeometry'
import type { RequestInput } from './types'
import styles from './RequestFormPage.module.scss'

const PENDING_REQUESTS_PATH = '/viagens/solicitacoes'
// Tempo para o aviso de envio ser lido (e anunciado) antes do redirecionamento.
export const REDIRECT_DELAY_MS = 2000
const EMPTY_ROUTE: GeoPoint[] = []

/** Solicitação de veículo (`/viagens/solicitar`). */
export function RequestFormPage() {
  useDocumentTitle('Solicitar Veículo')
  const navigate = useNavigate()
  const [isSent, setIsSent] = useState(false)
  const [originPlace, setOriginPlace] = useState<SergipePlace | null>(null)
  const [destinationPlace, setDestinationPlace] = useState<SergipePlace | null>(null)
  const [route, setRoute] = useState<DrivingRoute | null>(null)
  const [routeStatus, setRouteStatus] = useState<'idle' | 'loading' | 'ready' | 'error'>(
    'idle',
  )
  const [routeError, setRouteError] = useState<string | null>(null)
  const vehiclesRequest = useVehicles()
  // Só veículos disponíveis podem ser indicados como preferência.
  const vehicles =
    vehiclesRequest.status === 'success'
      ? vehiclesRequest.data.filter((vehicle) => vehicle.status === 'ativo')
      : []

  async function handleSubmit(input: RequestInput) {
    await createRequest(input)
    setIsSent(true)
  }

  const form = useRequestForm(vehicles, handleSubmit)

  useEffect(() => {
    if (!originPlace || !destinationPlace) return

    const controller = new AbortController()

    calculateDrivingRoute(originPlace.point, destinationPlace.point, controller.signal)
      .then((result) => {
        setRoute(result)
        setRouteStatus('ready')
      })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return
        setRouteError(
          cause instanceof Error
            ? cause.message
            : 'Não foi possível calcular esta rota agora.',
        )
        setRouteStatus('error')
      })

    return () => controller.abort()
  }, [originPlace, destinationPlace])

  useEffect(() => {
    if (!isSent) return
    const timer = setTimeout(() => navigate(PENDING_REQUESTS_PATH), REDIRECT_DELAY_MS)
    return () => clearTimeout(timer)
  }, [isSent, navigate])

  if (vehiclesRequest.status === 'loading')
    return <PageSkeleton layout="requestForm" label="Carregando veículos..." />

  return (
    <div className={styles.page}>
      <div className={styles.header}>
        <PageHeader
          title="Solicitar Veículo"
          breadcrumb={<BackLink to="/viagens">Voltar para o Painel de Viagens</BackLink>}
          subtitle="Preencha os dados abaixo para reservar um veículo oficial do setor SVO."
        />
        <p>Envio demonstrativo: este formulário ainda não registra solicitações.</p>
      </div>

      <RouteCard
        className={styles.route}
        formId={REQUEST_FORM_ID}
        originId={requestFieldId('origin')}
        destinationId={requestFieldId('destination')}
        origin={form.values.origin}
        destination={form.values.destination}
        originPlace={originPlace}
        destinationPlace={destinationPlace}
        routePoints={route?.points ?? EMPTY_ROUTE}
        routeSummary={route}
        routeStatus={routeStatus}
        routeError={routeError}
        onOriginChange={(value) => {
          form.setField('origin', value)
          setOriginPlace(null)
          setRoute(null)
          setRouteError(null)
          setRouteStatus('idle')
        }}
        onDestinationChange={(value) => {
          form.setField('destination', value)
          setDestinationPlace(null)
          setRoute(null)
          setRouteError(null)
          setRouteStatus('idle')
        }}
        onOriginSelect={(place) => {
          setOriginPlace(place)
          setRoute(null)
          setRouteError(null)
          setRouteStatus(place && destinationPlace ? 'loading' : 'idle')
        }}
        onDestinationSelect={(place) => {
          setDestinationPlace(place)
          setRoute(null)
          setRouteError(null)
          setRouteStatus(place && originPlace ? 'loading' : 'idle')
        }}
        originError={form.errors.origin}
        destinationError={form.errors.destination}
        isDisabled={form.isSubmitting}
      />

      <RequestForm
        id={REQUEST_FORM_ID}
        className={styles.form}
        form={form}
        vehicles={vehicles}
        vehiclesStatus={vehiclesRequest.status}
        onReloadVehicles={vehiclesRequest.reload}
        notice={
          isSent && (
            <Alert variant="success">
              Solicitação enviada! Aguardando aprovação do gestor.
            </Alert>
          )
        }
      />
    </div>
  )
}
