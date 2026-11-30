import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { TextField } from '@/components/TextField'
import { classNames } from '@/utils/classNames'
import { searchSergipePlaces } from '../../services/sergipePlaces'
import type { SergipePlace } from '../../services/sergipePlaces'
import styles from './PlaceAutocomplete.module.scss'

const MIN_QUERY_LENGTH = 3
const DEBOUNCE_MS = 400

interface PlaceAutocompleteProps {
  id: string
  form: string
  label: string
  value: string
  className?: string
  placeholder?: string
  disabled?: boolean
  isInvalid?: boolean
  errorMessage?: string
  selected: boolean
  onChange: (value: string) => void
  onSelect: (place: SergipePlace | null) => void
}

export function PlaceAutocomplete({
  id,
  form,
  label,
  value,
  className,
  placeholder,
  disabled = false,
  isInvalid = false,
  errorMessage,
  selected,
  onChange,
  onSelect,
}: PlaceAutocompleteProps) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [places, setPlaces] = useState<SergipePlace[]>([])
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)

  useEffect(() => {
    const query = value.trim()
    if (!open || selected || query.length < MIN_QUERY_LENGTH) return

    const controller = new AbortController()
    const currentRequestId = ++requestId.current
    const timer = window.setTimeout(() => {
      setLoading(true)
      setError(null)
      searchSergipePlaces(query, controller.signal)
        .then((results) => {
          if (requestId.current === currentRequestId) {
            setPlaces(results)
          }
        })
        .catch((cause: unknown) => {
          if (controller.signal.aborted || requestId.current !== currentRequestId) return
          setPlaces([])
          setError(
            cause instanceof Error
              ? cause.message
              : 'Não foi possível buscar endereços agora.',
          )
        })
        .finally(() => {
          if (requestId.current === currentRequestId) setLoading(false)
        })
    }, DEBOUNCE_MS)

    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [open, selected, value])

  function choose(place: SergipePlace) {
    onChange(place.label)
    onSelect(place)
    setPlaces([])
    setOpen(false)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      const firstOption = document.getElementById(`${listId}-0`)
      if (open && places.length > 0 && firstOption) {
        event.preventDefault()
        firstOption.focus()
      }
    } else if (event.key === 'Escape') {
      setOpen(false)
    }
  }

  function handleOptionKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      document
        .getElementById(`${listId}-${Math.min(index + 1, places.length - 1)}`)
        ?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (index === 0) document.getElementById(id)?.focus()
      else document.getElementById(`${listId}-${index - 1}`)?.focus()
    } else if (event.key === 'Escape') {
      setOpen(false)
      document.getElementById(id)?.focus()
    }
  }

  const showList = open && !selected && value.trim().length >= MIN_QUERY_LENGTH

  return (
    <div className={classNames(styles.autocomplete, className)}>
      <TextField
        id={id}
        form={form}
        label={label}
        className={styles.field}
        value={value}
        onChange={(nextValue) => {
          onChange(nextValue)
          onSelect(null)
          setPlaces([])
          setLoading(nextValue.trim().length >= MIN_QUERY_LENGTH)
          setError(null)
          setOpen(true)
        }}
        onFocus={() => {
          setOpen(true)
          setLoading(!selected && value.trim().length >= MIN_QUERY_LENGTH)
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        aria-required="true"
        aria-controls={showList ? listId : undefined}
        disabled={disabled}
        isInvalid={isInvalid}
        errorMessage={errorMessage}
      />

      {showList && (
        <div id={listId} className={styles.suggestions}>
          {loading && (
            <output className={styles.status} aria-live="polite">
              Buscando locais em Sergipe…
            </output>
          )}
          {!loading && error && (
            <output className={styles.status} aria-live="polite">
              {error}
            </output>
          )}
          {!loading && !error && places.length === 0 && (
            <output className={styles.status} aria-live="polite">
              Nenhum local encontrado em Sergipe.
            </output>
          )}
          {places.length > 0 && (
            <ul className={styles.list} aria-label="Sugestões de locais em Sergipe">
              {places.map((place, index) => (
                <li key={place.id}>
                  <button
                    id={`${listId}-${index}`}
                    type="button"
                    className={styles.option}
                    onKeyDown={(event) => handleOptionKeyDown(event, index)}
                    onClick={() => choose(place)}
                  >
                    <span className={styles.optionLabel}>{place.label}</span>
                    {place.detail && (
                      <span className={styles.detail}>{place.detail}</span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className={styles.attribution}>© OpenStreetMap contributors</p>
        </div>
      )}
    </div>
  )
}
