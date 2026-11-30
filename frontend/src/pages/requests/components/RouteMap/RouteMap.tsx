import { useEffect, useRef, useState, type ReactNode } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { classNames } from '@/utils/classNames'
import {
  ARACAJU_CENTER,
  DEMO_ROUTE,
  getPointAlongRoute,
  type GeoPoint,
} from '../../utils/routeGeometry'
import './leafletIcons'
import styles from './RouteMap.module.scss'

const OSM_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
const INITIAL_ZOOM = 13
const MAX_ZOOM = 19
/** Folga, em px, entre a rota e a borda do mapa ao enquadrar o trajeto. */
const FIT_PADDING_PX = 32

const CAR_SVG =
  '<svg viewBox="-8 -8 16 16" aria-hidden="true" focusable="false">' +
  '<path d="M-6 2 L-6 -1 L-4 -5 L4 -5 L6 -1 L6 2 Z" fill="currentColor"/>' +
  '<circle cx="-3.5" cy="3" r="1.5" fill="currentColor"/>' +
  '<circle cx="3.5" cy="3" r="1.5" fill="currentColor"/></svg>'

/** `minimal`: rota em contorno azul e pontas discretas, como no Figma da solicitação. */
export type RouteMapVariant = 'detailed' | 'minimal'

export interface RouteMapProps {
  points?: GeoPoint[]
  /** Origem e destino podem ser exibidos antes de o serviço de rotas retornar. */
  origin?: GeoPoint | null
  destination?: GeoPoint | null
  /** Localização atual do veículo; quando informada, o mapa acompanha este ponto. */
  currentPosition?: GeoPoint | null
  /** Texto alternativo do mapa. */
  label: string
  variant?: RouteMapVariant
  /** Fração do trajeto já percorrida (0 a 1). Sem ela, o mapa mostra só a rota. */
  progress?: number | undefined
  /** Selos e cards exibidos por cima do mapa. */
  children?: ReactNode
  className?: string
}

function toLatLng({ lat, lng }: GeoPoint): L.LatLngTuple {
  return [lat, lng]
}

/**
 * Marcador desenhado só com CSS (cores dos tokens). A âncora tem tamanho zero no
 * ponto exato e o conteúdo se centraliza nela, então o tamanho fica todo no SCSS.
 */
function cssIcon(html: string): L.DivIcon {
  return L.divIcon({ className: styles.markerAnchor, iconSize: [0, 0], html })
}

function addMarker(map: L.Map, point: GeoPoint, html: string): L.Marker {
  // O texto alternativo do mapa já descreve a rota; os marcadores são decorativos.
  return L.marker(toLatLng(point), {
    icon: cssIcon(html),
    interactive: false,
    keyboard: false,
  }).addTo(map)
}

