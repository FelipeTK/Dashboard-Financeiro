import { useEffect, useState } from 'react'
import {
  BRAZIL_STATES,
  COUNTRIES,
  countryCodeToName,
  countryNameToCode,
  formatCep,
  listCitiesByUf,
  lookupCep,
  onlyDigits,
} from '../../lib/brazilLocations'
import { FieldLabel, fieldClass } from './FormSection'

export type AddressValue = {
  country: string
  state: string
  city: string
  neighborhood: string
  address: string
  street_number: string
  zip_code: string
}

type AddressFieldsProps = {
  value: AddressValue
  onChange: (next: AddressValue) => void
}

export function AddressFields({ value, onChange }: AddressFieldsProps) {
  const countryCode = countryNameToCode(value.country || 'Brasil')
  const isBrazil = countryCode === 'BR'
  const [cities, setCities] = useState<string[]>([])
  const [loadingCep, setLoadingCep] = useState(false)
  const [loadingCities, setLoadingCities] = useState(false)
  const [cepError, setCepError] = useState<string | null>(null)

  const patch = (partial: Partial<AddressValue>) => onChange({ ...value, ...partial })

  useEffect(() => {
    if (!isBrazil || !value.state) {
      setCities([])
      return
    }
    let cancelled = false
    setLoadingCities(true)
    void listCitiesByUf(value.state)
      .then((list) => {
        if (!cancelled) setCities(list)
      })
      .catch(() => {
        if (!cancelled) setCities([])
      })
      .finally(() => {
        if (!cancelled) setLoadingCities(false)
      })
    return () => {
      cancelled = true
    }
  }, [isBrazil, value.state])

  const onCepBlur = async () => {
    if (!isBrazil) return
    const digits = onlyDigits(value.zip_code)
    if (digits.length !== 8) return
    setLoadingCep(true)
    setCepError(null)
    try {
      const data = await lookupCep(digits)
      if (!data) {
        setCepError('CEP não encontrado.')
        return
      }
      onChange({
        ...value,
        zip_code: formatCep(data.cep || digits),
        country: 'Brasil',
        state: data.uf || value.state,
        city: data.localidade || value.city,
        neighborhood: data.bairro || value.neighborhood,
        address: data.logradouro || value.address,
      })
    } catch (err) {
      setCepError(err instanceof Error ? err.message : 'Falha ao buscar CEP')
    } finally {
      setLoadingCep(false)
    }
  }

  return (
    <>
      <FieldLabel label="CEP">
        <input
          value={value.zip_code}
          onChange={(event) => patch({ zip_code: formatCep(event.target.value) })}
          onBlur={() => void onCepBlur()}
          placeholder="00000-000"
          inputMode="numeric"
          className={fieldClass}
        />
        {loadingCep && <span className="mt-1 block text-[11px] text-fog">Buscando CEP...</span>}
        {cepError && <span className="mt-1 block text-[11px] text-rose-300">{cepError}</span>}
      </FieldLabel>

      <FieldLabel label="País">
        <select
          value={countryCode}
          onChange={(event) => {
            const code = event.target.value
            patch({
              country: countryCodeToName(code),
              ...(code !== 'BR' ? { state: '', city: '' } : {}),
            })
          }}
          className={fieldClass}
        >
          {COUNTRIES.map((item) => (
            <option key={item.code} value={item.code}>
              {item.name}
            </option>
          ))}
        </select>
      </FieldLabel>

      <FieldLabel label="UF">
        {isBrazil ? (
          <select
            value={value.state}
            onChange={(event) =>
              patch({
                state: event.target.value,
                city: '',
              })
            }
            className={fieldClass}
          >
            <option value="">Selecione</option>
            {BRAZIL_STATES.map((item) => (
              <option key={item.uf} value={item.uf}>
                {item.uf} — {item.name}
              </option>
            ))}
          </select>
        ) : (
          <input
            value={value.state}
            onChange={(event) => patch({ state: event.target.value })}
            className={fieldClass}
            placeholder="Estado / região"
          />
        )}
      </FieldLabel>

      <FieldLabel label="Cidade">
        {isBrazil ? (
          <select
            value={value.city}
            onChange={(event) => patch({ city: event.target.value })}
            disabled={!value.state || loadingCities}
            className={fieldClass}
          >
            <option value="">{loadingCities ? 'Carregando...' : 'Selecione'}</option>
            {value.city && !cities.includes(value.city) && (
              <option value={value.city}>{value.city}</option>
            )}
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>
        ) : (
          <input
            value={value.city}
            onChange={(event) => patch({ city: event.target.value })}
            className={fieldClass}
          />
        )}
      </FieldLabel>

      <FieldLabel label="Bairro">
        <input
          value={value.neighborhood}
          onChange={(event) => patch({ neighborhood: event.target.value })}
          className={fieldClass}
        />
      </FieldLabel>
      <FieldLabel label="Endereço">
        <input
          value={value.address}
          onChange={(event) => patch({ address: event.target.value })}
          className={fieldClass}
        />
      </FieldLabel>
      <FieldLabel label="Número">
        <input
          value={value.street_number}
          onChange={(event) => patch({ street_number: event.target.value })}
          className={fieldClass}
        />
      </FieldLabel>
    </>
  )
}
