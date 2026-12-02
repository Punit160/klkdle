import { getAmcApprovalLabel } from '../../../utils/amcApproval'
import { ulaInverterCaptured, ulaSolarMeterOnFirstVisit } from './ulaHelpers'

export const ULA_REPORT_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'district', label: 'District' },
  { id: 'block', label: 'Block' },
  { id: 'panchayat', label: 'Panchayat' },
  { id: 'surveyor', label: 'DLE' },
  { id: 'daily', label: 'Daily' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'approval', label: 'Approval' },
  { id: 'register', label: 'Site register' },
]

export const ULA_VISIT_OPTIONS = [
  { value: '', label: 'All site visits' },
  { value: 'only_first', label: 'Only 1st visit done' },
  { value: 'both_done', label: 'Both visits done' },
]

const GROUP_HEADERS = [
  'Group',
  'Sites',
  '1st visit incomplete',
  '2nd visit pending',
  'Complete on 1st visit',
  '2nd visit complete',
  'Pending approval',
  'Approved',
]

export const surveyDayKey = (value) => {
  if (!value) return ''
  const match = String(value).match(/^(\d{4}-\d{2}-\d{2})/)
  if (match) return match[1]
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Calendar day in India. A stored date (midnight UTC) stays on that date; a real timestamp uses IST. */
export const istDayKey = (value) => {
  if (!value) return ''
  const raw = String(value)
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw
  if (/^\d{4}-\d{2}-\d{2}T00:00:00(?:\.000)?Z$/.test(raw)) return raw.slice(0, 10)
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date)
}

export const istTodayKey = () => istDayKey(new Date())

/** One row per visit day so a 2nd visit done later appears on that day. */
export const expandUlaWorkRows = (rows) => {
  const out = []
  rows.forEach((row) => {
    const firstDay = row.firstWorkDay || row.surveyDay
    out.push({ ...row, surveyDay: firstDay })
    if (row.secondWorkDay && row.secondWorkDay !== firstDay) {
      out.push({
        ...row,
        surveyDay: row.secondWorkDay,
        visitKey: 'complete_second',
        visitLabel: '2nd visit',
        timesRejected: 0,
      })
    }
  })
  return out
}

export const classifyUlaVisit = (row) => {
  const solarFirst = row?.solarMeterOnFirst != null ? Boolean(row.solarMeterOnFirst) : ulaSolarMeterOnFirstVisit(row)
  const inverterDone = row?.inverterCaptured != null ? Boolean(row.inverterCaptured) : ulaInverterCaptured(row)
  const firstDone = Boolean(
    row?.firstVisitComplete ?? row?.first_visit_complete ?? row?.panel_one_img ?? row?.system_img
  )
  const secondDone = Boolean(
    row?.secondVisitComplete ??
      row?.second_visit_complete ??
      (row?.system_img2 && row?.solar_meter_img2)
  )
  if (secondDone) return { key: 'complete_second', label: '2nd visit complete' }
  if (firstDone && solarFirst && inverterDone) return { key: 'complete_first', label: 'Complete on 1st visit' }
  if (firstDone) return { key: 'second_pending', label: '2nd visit pending' }
  return { key: 'incomplete', label: '1st visit incomplete' }
}

const blankBucket = (label) => ({
  label,
  total: 0,
  incomplete: 0,
  secondPending: 0,
  completeFirst: 0,
  completeSecond: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
})

const addRowToBucket = (bucket, row) => {
  bucket.total += 1
  if (row.visitKey === 'incomplete') bucket.incomplete += 1
  else if (row.visitKey === 'second_pending') bucket.secondPending += 1
  else if (row.visitKey === 'complete_first') bucket.completeFirst += 1
  else if (row.visitKey === 'complete_second') bucket.completeSecond += 1

  const status = Number(row.approvalStatus ?? 0)
  if (status === 1) bucket.approved += 1
  else if (status === 2) bucket.rejected += 1
  else bucket.pending += 1
}

