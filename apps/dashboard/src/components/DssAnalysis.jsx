import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, Maximize2, Minimize2, Table2 } from 'lucide-react'
import { DSS_COLOR_STYLE } from '../config/dssColors.js'
import { DSS_THEMES, themeChartColor } from '../config/dssThemes.js'
import { LAND_USE_LABEL, PROPERTY_TYPE_LABEL } from '../config/fieldNames.js'
import { roadWidthLabel } from '../lib/vrindavan.js'
import { remarkColor } from '../config/fieldRemarks.js'
import { DEFAULT_DSS_FILTERS, reconcileDssFilters, updateDssFilter } from '../lib/dssAnalysis.js'
import '../style/DssAnalysis.css'

const STATUS_OPTIONS = [
  ['allotted', 'Allotted'],
  ['vacant', 'Vacant (administrative)'],
  ['other', 'Other status'],
  ['unknown', 'Unknown / blank'],
]

const SOURCE_VALUE_BLANK = '__DSS_SOURCE_BLANK__'
const PAYMENT_STATUS_OPTIONS = [
  ['', 'All payments'],
  ['no-payment', 'Paid 0% — No payment'],
  ['above-0-up-to-25', 'Paid 0% — 25%'],
  ['above-25-up-to-50', 'Paid 25% — 50%'],
  ['above-50-up-to-75', 'Paid 50% — 75%'],
  ['above-75-below-100', 'Paid 75% — Below 100%'],
  ['fully-paid', 'Paid 100% — Fully paid'],
  ['excess-payment', 'Paid >100% — Excess payment'],
  ['unavailable', 'Payment information unavailable'],
  ['custom', 'Custom Range'],
]
const PAYMENT_RANGE_MODES = [
  ['paidPercentage', 'Paid Percentage (%)'],
  ['remainingPercentage', 'Remaining Percentage (%)'],
  ['paidAmount', 'Paid Amount (₹)'],
  ['remainingAmount', 'Remaining Amount (₹)'],
]
const SOURCE_COLUMN_FILTERS = [
  ['sourceBlock', 'Block'],
  ['sourceHousingSegment', 'Housing group (EWS / LIG / MIG / HIG / Group Housing)'],
  ['fieldRemark', 'Field remark (unverified inspection note)'],
  ['hasFieldRemark', 'Plot has a field remark'],
  ['disputeReported', 'Dispute reported (unverified field note)'],
  ['layoutMismatchReported', 'Layout mismatch reported (unverified field note)'],
  ['categoryGroup', 'Category group'],
  ['categoryType', 'Category type'],
  ['finish', 'Finish'],
  ['sourceCategory', 'Category (as typed)'],
  ['sourceCategory1', 'Sub-category (as typed)'],
  ['sourceLandUse', LAND_USE_LABEL],
  ['sourcePropertyCo', 'Property cost'],
]

const FILTER_NAMES = {
  sourcePropertyT: PROPERTY_TYPE_LABEL,
  scheme: 'Scheme',
  sector: 'Sector',
  administrativeStatus: 'Status',
  sourceStatus: 'Status',
  sourceAreaSqM: 'Area',
  fieldRemark: 'Field remark',
  hasFieldRemark: 'Has a field remark',
  disputeReported: 'Dispute reported',
  layoutMismatchReported: 'Layout mismatch reported',
  categoryGroup: 'Category group',
  categoryType: 'Category type',
  finish: 'Finish',
  sourceCategory: 'Category (as typed)',
  sourceCategory1: 'Sub-category (as typed)',
  sourceLandUse: 'Land use',
  sourcePropertyCo: 'Property cost',
  sourceHousingSegment: 'Housing group',
  sourceRoadWidth: 'Road width',
  sourceBlock: 'Block',
  mainCategory: LAND_USE_LABEL,
  propertyForm: 'Property form',
  classificationStatus: 'Classification',
  paymentStatus: 'Payment',
}

// column headings people can read (the CSV keeps the database column names)
const COLUMN_LABELS = {
  'sourceValues.gid': 'Record', 'sourceValues.plot_no_': 'Plot number', 'sourceValues.scheme': 'Scheme', 'sourceValues.sector': 'Sector',
  'sourceValues.property_n': 'Property number', 'sourceValues.uniqueprop': 'Property ID', 'sourceValues.enclavena': 'Enclave',
  'sourceValues.enclavenam': 'Enclave name', 'sourceValues.category': 'Category (as typed)', 'sourceValues.category_1': 'Sub-category (as typed)',
  'sourceValues.landusenam': LAND_USE_LABEL, 'sourceValues.housing_group': 'Housing group', 'sourceValues.field_remark': 'Field remark', 'sourceValues.field_remark_text': 'Field remark (as typed)', 'sourceValues.property_t': PROPERTY_TYPE_LABEL, 'sourceValues.propertyt': 'Registered type',
  'sourceValues.propertyco': 'Property cost', 'sourceValues.paidamount': 'Paid amount', paidPercentage: 'Paid %',
  remainingAmount: 'Remaining amount', remainingPercentage: 'Remaining %', 'sourceValues.status': 'Status',
  'sourceValues.area': 'Recorded area', 'sourceValues.area_sq_m': 'Area (sq. m)', 'sourceValues.plot_area_m2': 'Measured plot area (sq. m)', 'sourceValues.main_road_width_m': 'Main road width (m)',
}