/** Mapa real (Leaflet + OpenStreetMap); a altura é definida pelo pai via `className`. */
export function RouteMap({
  points = DEMO_ROUTE,
  origin,
  destination,
  currentPosition,
  label,
  variant = 'detailed',
  progress,
  children,
  className,
}: RouteMapProps) {
  const mapElement = useRef<HTMLElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const currentPositionRef = useRef(currentPosition)
  const progressRef = useRef(progress)
  const vehicleMarker = useRef<L.Marker | null>(null)
  const [loadingTiles, setLoadingTiles] = useState(false)
  const isTracking = progress !== undefined || currentPosition != null
  const isMinimal = variant === 'minimal'

  useEffect(() => {
    currentPositionRef.current = currentPosition
    progressRef.current = progress
  }, [currentPosition, progress])

  useEffect(() => {
    const element = mapElement.current
    if (!element) return

    const initialPosition = currentPositionRef.current
    const initialProgress = progressRef.current
    const initialCenter = initialPosition ?? origin ?? destination ?? ARACAJU_CENTER
    const map = L.map(element, {
      center: toLatLng(initialCenter),
      zoom: initialPosition || origin || destination ? 15 : INITIAL_ZOOM,
      zoomControl: false,
      // Roda do mouse e arrasto de um dedo ficam com a página: o mapa não prende o
      // scroll. No celular ele se move com pinça (dois dedos) e pelos botões de zoom.
      scrollWheelZoom: false,
      dragging: !L.Browser.mobile,
    })
    mapRef.current = map
    L.control
      .zoom({
        position: 'bottomright',
        zoomInTitle: 'Aproximar',
        zoomOutTitle: 'Afastar',
      })
      .addTo(map)
    const tileEvents = {
      loading: () => setLoadingTiles(true),
      load: () => setLoadingTiles(false),
    }
    const tiles = L.tileLayer(OSM_TILE_URL, {
      maxZoom: MAX_ZOOM,
      attribution: OSM_ATTRIBUTION,
    })
      .on(tileEvents)
      .addTo(map)

    const latLngs = points.map(toLatLng)
    const lineOptions = { interactive: false }
    const route =
      latLngs.length > 1
        ? L.polyline(
            latLngs,
            isMinimal
              ? { ...lineOptions, className: styles.routeOutline }
              : {
                  ...lineOptions,
                  className: isTracking ? styles.routeTracking : styles.route,
                },
          ).addTo(map)
        : null
    if (isMinimal && route) {
      // Contorno: traço azul largo com o miolo na cor do fundo por cima.
      L.polyline(latLngs, { ...lineOptions, className: styles.routeOutlineInner }).addTo(
        map,
      )
    }

    const routeOrigin = origin ?? points[0] ?? initialPosition ?? null
    const routeDestination = destination ?? points[points.length - 1] ?? null
    if (!initialPosition && routeOrigin) {
      addMarker(
        map,
        routeOrigin,
        isMinimal
          ? `<span class="${styles.endOutline}"></span>`
          : `<span class="${styles.originMarker}"></span>`,
      )
    }
    if (!initialPosition && routeDestination) {
      addMarker(
        map,
        routeDestination,
        isMinimal
          ? `<span class="${styles.endOutline}"></span>`
          : isTracking
            ? `<span class="${styles.pin}"><span class="${styles.pinCenter}"></span></span>`
            : `<span class="${styles.destinationMarker}"></span>`,
      )
    }
    const initialVehiclePosition =
      initialPosition ??
      (initialProgress === undefined ? null : getPointAlongRoute(points, initialProgress))
    vehicleMarker.current = initialVehiclePosition
      ? addMarker(
          map,
          initialVehiclePosition,
          `<span class="${styles.vehicle}">${CAR_SVG}</span>`,
        )
      : null

    if (route)
      map.fitBounds(route.getBounds(), { padding: [FIT_PADDING_PX, FIT_PADDING_PX] })
    else if (routeOrigin && routeDestination)
      map.fitBounds([toLatLng(routeOrigin), toLatLng(routeDestination)], {
        padding: [FIT_PADDING_PX, FIT_PADDING_PX],
      })
    else {
      const focusPoint = initialPosition ?? routeOrigin ?? routeDestination
      if (focusPoint) map.setView(toLatLng(focusPoint), 15)
    }

    // O mapa precisa remedir os blocos quando o container muda de tamanho (giro do
    // celular, menu lateral abrindo, janela redimensionada).
    const handleResize = () => map.invalidateSize()
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(handleResize)
    if (observer) observer.observe(element)
    else window.addEventListener('resize', handleResize)

    return () => {
      if (observer) observer.disconnect()
      else window.removeEventListener('resize', handleResize)
      vehicleMarker.current = null
      mapRef.current = null
      tiles.off(tileEvents)
      map.remove()
    }
  }, [destination, isMinimal, isTracking, origin, points])

  // Roda depois do efeito acima (mesma ordem de declaração), então o marcador do
  // veículo já existe; mover o veículo não recria o mapa.
  useEffect(() => {
    const nextPosition =
      currentPosition ??
      (progress === undefined ? null : getPointAlongRoute(points, progress))
    if (!nextPosition) return
    vehicleMarker.current?.setLatLng(toLatLng(nextPosition))
    if (currentPosition && progress === undefined)
      mapRef.current?.panTo(toLatLng(currentPosition), { animate: false })
  }, [currentPosition, progress, points])

  return (
    <div className={classNames(styles.map, isMinimal && styles.minimal, className)}>
      <section ref={mapElement} className={styles.canvas} aria-label={label} />
      {loadingTiles && <output className={styles.loading}>Carregando mapa…</output>}
      {children}
    </div>
  )
}
