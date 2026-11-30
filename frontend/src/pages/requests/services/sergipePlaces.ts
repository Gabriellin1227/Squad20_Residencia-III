import type { GeoPoint } from '../utils/routeGeometry'

const PHOTON_API = 'https://photon.komoot.io/api/'
const OSRM_API = 'https://router.project-osrm.org/route/v1/driving'

/** Retângulo envolvente de Sergipe, baseado nos pontos extremos publicados pelo IBGE. */
const SERGIPE_BOUNDS = '-38.245,-11.569,-36.394,-9.515'
const SERGIPE_CENTER = { lat: -10.9472, lon: -37.0731 }
const CACHE_LIMIT = 60

interface PhotonProperties {
  name?: string
  street?: string
  housenumber?: string
  district?: string
  city?: string
  county?: string
  state?: string
  country?: string
  countrycode?: string
}

interface PhotonFeature {
  properties?: PhotonProperties
  geometry?: { coordinates?: [number, number] }
}

interface PhotonResponse {
  features?: PhotonFeature[]
}

export interface SergipePlace {
  id: string
  label: string
  detail: string
  point: GeoPoint
}

export interface DrivingRoute {
  points: GeoPoint[]
  distanceKm: number
  durationMinutes: number
}

const suggestionCache = new Map<string, SergipePlace[]>()

function normalize(value: string | undefined): string {
  return (value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
}

function toPlace(feature: PhotonFeature): SergipePlace | null {
  const properties = feature.properties
  const coordinates = feature.geometry?.coordinates
  if (
    normalize(properties?.state) !== 'sergipe' ||
    properties?.countrycode?.toUpperCase() !== 'BR' ||
    !coordinates ||
    coordinates.length !== 2 ||
    !coordinates.every(Number.isFinite)
  )
    return null

  const [lon, lat] = coordinates
  const street = [properties.street, properties.housenumber].filter(Boolean).join(', ')
  const primary = street
    ? properties.name && properties.name !== properties.street
      ? `${properties.name} — ${street}`
      : street
    : properties.name || properties.city || properties.county
  if (!primary) return null

  const detail = [properties.district, properties.city || properties.county, 'Sergipe']
    .filter((part, index, all) => Boolean(part) && all.indexOf(part) === index)
    .join(', ')

  return {
    id: `${primary}:${lat}:${lon}`,
    label: `${primary}${detail ? `, ${detail}` : ''}`,
    detail,
    point: { lat, lng: lon },
  }
}

export async function searchSergipePlaces(
  query: string,
  signal?: AbortSignal,
): Promise<SergipePlace[]> {
  const term = query.trim()
  if (term.length < 3) return []

  const cacheKey = normalize(term)
  const cached = suggestionCache.get(cacheKey)
  if (cached) return cached

  const url = new URL(PHOTON_API)
  url.searchParams.set('q', term)
  url.searchParams.set('limit', '20')
  url.searchParams.set('countrycode', 'BR')
  url.searchParams.set('bbox', SERGIPE_BOUNDS)
  url.searchParams.set('lat', String(SERGIPE_CENTER.lat))
  url.searchParams.set('lon', String(SERGIPE_CENTER.lon))
  url.searchParams.set('zoom', '7')
  url.searchParams.set('lang', 'default')

  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('Não foi possível buscar endereços agora.')

  const data = (await response.json()) as PhotonResponse
  const places = (data.features ?? [])
    .map(toPlace)
    .filter((place): place is SergipePlace => place !== null)
    .slice(0, 6)

  suggestionCache.set(cacheKey, places)
  if (suggestionCache.size > CACHE_LIMIT) {
    const oldestKey = suggestionCache.keys().next().value
    if (oldestKey) suggestionCache.delete(oldestKey)
  }

  return places
}

interface OsrmRoute {
  distance?: number
  duration?: number
  geometry?: { coordinates?: [number, number][] }
}

interface OsrmResponse {
  code?: string
  routes?: OsrmRoute[]
}

export async function calculateDrivingRoute(
  origin: GeoPoint,
  destination: GeoPoint,
  signal?: AbortSignal,
): Promise<DrivingRoute> {
  const coordinates = `${origin.lng},${origin.lat};${destination.lng},${destination.lat}`
  const url = `${OSRM_API}/${coordinates}?overview=full&geometries=geojson&steps=false`
  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error('Não foi possível calcular esta rota agora.')

  const data = (await response.json()) as OsrmResponse
  const route = data.routes?.[0]
  if (data.code !== 'Ok' || !route?.geometry?.coordinates?.length)
    throw new Error('Não foi encontrada uma rota rodoviária entre os locais.')

  return {
    points: route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng })),
    distanceKm: route.distance ? route.distance / 1000 : 0,
    durationMinutes: route.duration ? Math.max(1, Math.round(route.duration / 60)) : 0,
  }
}
