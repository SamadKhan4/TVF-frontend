import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { queryPath } from '../services/api.js'
import { useResource } from './useResource.js'

export function useTable(path, extra = {}) {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') || ''
  const [filters, setFilters] = useState({})
  const [page, setPage] = useState(1)
  const result = useResource(queryPath(path, { ...extra, ...filters, q, page, limit: 8 }))
  const setQ = (value) => {
    setParams(value ? { q: value } : {}, { replace: true })
    setPage(1)
  }
  const setFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(1)
  }
  return { q, setQ, filters, setFilter, setPage, result }
}