export const groupUlaRows = (rows, labelOf) => {
  const map = new Map()
  rows.forEach((row) => {
    const label = String(labelOf(row) || '').trim() || 'Not set'
    if (!map.has(label)) map.set(label, blankBucket(label))
    addRowToBucket(map.get(label), row)
  })
  return [...map.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
}

export const buildSurveyorReport = (rows) => {
  const map = new Map()
  const touch = (name) => {
    const label = String(name || '').trim()
    const key = !label || label === '—' ? 'Unknown' : label
    if (!map.has(key)) {
      map.set(key, {
        label: key,
        firstVisits: 0,
        secondVisits: 0,
        sites: new Set(),
        counted: new Set(),
        timesRejected: 0,
      })
    }
    return map.get(key)
  }

  rows.forEach((row) => {
    const first = touch(row.firstBy)
    first.firstVisits += 1
    first.sites.add(row.id)
    if (!first.counted.has(row.id)) {
      first.counted.add(row.id)
      first.timesRejected += Number(row.timesRejected) || 0
    }
    if (row.secondBy && row.secondBy !== '—') {
      const second = touch(row.secondBy)
      second.secondVisits += 1
      second.sites.add(row.id)
    }
  })

  return [...map.values()]
    .map((row) => ({
      label: row.label,
      firstVisits: row.firstVisits,
      secondVisits: row.secondVisits,
      sites: row.sites.size,
      timesRejected: row.timesRejected,
    }))
    .sort((a, b) => b.sites - a.sites || a.label.localeCompare(b.label))
}

export const filterUlaDashboardRows = (rows, filters) => {
  const query = String(filters.q || '').trim().toLowerCase()
  return rows.filter((row) => {
    if (filters.district && row.district !== filters.district) return false
    if (filters.block && row.block !== filters.block) return false
    if (filters.panchayat && row.panchayat !== filters.panchayat) return false
    const visitGroup = ulaSimpleVisit(row)
    if (filters.approval !== '' && filters.approval != null) {
      if (visitGroup !== 'both_done') return false
      if (Number(row.approvalStatus) !== Number(filters.approval)) return false
    }
    if (filters.visit === 'only_first' && visitGroup !== 'only_first') return false
    else if (filters.visit === 'second_pending' && !ulaSecondVisitIsPending(row)) return false
    else if ((filters.visit === 'both_done' || filters.visit === 'complete_site') && visitGroup !== 'both_done') return false
    else if (filters.visit === 'first_complete' && row.visitKey === 'incomplete') return false
    else if (
      filters.visit &&
      !['only_first', 'second_pending', 'both_done', 'complete_site', 'first_complete'].includes(filters.visit) &&
      row.visitKey !== filters.visit
    ) {
      return false
    }
    if (filters.surveyor) {
      const dle = String(row.dleName || '').trim() || 'Not assigned'
      if (dle !== filters.surveyor) return false
    }
    if (filters.from && (!row.surveyDay || row.surveyDay < filters.from)) return false
    if (filters.to && (!row.surveyDay || row.surveyDay > filters.to)) return false
    if (!query) return true
    const hay = [
      row.caNumber,
      row.caName,
      row.contact,
      row.district,
      row.block,
      row.panchayat,
      row.village,
      row.firstBy,
      row.secondBy,
      row.panel1,
      row.panel2,
      row.inverter,
      row.approvalRemarks,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
    return hay.includes(query)
  })
}

/** How many times this CA was rejected and then visited again. */
export const ulaRepeatVisitCount = (row) => Number(row?.timesRejected) || 0

/** A finished site: 1st and 2nd visit are both done, or both were finished on the 1st visit. */
export const ulaVisitCompleteNote = (row) => {
  if (!row) return ''
  const secondDone = row.visitKey === 'complete_second' || row.secondVisitComplete === true
  const firstDone =
    row.visitKey === 'complete_first' ||
    (row.visitsReady === true && !secondDone) ||
    (row.solarMeterOnFirst === true && row.firstVisitComplete === true && !row.secondVisitPending && !secondDone)
  if (secondDone) return 'Both visits done — 1st and 2nd visit'
  if (firstDone) return 'Both visits done — finished on the 1st visit'
  return ''
}

/** only_first: the 2nd visit is not done. both_done: 1st and 2nd are done, or both were finished on the 1st visit. */
export const ulaSimpleVisit = (row) => (ulaVisitCompleteNote(row) ? 'both_done' : 'only_first')

export const ulaSecondVisitIsPending = (row) =>
  ulaSimpleVisit(row) === 'only_first' && (row?.visitKey === 'second_pending' || row?.secondVisitPending === true)

/** One site per CA. Approval counts are only for sites where both visits are done. */
export const summarizeSimpleUlaVisits = (rows) => {
  const sites = uniqueUlaReportSites(rows)
  const onlyFirst = sites.filter((row) => ulaSimpleVisit(row) === 'only_first')
  const bothDone = sites.filter((row) => ulaSimpleVisit(row) === 'both_done')
  const statusOf = (row) => Number(row.approvalStatus ?? row.approval_status ?? 0)
  return {
    total: sites.length,
    onlyFirst: onlyFirst.length,
    secondPending: onlyFirst.filter((row) => ulaSecondVisitIsPending(row)).length,
    bothDone: bothDone.length,
    approved: bothDone.filter((row) => statusOf(row) === 1).length,
    rejected: bothDone.filter((row) => statusOf(row) === 2).length,
    pending: bothDone.filter((row) => statusOf(row) !== 1 && statusOf(row) !== 2).length,
    sites,
  }
}

/** Every saved visit. A repeat visit is the same CA visited again after admin rejected it, and that extra visit is counted only here. */
export const countUlaVisitEvents = (rows) => {
  let firstVisits = 0
  let secondVisits = 0
  rows.forEach((row) => {
    firstVisits += 1
    const secondDone =
      row?.visitKey === 'complete_second' ||
      row?.secondVisitComplete === true ||
      row?.second_visit_complete === true ||
      Boolean(row?.secondWorkDay) ||
      Boolean(row?.secondVisitAt)
    if (secondDone) secondVisits += 1
  })
  const repeatVisits = splitUlaCurrentAndRejected(rows).current.reduce(
    (sum, row) => sum + ulaRepeatVisitCount(row),
    0
  )
  return { firstVisits, secondVisits, repeatVisits, totalVisits: firstVisits + secondVisits }
}

/** One site per CA that an admin rejected and that has no newer survey. */
export const adminRejectedUlaSites = (rows) =>
  uniqueUlaReportSites(rows).filter((row) => row.outcome === 'rejected')

export const summarizeUlaRows = (rows) => {
  const summary = blankBucket('All sites')
  rows.forEach((row) => addRowToBucket(summary, row))
  summary.withGps = rows.filter((row) => row.latitude && row.longitude).length
  summary.firstVisits = summary.total
  summary.secondVisits = summary.completeSecond
  summary.totalVisits = summary.firstVisits + summary.secondVisits
  summary.firstComplete = summary.secondPending + summary.completeFirst + summary.completeSecond
  summary.districts = new Set(rows.map((row) => row.district).filter(Boolean)).size
  summary.surveyors = new Set(
    rows.flatMap((row) => [row.firstBy, row.secondBy].filter((name) => name && name !== '—'))
  ).size
  return summary
}

const bucketCells = (row) => [
  row.label,
  row.total,
  row.incomplete,
  row.secondPending,
  row.completeFirst,
  row.completeSecond,
  row.pending,
  row.approved,
]

export const ulaCaKey = (row) => String(row?.caNumber || row?.ca_no || '').trim().toLowerCase()

export const isUlaRejectedRow = (row) => Number(row?.approvalStatus ?? row?.approval_status ?? 0) === 2

/** Latest non-rejected survey for each CA, and every rejected survey on its own. */
export const splitUlaCurrentAndRejected = (rows) => {
  const rejected = []
  const currentByCa = new Map()
  const currentWithoutCa = []
  rows.forEach((row) => {
    if (isUlaRejectedRow(row)) {
      rejected.push(row)
      return
    }
    const key = ulaCaKey(row)
    if (!key) {
      currentWithoutCa.push(row)
      return
    }
    const previous = currentByCa.get(key)
    if (!previous || Number(row.id) > Number(previous.id)) currentByCa.set(key, row)
  })
  const rejectionCounts = new Map()
  rejected.forEach((row) => {
    const key = ulaCaKey(row)
    if (!key) return
    rejectionCounts.set(key, (rejectionCounts.get(key) || 0) + 1)
  })
  const current = [...currentByCa.values(), ...currentWithoutCa]
    .map((row) => ({
      ...row,
      timesRejected: rejectionCounts.get(ulaCaKey(row)) || 0,
    }))
    .sort((a, b) => Number(b.id) - Number(a.id))
  return {
    current,
    rejected,
  }
}

const ulaOutcome = (row) => {
  if (row?.outcome) return row.outcome
  if (isUlaRejectedRow(row)) return 'rejected'
  if (row?.visitKey === 'complete_first' || row?.visitKey === 'complete_second') return 'completed'
  if (row?.visitKey === 'second_pending') return 'second_pending'
  return 'other'
}

/** One row per CA. A replaced rejection stays with the current survey. */
export const uniqueUlaReportSites = (rows) => {
  const split = splitUlaCurrentAndRejected(rows)
  const currentKeys = new Set(split.current.map((row) => ulaCaKey(row)).filter(Boolean))
  const sites = split.current.map((row) => ({ ...row, outcome: ulaOutcome(row) }))
  const seenRejected = new Set()
  ;[...split.rejected]
    .sort((a, b) => Number(b.id) - Number(a.id))
    .forEach((row) => {
      const key = ulaCaKey(row)
      if (key && currentKeys.has(key)) return
      const seenKey = key || `id:${row.id}`
      if (seenRejected.has(seenKey)) return
      seenRejected.add(seenKey)
      sites.push({ ...row, outcome: 'rejected' })
    })
  return sites
}

export const summarizeUlaOutcomes = (sites) =>
  sites.reduce(
    (summary, row) => {
      const outcome = ulaOutcome(row)
      if (outcome === 'completed') summary.completed += 1
      else if (outcome === 'second_pending') summary.secondPending += 1
      else if (outcome === 'rejected') summary.rejected += 1
      return summary
    },
    { completed: 0, secondPending: 0, rejected: 0 }
  )

const blankOutcome = (label) => ({
  label,
  completed: 0,
  secondPending: 0,
  rejected: 0,
})

const addOutcome = (bucket, row) => {
  const outcome = ulaOutcome(row)
  if (outcome === 'completed') bucket.completed += 1
  else if (outcome === 'second_pending') bucket.secondPending += 1
  else if (outcome === 'rejected') bucket.rejected += 1
}

export const groupUlaOutcomes = (sites, labelOf) => {
  const map = new Map()
  sites.forEach((row) => {
    if (!['completed', 'second_pending', 'rejected'].includes(ulaOutcome(row))) return
    const label = String(labelOf(row) || '').trim() || 'Not set'
    if (!map.has(label)) map.set(label, blankOutcome(label))
    addOutcome(map.get(label), row)
  })
  return [...map.values()].sort(
    (a, b) => b.completed + b.secondPending + b.rejected - (a.completed + a.secondPending + a.rejected) || a.label.localeCompare(b.label)
  )
}

const outcomeCells = (row) => [row.completed, row.secondPending, row.rejected]

const dleLabel = (row) => String(row.dleName || row.firstBy || '').trim() || 'Unknown DLE'

export const buildDleReportTables = (sites) => {
  const districtRows = groupUlaOutcomes(sites, (row) => `${dleLabel(row)}|||${row.district || 'Not set'}`)
  const blockRows = groupUlaOutcomes(
    sites,
    (row) => `${dleLabel(row)}|||${row.district || 'Not set'}|||${row.block || 'Not set'}`
  )
  const panchayatRows = groupUlaOutcomes(
    sites,
    (row) => `${dleLabel(row)}|||${row.district || 'Not set'}|||${row.block || 'Not set'}|||${row.panchayat || 'Not set'}`
  )
  const totals = summarizeUlaOutcomes(sites)
  const withTotal = (rows) => {
    const body = rows.map((row) => {
      const parts = row.label.split('|||')
      return [...parts, ...outcomeCells(row)]
    })
    if (!body.length) return body
    const pad = body[0].length - 3
    return [...body, [...Array(pad - 1).fill(''), 'Total', totals.completed, totals.secondPending, totals.rejected]]
  }
  return [
    {
      title: 'By district',
      headers: ['DLE', 'District', 'Completed surveys', '2nd visit pending', 'Rejected surveys'],
      rows: withTotal(districtRows),
    },
    {
      title: 'By block',
      headers: ['DLE', 'District', 'Block', 'Completed surveys', '2nd visit pending', 'Rejected surveys'],
      rows: withTotal(blockRows),
    },
    {
      title: 'By panchayat',
      headers: ['DLE', 'District', 'Block', 'Panchayat', 'Completed surveys', '2nd visit pending', 'Rejected surveys'],
      rows: withTotal(panchayatRows),
    },
  ]
}

export const reportTableFor = (reportId, rows) => {
  if (reportId === 'district') {
    const table = buildDleReportTables(rows)[0]
    return { ...table, title: 'DLE report by district' }
  }
  if (reportId === 'block') {
    const table = buildDleReportTables(rows)[1]
    return { ...table, title: 'DLE report by block' }
  }
  if (reportId === 'panchayat') {
    const table = buildDleReportTables(rows)[2]
    return { ...table, title: 'DLE report by panchayat' }
  }
  if (reportId === 'surveyor') {
    const totals = summarizeUlaOutcomes(rows)
    const body = groupUlaOutcomes(rows, dleLabel).map((row) => [row.label, ...outcomeCells(row)])
    return {
      title: 'DLE report',
      headers: ['DLE', 'Completed surveys', '2nd visit pending', 'Rejected surveys'],
      rows: body.length
        ? [...body, ['Total', totals.completed, totals.secondPending, totals.rejected]]
        : [],
    }
  }
  if (reportId === 'daily') {
    return {
      title: 'Daily report',
      headers: GROUP_HEADERS,
      rows: groupUlaRows(expandUlaWorkRows(rows), (row) => row.surveyDay || 'No date')
        .sort((a, b) => String(b.label).localeCompare(String(a.label)))
        .map(bucketCells),
    }
  }
  if (reportId === 'monthly') {
    return {
      title: 'Monthly report',
      headers: GROUP_HEADERS,
      rows: groupUlaRows(expandUlaWorkRows(rows), (row) => (row.surveyDay ? row.surveyDay.slice(0, 7) : 'No date'))
        .sort((a, b) => String(b.label).localeCompare(String(a.label)))
        .map(bucketCells),
    }
  }
  if (reportId === 'approval') {
    return {
      title: 'Approval report',
      headers: ['CA number', 'CA name', 'District', 'Visit', 'Approval', 'Remarks', 'Approved by'],
      rows: [...rows]
        .sort((a, b) => Number(a.approvalStatus) - Number(b.approvalStatus) || String(a.caNumber).localeCompare(String(b.caNumber)))
        .map((row) => [
          row.caNumber,
          row.caName,
          row.district,
          row.visitLabel,
          getAmcApprovalLabel(row.approvalStatus),
          row.approvalRemarks,
          row.approvalBy,
        ]),
    }
  }

  return {
    title: reportId === 'overview' ? 'ULA overview sites' : 'Site register',
    headers: [
      'ID',
      'CA number',
      'CA name',
      'Contact',
      'District',
      'Block',
      'Panchayat',
      'Village',
      'Survey date',
      '1st visit by',
      '2nd visit by',
      'Visit status',
      'Approval',
      'Remarks',
      'Decision by',
      'Photos',
      'Panel 1',
      'Panel 2',
      'Inverter',
      'Latitude',
      'Longitude',
    ],
    rows: rows.map((row) => [
      row.id,
      row.caNumber,
      row.caName,
      row.contact,
      row.district,
      row.block,
      row.panchayat,
      row.village,
      row.surveyDay,
      row.firstBy,
      row.secondBy,
      row.visitLabel,
      getAmcApprovalLabel(row.approvalStatus),
      row.approvalRemarks,
      row.approvalBy,
      row.photos,
      row.panel1,
      row.panel2,
      row.inverter,
      row.latitude,
      row.longitude,
    ]),
  }
}

const escapeCsv = (value) => {
  const text = String(value ?? '')
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`
  return text
}

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

export const tableToCsv = (table) => {
  const lines = [table.headers, ...table.rows].map((row) => row.map(escapeCsv).join(','))
  return `\uFEFF${lines.join('\n')}`
}

export const tableToExcelHtml = (table) => {
  const head = table.headers.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('')
  const body = table.rows
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('')
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><h3>${escapeHtml(table.title)}</h3><table border="1"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></body></html>`
}

export const downloadTextFile = (filename, content, type) => {
  const blob = new Blob([content], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export const tablesToCsv = (tables) => {
  const lines = []
  tables.forEach((table, index) => {
    if (index) lines.push('')
    lines.push(escapeCsv(table.title))
    lines.push(table.headers.map(escapeCsv).join(','))
    table.rows.forEach((row) => lines.push(row.map(escapeCsv).join(',')))
  })
  return `\uFEFF${lines.join('\n')}`
}

export const tablesToExcelHtml = (title, tables) => {
  const sections = tables
    .map((table) => {
      const head = table.headers.map((cell) => `<th>${escapeHtml(cell)}</th>`).join('')
      const body = table.rows
        .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
        .join('')
      return `<h3>${escapeHtml(table.title)}</h3><table border="1"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`
    })
    .join('<br/>')
  return `<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><h2>${escapeHtml(title)}</h2>${sections}</body></html>`
}

export const downloadUlaDlePdf = async (title, tables, filename) => {
  const { default: jsPDF } = await import('jspdf')
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  const margin = 36
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  let y = 42

  const ensureSpace = (needed) => {
    if (y + needed <= pageHeight - 36) return
    doc.addPage()
    y = 42
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.text(title, margin, y)
  y += 18
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.text('Each CA is counted once: completed, 2nd visit pending, or still rejected.', margin, y)
  y += 18

  tables.forEach((table) => {
    const colW = (pageWidth - margin * 2) / table.headers.length
    ensureSpace(40)
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text(table.title, margin, y)
    y += 16
    doc.setFontSize(8)
    table.headers.forEach((header, index) => {
      doc.text(String(header), margin + index * colW + 2, y, { maxWidth: colW - 4 })
    })
    y += 8
    doc.setLineWidth(0.4)
    doc.line(margin, y, pageWidth - margin, y)
    y += 12
    doc.setFont('helvetica', 'normal')
    if (!table.rows.length) {
      doc.text('No surveys in this section.', margin, y)
      y += 20
      return
    }
    table.rows.forEach((row) => {
      ensureSpace(16)
      const isTotal = String(row.find((cell) => String(cell).trim()) || '') === 'Total' || row.includes('Total')
      if (isTotal) doc.setFont('helvetica', 'bold')
      row.forEach((cell, index) => {
        doc.text(String(cell ?? ''), margin + index * colW + 2, y, { maxWidth: colW - 4 })
      })
      if (isTotal) doc.setFont('helvetica', 'normal')
      y += 14
    })
    y += 12
  })

  doc.save(filename)
}

export const slugFilePart = (value) =>
  String(value || 'ula-report')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'ula-report'
