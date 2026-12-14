/*
| The server side of the client's DataSource (resources/client/ui/data-source.ts): it applies to a
| query the page, sorting, search and filters that a grid sends.
|
|   return paginate(User.query(), request.qs(), {
|     name: { column: 'name', search: true },
|     created: { column: 'created_at', type: 'date' },
|   }, 'name')
|
| Only the listed fields can be sorted or filtered: everything else comes from the browser and is
| rejected.
*/
import BusinessError from '#exceptions/business_error'
import type { LucidModel, ModelQueryBuilderContract } from '@adonisjs/lucid/types/model'

export interface ListField {
  column: string
  type?: 'text' | 'number' | 'date'
  search?: boolean // included in the search box
  values?: Record<string, string> // text shown in the grid -> value stored
}

interface Filter {
  field?: unknown
  operator?: unknown
  value?: unknown
  logic?: unknown
  filters?: unknown
}

const MAX_PAGE_SIZE = 200
const MAX_CONDITIONS = 30

const COMPARISONS: Record<string, string> = {
  eq: '=',
  neq: '<>',
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
}

// Lower case and without accents, the same as the client does
const plain = (sql: string) => `translate(lower(${sql}), 'áéíóúüñ', 'aeiouun')`

const invalid = () => new BusinessError('Consulta no válida')

const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&')

type Query = ModelQueryBuilderContract<LucidModel, any>

function applyCondition(query: Query, field: ListField, operator: string, value: unknown) {
  const { column, type = 'text' } = field

  if (operator === 'isempty' || operator === 'isnotempty') {
    const sign = operator === 'isempty' ? '=' : '<>'
    return query.whereRaw(`coalesce(??::text, '') ${sign} ''`, [column])
  }

  let text = String(value ?? '')
  if (field.values) text = field.values[text] ?? text

  if (type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || !COMPARISONS[operator]) throw invalid()
    return query.whereRaw(`??::date ${COMPARISONS[operator]} ?::date`, [column, text])
  }

  if (type === 'number') {
    if (!Number.isFinite(Number(text)) || !COMPARISONS[operator]) throw invalid()
    return query.whereRaw(`?? ${COMPARISONS[operator]} ?`, [column, Number(text)])
  }

  const patterns: Record<string, string> = {
    contains: `%${escapeLike(text)}%`,
    doesnotcontain: `%${escapeLike(text)}%`,
    startswith: `${escapeLike(text)}%`,
    endswith: `%${escapeLike(text)}`,
  }
  const target = plain(`coalesce(??::text, '')`)

  if (operator in patterns) {
    const like = operator === 'doesnotcontain' ? 'NOT LIKE' : 'LIKE'
    return query.whereRaw(`${target} ${like} ${plain('?')}`, [column, patterns[operator]])
  }
  if (!COMPARISONS[operator]) throw invalid()
  return query.whereRaw(`${target} ${COMPARISONS[operator]} ${plain('?')}`, [column, text])
}

function applyFilters(
  query: Query,
  filters: unknown[],
  logic: 'and' | 'or',
  fields: Record<string, ListField>,
  count: { value: number }
) {
  for (const item of filters as Filter[]) {
    if (!item || typeof item !== 'object' || ++count.value > MAX_CONDITIONS) throw invalid()

    const add = (callback: (group: Query) => void) =>
      logic === 'or' ? query.orWhere(callback) : query.where(callback)

    if (item.filters !== undefined) {
      if (!Array.isArray(item.filters)) throw invalid()
      const inner = item.filters
      if (inner.length) {
        add((group) =>
          applyFilters(group, inner, item.logic === 'or' ? 'or' : 'and', fields, count)
        )
      }
      continue
    }

    const name = String(item.field)
    if (!Object.hasOwn(fields, name)) throw invalid()
    add((group) => applyCondition(group, fields[name], String(item.operator), item.value))
  }
}

function parseFilters(text: unknown): unknown[] {
  if (!text) return []
  try {
    const filters = JSON.parse(String(text))
    if (Array.isArray(filters)) return filters
  } catch {}
  throw invalid()
}

export async function paginate<Model extends LucidModel>(
  query: ModelQueryBuilderContract<Model, InstanceType<Model>>,
  params: Record<string, any>,
  fields: Record<string, ListField>,
  defaultSort: string
) {
  const anyQuery = query as unknown as Query
  const page = Math.max(1, Math.trunc(Number(params.page)) || 1)
  const pageSize = Math.trunc(Number(params.pageSize)) || MAX_PAGE_SIZE
  const perPage = Math.min(Math.max(1, pageSize), MAX_PAGE_SIZE)

  const filters = parseFilters(params.filters)
  anyQuery.where((group) => applyFilters(group as Query, filters, 'and', fields, { value: 0 }))

  const search = String(params.search ?? '').trim()
  const searchable = Object.values(fields).filter((field) => field.search)
  if (search && searchable.length) {
    anyQuery.where((group) => {
      for (const { column } of searchable) {
        group.orWhereRaw(`${plain(`coalesce(??::text, '')`)} LIKE ${plain('?')}`, [
          column,
          `%${escapeLike(search)}%`,
        ])
      }
    })
  }

  const names = String(params.sort || defaultSort).split(',')
  const directions = String(params.dir ?? '').split(',')
  names.forEach((name, index) => {
    if (!Object.hasOwn(fields, name)) throw invalid()
    query.orderBy(fields[name].column, directions[index] === 'desc' ? 'desc' : 'asc')
  })

  const result = await query.orderBy('id').paginate(page, perPage)
  return { rows: result.all() as InstanceType<Model>[], total: result.total }
}