function formatNumber(value, maximumFractionDigits = 1) {
  const number = Number(value)
  return Number.isFinite(number)
    ? number.toLocaleString(undefined, { maximumFractionDigits })
    : '—'
}

function getPathValue(object, path) {
  return path.split('.').reduce((value, key) => value?.[key], object)
}

function formatCellValue(value, key) {
  if (value == null || value === '') return <span className="dss-missing">Not recorded</span>
  if (key === 'sourceAreaSqM') return formatNumber(value, 2)
  if (['propertyCost', 'paidAmount', 'remainingAmount', 'pendingAmount'].includes(key)) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(value)
  }
  if (key === 'paidPercentage' || key === 'remainingPercentage') {
    return `${formatNumber(value, 2)}%`
  }
  return String(value)
}

function PropertyCostFilterSelect({ options, value, disabled, onChange }) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const query = search.trim().toLocaleLowerCase()
  const matchingOptions = query
    ? options.filter(({ value: optionValue, label }) => (
      `${label ?? ''} ${optionValue ?? ''}`.toLocaleLowerCase().includes(query)
    ))
    : options
  const selectedOption = options.find(({ value: optionValue }) => optionValue === value)
  const selectedLabel = selectedOption
    ? `${selectedOption.label} (${formatNumber(selectedOption.count, 0)})`
    : 'All values'

  useEffect(() => {
    if (!open) return undefined
    function closeOnOutsideClick(event) {
      if (!menuRef.current?.contains(event.target)) {
        setOpen(false)
        setSearch('')
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [open])

  function close() {
    setOpen(false)
    setSearch('')
    triggerRef.current?.focus()
  }

  function choose(nextValue) {
    onChange(nextValue)
    close()
  }

  return (
    <div className="dss-propertyco-select" ref={menuRef}>
      <button
        ref={triggerRef}
        className="dss-propertyco-select__trigger"
        type="button"
        aria-label={`Property cost filter: ${selectedLabel}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls="dss-propertyco-options"
        onClick={() => {
          if (open) close()
          else setOpen(true)
        }}
        disabled={disabled}
      >
        <span>{selectedLabel}</span>
        <span aria-hidden="true">{open ? '⌃' : '⌄'}</span>
      </button>
      {open && (
        <div className="dss-propertyco-select__menu">
          <div className="dss-propertyco-select__toolbar">
            <button
              className="dss-propertyco-select__all"
              type="button"
              aria-pressed={value === ''}
              onClick={() => choose('')}
            >
              All values
            </button>
            <input
              className="dss-propertyco-select__search"
              type="search"
              aria-label="Search property cost values"
              placeholder="Search values"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') close()
              }}
              autoFocus
            />
          </div>
          <div
            className="dss-propertyco-select__options"
            id="dss-propertyco-options"
            role="listbox"
            aria-label="Property cost values"
          >
            {matchingOptions.length ? matchingOptions.map(({ value: optionValue, label, count }) => (
              <button
                key={optionValue}
                className="dss-propertyco-select__option"
                type="button"
                role="option"
                aria-selected={value === optionValue}
                onClick={() => choose(optionValue)}
              >
                {label} ({formatNumber(count, 0)})
              </button>
            )) : (
              <p className="dss-propertyco-select__empty" role="status">No matching values.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export function DssExplorer({
  city,
  analyses,
  status,
  error,
  filters,
  filterOptions,
  filterOptionsLoading,
  filterOptionsError,
  onApply,
  onDraftChange,
  onReset,
}) {
  const [draft, setDraft] = useState(filters)
  const lastChanged = useRef('')
  const [expanded, setExpanded] = useState(true)
  const available = city === 'lucknow'
  const currentAnalysis = analyses.find(({ id }) => id === draft.analysisId)
  const availableFilters = new Set(currentAnalysis?.availableFilters ?? [])
  const schemes = filterOptions?.schemes ?? []
  const sectors = filterOptions?.sectors ?? []
  const sourceValues = filterOptions?.sourceValues ?? {}

  useEffect(() => {
    setDraft(filters)
  }, [filters])

  // after a choice, the options shrink to what still exists: choices that no longer exist are dropped
  useEffect(() => {
    if (!filterOptions || filterOptionsLoading) return
    const pruned = reconcileDssFilters(filters, filterOptions, lastChanged.current)
    if (pruned !== filters) { setDraft(pruned); onApply(pruned) }
  }, [filterOptions]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    onDraftChange?.(draft)
  }, [draft, onDraftChange])

  const controlsDisabled = status !== 'ready' || filterOptionsLoading
  const paymentStatusCounts = new Map(
    (filterOptions?.paymentStatuses ?? []).map(({ value, count }) => [value, count]),
  )
  const paymentStatusOptions = PAYMENT_STATUS_OPTIONS.filter(([value]) => (
    !value || value === 'custom' || !Array.isArray(filterOptions?.paymentStatuses) || paymentStatusCounts.has(value)
  ))

  // a choice takes effect immediately (choices below it are cleared); only a custom payment range waits for its numbers
  function changeFilter(key, value) {
    lastChanged.current = key
    const next = updateDssFilter(draft, key, value)
    setDraft(next)
    if (next.paymentStatus !== 'custom') onApply(next)
  }

  function changeAnalysis(analysisId) {
    const next = { ...DEFAULT_DSS_FILTERS, analysisId }
    setDraft(next)
    onApply(next)
  }

  function apply(event) {
    event.preventDefault()
    onApply(draft)
  }

  function reset() {
    setDraft(DEFAULT_DSS_FILTERS)
    onReset()
  }

  return (
    <aside className="dss-explorer" aria-label="DSS Explorer">
      <button
        className="dss-panel-toggle"
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((open) => !open)}
      >
        <span>DSS Explorer</span>
        <span aria-hidden="true">{expanded ? '⌃' : '⌄'}</span>
      </button>
      {!expanded ? null : !available ? (
        <p className="dss-message">DSS data is currently available for Vrindavan Yojana, Lucknow.</p>
      ) : (
        <form className="dss-filters" onSubmit={apply}>
          <label>
            Analysis
            <select
              value={draft.analysisId}
              onChange={(event) => changeAnalysis(event.target.value)}
              disabled={controlsDisabled}
            >
              {analyses.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
            <small>{currentAnalysis?.description}</small>
          </label>
          {availableFilters.has('scheme') && (
            <label>
              Scheme
              <select
                value={draft.scheme}
                onChange={(event) => changeFilter('scheme', event.target.value)}
                disabled={controlsDisabled}
              >
                <option value="">All schemes</option>
                {schemes.map(({ value, label, count }) => (
                  <option key={value} value={value}>{label} ({formatNumber(count, 0)})</option>
                ))}
              </select>
            </label>
          )}
          {availableFilters.has('sector') && (
            <label>
              Sector
              <select
                value={draft.sector}
                onChange={(event) => changeFilter('sector', event.target.value)}
                disabled={controlsDisabled}
              >
                <option value="">All sectors</option>
                {sectors.map(({ value, label, count }) => (
                  <option key={value} value={value}>{label} ({formatNumber(count, 0)})</option>
                ))}
              </select>
            </label>
          )}
          <label>
            {PROPERTY_TYPE_LABEL}
            <select
              value={draft.sourcePropertyT}
              onChange={(event) => changeFilter('sourcePropertyT', event.target.value)}
              disabled={controlsDisabled}
            >
              <option value="">All property types</option>
              {(sourceValues.sourcePropertyT ?? []).map(({ value, label, count }) => (
                <option key={value} value={value}>{label} ({formatNumber(count, 0)})</option>
              ))}
            </select>
          </label>
          {availableFilters.has('sourceRoadWidth') && (
            <label>
              Road width
              <select
                value={draft.sourceRoadWidth}
                onChange={(event) => changeFilter('sourceRoadWidth', event.target.value)}
                disabled={controlsDisabled}
              >
                <option value="">Any road width</option>
                {(sourceValues.sourceRoadWidth ?? []).map(({ value, label, count }) => (
                  <option key={value} value={value}>{label} ({formatNumber(count, 0)})</option>
                ))}
              </select>
              <small className="dss-hint">The widest road within 6 m of the plot, from the roads layer.</small>
            </label>
          )}
          {availableFilters.has('administrativeStatus') && (
            <label>
              Administrative status
              <select
                value={draft.administrativeStatus}
                onChange={(event) => changeFilter('administrativeStatus', event.target.value)}
                disabled={controlsDisabled}
              >
                <option value="">All statuses</option>
                {(filterOptions?.administrativeStatuses ?? STATUS_OPTIONS.map(([key, label]) => ({ key, label, count: null })))
                  .map(({ key, label, count }) => (
                    <option key={key} value={key}>{label}{count == null ? '' : ` (${formatNumber(count, 0)})`}</option>
                  ))}
              </select>
            </label>
          )}
          {availableFilters.has('sourceAreaSqM') && (
            <label>
              Recorded plot area
              <select
                value={draft.sourceAreaSqM}
                onChange={(event) => changeFilter('sourceAreaSqM', event.target.value)}
                disabled={controlsDisabled}
              >
                <option value="">All source area values</option>
                {(filterOptions?.sourceAreaValues ?? []).map(({ value, label, count }) => (
                  <option key={value} value={value}>
                    {value === SOURCE_VALUE_BLANK ? label : `${label} m²`} ({formatNumber(count, 0)})
                  </option>
                ))}
              </select>
            </label>
          )}
          {SOURCE_COLUMN_FILTERS.some(([key]) => availableFilters.has(key)) && (
            <details className="dss-source-filters">
              <summary>More filters</summary>
              <p className="dss-source-filters__note">
                Category group, type and finish come from the new plot-use rules and may differ from the older "{LAND_USE_LABEL}" chart.
              </p>
              {SOURCE_COLUMN_FILTERS.map(([key, column]) => {
                if (!availableFilters.has(key)) return null
                const options = sourceValues[key] ?? []

                return (
                  <div className="dss-source-filter" key={key}>
                    {column}
                    {key === 'sourcePropertyCo' && (
                      <PropertyCostFilterSelect
                        options={options}
                        value={draft[key]}
                        onChange={(value) => changeFilter(key, value)}
                        disabled={controlsDisabled}
                      />
                    )}
                    {key !== 'sourcePropertyCo' && <select
                      aria-label={column}
                      value={draft[key]}
                      onChange={(event) => changeFilter(key, event.target.value)}
                      disabled={controlsDisabled}
                    >
                      <option value="">All values</option>
                      {options.map(({ value, label, count }) => (
                        <option key={value} value={value}>{label} ({formatNumber(count, 0)})</option>
                      ))}
                    </select>}
                  </div>
                )
              })}
            </details>
          )}
          {availableFilters.has('paymentStatus') && (
            <section className="dss-payment-filter" aria-label="Payment filter">
              <label>
                Payment Status (%)
                <select
                  value={draft.paymentStatus}
                  onChange={(event) => changeFilter('paymentStatus', event.target.value)}
                  disabled={controlsDisabled}
                >
                  {paymentStatusOptions.map(([value, label]) => (
                    <option key={value || 'all'} value={value}>
                      {label}{paymentStatusCounts.has(value) ? ` (${formatNumber(paymentStatusCounts.get(value), 0)})` : ''}
                    </option>
                  ))}
                </select>
              </label>
              {draft.paymentStatus === 'custom' && (
                <div className="dss-payment-range">
                  <fieldset>
                    <legend>Filter by</legend>
                    {PAYMENT_RANGE_MODES.map(([value, label]) => (
                      <label key={value}>
                        <input
                          type="radio"
                          name="paymentRangeBy"
                          value={value}
                          checked={draft.paymentRangeBy === value}
                          onChange={(event) => setDraft((current) => ({ ...current, paymentRangeBy: event.target.value }))}
                          disabled={controlsDisabled}
                        />
                        {label}
                      </label>
                    ))}
                  </fieldset>
                  <div className="dss-payment-range__bounds">
                    <label>
                      Minimum
                      <input
                        type="number"
                        step="any"
                        value={draft.paymentRangeMin}
                        onChange={(event) => setDraft((current) => ({ ...current, paymentRangeMin: event.target.value }))}
                        required
                        disabled={controlsDisabled}
                      />
                    </label>
                    <label>
                      Maximum
                      <input
                        type="number"
                        step="any"
                        value={draft.paymentRangeMax}
                        onChange={(event) => setDraft((current) => ({ ...current, paymentRangeMax: event.target.value }))}
                        required
                        disabled={controlsDisabled}
                      />
                    </label>
                  </div>
                  <small>Range limits are inclusive. Based on property cost and paid amount.</small>
                </div>
              )}
            </section>
          )}
          {status === 'loading' && <p className="dss-message" role="status">Loading DSS analysis…</p>}
          {status === 'error' && <p className="dss-message dss-message--error" role="alert">{error}</p>}
          {filterOptionsLoading && <p className="dss-message" role="status">Updating filter options…</p>}
          {filterOptionsError && <p className="dss-message dss-message--error" role="alert">{filterOptionsError}</p>}
          <div className="dss-actions">
            {draft.paymentStatus === 'custom' && <button type="submit" disabled={controlsDisabled}>Apply range</button>}
            <button type="button" className="dss-actions__reset" onClick={reset} disabled={controlsDisabled}>
              Reset
            </button>
          </div>
          
        </form>
      )}
    </aside>
  )
}

export function DssSummary({ result, status, error }) {
  const kpis = result?.kpis
  const metrics = [
    {
      label: 'Properties',
      value: status === 'ready' ? formatNumber(kpis.propertyParcelCount ?? result.counts.spatialFeatureCount, 0) : '—',
      note: status === 'ready' && kpis.publicLandParcelCount
        ? `+ ${formatNumber(kpis.publicLandParcelCount, 0)} public land plots (parks, schools, roads...) shown, not counted`
        : '',
    },
    { label: 'Allotted Properties ', value: status === 'ready' ? formatNumber(kpis.allottedParcelCount, 0) : '—' },
    { label: 'Vacant Spaces ', value: status === 'ready' ? formatNumber(kpis.vacantParcelCount, 0) : '—' },
    {
      label: 'Recorded area (m²)',
      value: status === 'ready' ? formatNumber(kpis.totalArea, 2) : '—',
      note: status === 'ready'
        ? `Entered for ${formatNumber(kpis.areaRecordCount, 0)} of ${formatNumber(kpis.propertyParcelCount ?? kpis.spatialFeatureCount, 0)} properties`
        : '',
    },
    ...(status === 'ready' && kpis.fieldRemarkPlotCount > 0 ? [{ label: 'Field-inspected plots', value: formatNumber(kpis.fieldRemarkPlotCount, 0), note: `${formatNumber(kpis.fieldRemarkDisputePlotCount, 0)} with a dispute reported (unverified field note)` }] : []),
  ]

  return (
    <section className="dss-summary" style={DSS_COLOR_STYLE} aria-label="DSS summary">
      {status === 'error' ? (
        <p className="dss-message dss-message--error" role="alert">{error}</p>
      ) : metrics.map(({ label, value, note }) => (
        <article className="dss-summary__card" key={label}>
          <span>{label}</span>
          <strong>{value}</strong>
          {note && <small>{note}</small>}
        </article>
      ))}
    </section>
  )
}

function chartColor(chartId, group) {
  if (chartId === 'administrativeStatus' || chartId === 'fieldRemarkStatus') return themeChartColor('status', group.label === 'Not recorded' ? '' : group.label)
  if (chartId === 'mainCategory') return themeChartColor('landUse', group.key)
  if (chartId === 'fieldRemark') return remarkColor(group.label)
  return '#6f9fc4'
}

function toggleSelection(filters, selection) {
  return Object.fromEntries(Object.entries(selection).map(([key, value]) => [
    key,
    filters[key] === value ? '' : value,
  ]))
}

function DssChart({ chart, filters, onSelect, disabled }) {
  const groups = chart.groups
  const hasArea = groups.some(({ areaHa }) => areaHa > 0)
  // the same chart read as plots or as land (hectares); the analyses about land open on hectares
  const [pickedMetric, setPickedMetric] = useState(null)
  const metric = hasArea ? (pickedMetric ?? chart.defaultMetric ?? 'count') : 'count'
  const valueOf = (group) => (metric === 'area' ? group.areaHa ?? 0 : group.count)
  const show = (value) => (metric === 'area' ? `${formatNumber(value, 1)} ha` : formatNumber(value, 0))
  const total = groups.reduce((sum, group) => sum + valueOf(group), 0)
  const totalPlots = groups.reduce((sum, group) => sum + group.count, 0)
  const totalHa = groups.reduce((sum, group) => sum + (group.areaHa ?? 0), 0)
  const max = Math.max(1, ...groups.map(valueOf))
  const donutStops = []
  let position = 0
  for (const group of groups) {
    const end = position + (total ? valueOf(group) / total * 100 : 0)
    donutStops.push(`${chartColor(chart.id, group)} ${position}% ${end}%`)
    position = end
  }

  return (
    <section className="dss-chart">
      <div className="dss-chart__head">
        <p className="dss-results__subtitle">{chart.title}</p>
        {hasArea && (
          <span className="dss-chart__metric" role="group" aria-label={`Show ${chart.title} as plots or as area`}>
            <button type="button" aria-pressed={metric === 'count'} onClick={() => setPickedMetric('count')}>Plots</button>
            <button type="button" aria-pressed={metric === 'area'} onClick={() => setPickedMetric('area')}>Area (ha)</button>
          </span>
        )}
      </div>
      {chart.type === 'donut' && total > 0 && (
        <div
          className="dss-donut"
          style={{ background: `conic-gradient(${donutStops.join(', ')})` }}
          role="img"
          aria-label={`${chart.title}, ${formatNumber(totalPlots, 0)} layout records`}
        >
          <div className="dss-donut__center">
            <strong>{metric === 'area' ? formatNumber(totalHa, 1) : formatNumber(totalPlots, 0)}</strong>
            <span>{metric === 'area' ? 'hectares' : 'records'}</span>
          </div>
        </div>
      )}
      <div className="dss-chart__groups">
        {groups.map((group) => {
          const color = chartColor(chart.id, group)
          const selected = Object.entries(group.selection).every(([key, value]) => filters[key] === value)
          const label = group.label === 'Not recorded'
            ? (chart.id === 'administrativeStatus' ? 'Status not recorded' : chart.id === 'block' ? 'Block not recorded' : 'Not recorded')
            : group.label
          return (
            <button
              className={`dss-chart__group${selected ? ' dss-chart__group--selected' : ''}${chart.type === 'donut' ? ' dss-chart__group--donut' : ''}`}
              type="button"
              key={group.key}
              disabled={disabled}
              aria-pressed={selected}
              onClick={() => onSelect(toggleSelection(filters, group.selection))}
              title={`Filter to ${label}`}
            >
              <span className="dss-chart__swatch" style={{ backgroundColor: color }} />
              <span className="dss-chart__label">{label}</span>
              {chart.type !== 'donut' && (
                <span className="dss-chart__bar">
                  <span style={{ width: `${(valueOf(group) / max) * 100}%`, backgroundColor: color }} />
                </span>
              )}
              <strong>{show(valueOf(group))}</strong>
            </button>
          )
        })}
      </div>
      <p className="dss-chart__total">Total {formatNumber(totalPlots, 0)} plots{hasArea ? ` · ${formatNumber(totalHa, 1)} ha` : ''}</p>
    </section>
  )
}

function DssRecords({ rows, status }) {
  const totals = useMemo(() => rows.reduce((result, row) => {
    for (const key of ['allotted', 'vacant', 'other', 'unknown', 'total']) result[key] += row[key]
    return result
  }, { allotted: 0, vacant: 0, other: 0, unknown: 0, total: 0 }), [rows])
  const recordsRef = useRef(null)
  const restoreMinimizedRef = useRef(false)
  const [maximizedBounds, setMaximizedBounds] = useState(null)
  const [isMinimized, setIsMinimized] = useState(false)

  function toggleMaximize() {
    const records = recordsRef.current
    const workspace = records?.closest('.map-workspace')
    if (!records || !workspace) return

    if (maximizedBounds) {
      setMaximizedBounds(null)
      setIsMinimized(restoreMinimizedRef.current)
      return
    }

    const bounds = workspace.getBoundingClientRect()
    restoreMinimizedRef.current = isMinimized
    setMaximizedBounds({
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
    })
    setIsMinimized(false)
  }

  return (
    <section
      ref={recordsRef}
      className={`dss-records${maximizedBounds ? ' dss-records--maximized' : ''}${isMinimized ? ' dss-records--minimized' : ''}`}
      style={maximizedBounds ? {
        left: `${maximizedBounds.left}px`,
        top: `${maximizedBounds.top}px`,
        width: `${maximizedBounds.width}px`,
        height: isMinimized ? 'auto' : `${maximizedBounds.height}px`,
      } : undefined}
    >
      <div className="dss-records__titlebar">
        <h3 className="dss-records__title">Scheme-wise property status</h3>
        <div className="dss-records__controls">
          <button
            className="dss-records__control"
            type="button"
            aria-label={isMinimized ? 'Restore table contents' : 'Minimize table'}
            aria-expanded={!isMinimized}
            title={isMinimized ? 'Restore table contents' : 'Minimize table'}
            onClick={() => setIsMinimized((minimized) => !minimized)}
          >
            {isMinimized ? <ChevronDown aria-hidden="true" /> : <ChevronUp aria-hidden="true" />}
          </button>
          <button
            className="dss-records__control"
            type="button"
            aria-label={maximizedBounds ? 'Restore table size' : 'Maximize table'}
            aria-pressed={Boolean(maximizedBounds)}
            title={maximizedBounds ? 'Restore table size' : 'Maximize table'}
            onClick={toggleMaximize}
          >
            {maximizedBounds ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
          </button>
        </div>
      </div>
      {!isMinimized && (status === 'loading' ? <p className="dss-message">Updating scheme overview…</p> : (
        <div className="dss-records__scroll">
          <table>
            <thead>
              <tr><th>Scheme</th><th>Allotted</th><th>Vacant</th><th>Other</th><th>Not recorded</th><th>Total</th></tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.name}>
                  <td>{row.name}</td>
                  <td data-label="Allotted">{formatNumber(row.allotted, 0)}</td>
                  <td data-label="Vacant">{formatNumber(row.vacant, 0)}</td>
                  <td data-label="Other">{formatNumber(row.other, 0)}</td>
                  <td data-label="Not recorded">{formatNumber(row.unknown, 0)}</td>
                  <td data-label="Total">{formatNumber(row.total, 0)}</td>
                </tr>
              ))}
              {!rows.length && <tr><td className="dss-records__empty" colSpan="6">No layout records match these filters.</td></tr>}
            </tbody>
            {rows.length > 0 && (
              <tfoot>
                <tr>
                  <th>All schemes</th>
                  <th data-label="Allotted">{formatNumber(totals.allotted, 0)}</th>
                  <th data-label="Vacant">{formatNumber(totals.vacant, 0)}</th>
                  <th data-label="Other">{formatNumber(totals.other, 0)}</th>
                  <th data-label="Not recorded">{formatNumber(totals.unknown, 0)}</th>
                  <th data-label="Total">{formatNumber(totals.total, 0)}</th>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      ))}
    </section>
  )
}

function DssCoverage({ coverage }) {
  if (!coverage?.records) return null
  const items = [['Allotment status', coverage.status], ['Property ID', coverage.propertyId], ['Property cost', coverage.cost], ['Payment', coverage.payment]]
  return (
    <section className="dss-chart">
      <p className="dss-results__subtitle">Records linked and recorded so far</p>
      <div className="dss-chart__groups">
        {items.map(([label, count]) => (
          <div className="dss-coverage" key={label}>
            <span>{label}</span>
            <span className="dss-chart__bar"><span style={{ width: `${(count / coverage.records) * 100}%` }} /></span>
            <strong>{formatNumber(count / coverage.records * 100, 0)}%</strong>
          </div>
        ))}
      </div>
    </section>
  )
}

function filterValueLabel(key, value) {
  if (key === 'sourceRoadWidth' && value !== SOURCE_VALUE_BLANK) return roadWidthLabel(value)
  if (value === SOURCE_VALUE_BLANK) return 'Not recorded'
  const theme = key === 'mainCategory' ? 'landUse' : key === 'administrativeStatus' ? 'status' : key === 'paymentStatus' ? 'payment' : null
  return DSS_THEMES[theme]?.classes.find((item) => item.key === value)?.label ?? String(value)
}

// every filter that is currently narrowing the map, including ones set by clicking a chart; each can be removed
export function DssActiveFilters({ filters, onChange, onClear }) {
  const active = Object.entries(filters).filter(([key, value]) =>
    FILTER_NAMES[key] && value !== '' && value != null)
  if (!active.length) return null
  return (
    <div className="dss-chips" aria-label="Active filters">
      {active.map(([key, value]) => (
        <button
          type="button"
          key={key}
          title="Remove this filter"
          onClick={() => onChange({ ...filters, [key]: '' })}
        >
          {FILTER_NAMES[key]}: {filterValueLabel(key, value)} <b aria-hidden="true">×</b>
        </button>
      ))}
      <button type="button" className="dss-chips__clear" onClick={onClear}>Clear all</button>
    </div>
  )
}

export function DssResults({ result, status, error, filters, onChartSelect }) {
  return (
    <aside className="dss-results" style={DSS_COLOR_STYLE} aria-label="Analysis results">
      <h2>Analysis Results</h2>
      {status === 'error' ? (
        <p className="dss-message dss-message--error" role="alert">{error}</p>
      ) : status === 'loading' ? (
        <p className="dss-message" role="status">Updating map, charts and property report…</p>
      ) : result ? (
        <>
          <p className="dss-results__note">
            {formatNumber(result.counts.spatialFeatureCount, 0)} plots in this selection{result.kpis?.publicLandParcelCount ? ` (${formatNumber(result.kpis.publicLandParcelCount, 0)} are public land, not counted below)` : ''}.
          </p>
          {result.charts.map((chart) => (
            <DssChart
              key={chart.id}
              chart={chart}
              filters={filters}
              onSelect={onChartSelect}
              disabled={status !== 'ready'}
            />
          ))}
          <DssCoverage coverage={result.coverage} />
          <p className="dss-results__note">
            Allotted and Vacant are office records; construction status on site is not recorded.
          </p>
          <DssRecords rows={result.schemeSummary} status={status} />
        </>
      ) : (
        <p className="dss-message">No DSS results are available.</p>
      )}
    </aside>
  )
}

export function DssPropertyRecords({
  result,
  status,
  error,
  city,
  onPageChange,
  onRecordSelect,
  selectedId,
}) {
  const [expanded, setExpanded] = useState(true)
  const [pageInput, setPageInput] = useState('')
  const [maximized, setMaximized] = useState(false)
  const records = result?.records
  const columns = result?.analysis?.reportColumns ?? []
  const start = records?.totalRecords ? (records.page - 1) * records.pageSize + 1 : 0
  const end = Math.min(records?.page * records?.pageSize || 0, records?.totalRecords || 0)
  const totalPages = records?.totalPages ?? 0
  const requestedPage = Number(pageInput)
  const canJumpToPage = Number.isSafeInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= totalPages

  useEffect(() => {
    setPageInput(records ? String(records.page) : '')
  }, [records?.page, records?.totalRecords, result?.filters])

  function jumpToPage(event) {
    event.preventDefault()
    if (canJumpToPage && status === 'ready') onPageChange(requestedPage)
  }

  return (
    <section className={`dss-property-records${maximized ? ' dss-property-records--maximized' : ''}`}>
      <div className="dss-property-records__header">
        <button
          className="dss-property-records__toggle"
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((open) => !open)}
        >
          <span>
            <Table2 size={16} aria-hidden="true" /> Property Data
            <small>
              ( {records ? `${formatNumber(records.totalRecords, 0)} records` : '— records'})
            </small>
          </span>
          {expanded ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
        </button>
        <button
          className="dss-records__control dss-property-records__maximize"
          type="button"
          aria-label={maximized ? 'Restore Property Data table' : 'Maximize Property Data table'}
          title={maximized ? 'Restore table' : 'Maximize table'}
          onClick={() => setMaximized((value) => !value)}
        >
          {maximized ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
        </button>
      </div>
      {expanded && (
        city !== 'lucknow' ? (
          <p className="dss-property-records__message">Property records are currently available for Vrindavan Yojana, Lucknow.</p>
        ) : status === 'error' ? (
          <p className="dss-property-records__message dss-property-records__message--error" role="alert">{error}</p>
        ) : status === 'loading' ? (
          <p className="dss-property-records__message" role="status">Loading the selected layout records…</p>
        ) : (
          <>
            <div className="dss-property-records__scroll">
              <table aria-label="DSS property records">
                <thead>
                  <tr>{columns.map(({ key, label }) => (
                    <th key={key}>
                      <span className="dss-property-records__column-heading">
                        {COLUMN_LABELS[key] ?? label}
                        {key === 'paidPercentage' && (
                          <button
                            className="dss-property-records__formula-info"
                            type="button"
                            aria-label="Paid percentage calculation formula"
                            title={'Calculation formula\nPaid Percentage = (Paid Amount / Property Cost) × 100\nRemaining Amount = Property Cost − Paid Amount'}
                          >
                            i
                          </button>
                        )}
                        {key === 'remainingPercentage' && (
                          <button
                            className="dss-property-records__formula-info"
                            type="button"
                            aria-label="Remaining percentage calculation formula"
                            title={'Calculation formula\nRemaining Amount = Property Cost − Paid Amount\nRemaining Percentage = (Remaining Amount / Property Cost) × 100'}
                          >
                            i
                          </button>
                        )}
                      </span>
                    </th>
                  ))}</tr>
                </thead>
                <tbody>
                  {(records?.items ?? []).map((record) => (
                    <tr
                      key={record.gisParcelId}
                      tabIndex={0}
                      aria-selected={selectedId != null && String(selectedId) === String(record.gisParcelId)}
                      onClick={() => onRecordSelect?.(record)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          onRecordSelect?.(record)
                        }
                      }}
                    >
                      {columns.map(({ key }) => (
                        <td key={key} title={String(getPathValue(record, key) ?? 'Not recorded')}>
                          {formatCellValue(getPathValue(record, key), key)}
                        </td>
                      ))}
                    </tr>
                  ))}
                  {!records?.items.length && (
                    <tr><td className="dss-property-records__empty" colSpan={Math.max(1, columns.length)}>No layout records match these filters.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <div className="dss-property-records__pagination">
              <span>
                {records?.totalRecords
                  ? `Showing ${formatNumber(start, 0)}–${formatNumber(end, 0)} of ${formatNumber(records.totalRecords, 0)} layout records`
                  : '0 matching layout records'}
              </span>
              <div>
                <form className="dss-property-records__page-jump" onSubmit={jumpToPage}>
                  <label htmlFor="dss-property-records-page">Page</label>
                  <input
                    id="dss-property-records-page"
                    aria-label="Page number"
                    type="number"
                    min="1"
                    max={totalPages || 1}
                    step="1"
                    required
                    value={pageInput}
                    onChange={(event) => setPageInput(event.target.value)}
                    disabled={status !== 'ready' || totalPages === 0}
                  />
                  <span>of {formatNumber(totalPages, 0)}</span>
                  <button type="submit" disabled={status !== 'ready' || !canJumpToPage}>Go</button>
                </form>
                <button type="button" onClick={() => onPageChange(records.page - 1)} disabled={status !== 'ready' || records.page <= 1}>
                  Previous
                </button>
                <button type="button" onClick={() => onPageChange(records.page + 1)} disabled={status !== 'ready' || records.page >= records.totalPages}>
                  Next
                </button>
              </div>
            </div>
          </>
        )
      )}
    </section>
  )
}
