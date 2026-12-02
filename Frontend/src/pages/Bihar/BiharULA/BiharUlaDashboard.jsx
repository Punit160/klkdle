import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import ReactApexChart from 'react-apexcharts'
import {
  FiActivity,
  FiCheck,
  FiCheckCircle,
  FiDownload,
  FiFileText,
  FiLayers,
  FiMapPin,
  FiPrinter,
  FiRefreshCw,
  FiSun,
  FiX,
  FiXCircle,
} from 'react-icons/fi'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import PageHeaderDate from '@/components/shared/pageHeader/PageHeaderDate'
import Pagination from '@/components/shared/Pagination'
import { pages } from '../../../api/routes'
import {
  countUlaSurveyPhotos,
  fetchUlaReport,
  formatSurveyDateDisplay,
  resolveUlaSecondSurveyorDisplayName,
  resolveUlaSurveyorDisplayName,
  ulaSolarMeterOnFirstVisit,
  ulaVisitsReadyForApproval,
  updateUlaApproval,
} from './ulaHelpers'
import {
  ULA_REPORT_TABS,
  ULA_VISIT_OPTIONS,
  buildDleReportTables,
  classifyUlaVisit,
  downloadTextFile,
  downloadUlaDlePdf,
  filterUlaDashboardRows,
  groupUlaOutcomes,
  reportTableFor,
  slugFilePart,
  summarizeUlaOutcomes,
  summarizeUlaRows,
  surveyDayKey,
  istDayKey,
  istTodayKey,
  adminRejectedUlaSites,
  countUlaVisitEvents,
  ulaRepeatVisitCount,
  ulaVisitCompleteNote,
  splitUlaCurrentAndRejected,
  tableToCsv,
  tableToExcelHtml,
  tablesToCsv,
  tablesToExcelHtml,
  uniqueUlaReportSites,
} from './ulaDashboardReports'
import { userIsAdmin } from '../../../utils/userRoles'
import BiharUlaPayments from './BiharUlaPayments'
import {
  AMC_DOC_APPROVAL,
  getAmcApprovalBadgeClass,
  getAmcApprovalLabel,
} from '../../../utils/amcApproval'
import { getApiErrorMessage } from '../../../utils/apiError'
import '../../../styles/Bihar/bihar-ssl-amc-dashboard.css'
import '../../../styles/bihar-ula.css'
import '../../../styles/ula-dashboard.css'

const PER_PAGE = 12
const LATEST_SITES = 20

const latestSites = (rows) =>
  [...rows].sort((a, b) => Number(b.id) - Number(a.id)).slice(0, LATEST_SITES)

const EMPTY_FILTERS = {
  q: '',
  district: '',
  block: '',
  panchayat: '',
  approval: '',
  visit: '',
  surveyor: '',
  from: '',
  to: '',
}

const mapReportRow = (row) => {
  const visit = classifyUlaVisit({
    ...row,
    solarMeterOnFirst: Boolean(row.solar_meter_on_first_visit) || ulaSolarMeterOnFirstVisit(row),
    inverterCaptured: Boolean(row.inverter_captured) || Boolean(row.inverter_no && (row.inverter_img || row.inverter_img_url)),
    firstVisitComplete: Boolean(row.first_visit_complete),
    secondVisitComplete: Boolean(row.second_visit_complete),
  })
  const secondBy = resolveUlaSecondSurveyorDisplayName(row)
  return {
    id: row.id,
    caNumber: row.ca_no || '',
    caName: row.ca_name || row.beneficiary_name || '',
    contact: row.beneficiary_contact || '',
    district: row.district || '',
    block: row.block || '',
    panchayat: row.panchayat || '',
    village: row.village || '',
    surveyDay: surveyDayKey(row.survey_date || row.created_at),
    surveyDateLabel: formatSurveyDateDisplay(row.survey_date || row.created_at),
    firstWorkDay: istDayKey(row.created_at || row.survey_date),
    secondWorkDay: row.second_visit_at ? istDayKey(row.second_visit_at) : '',
    createdAt: row.created_at || '',
    secondVisitAt: row.second_visit_at || '',
    dleName: row.dle_name || resolveUlaSurveyorDisplayName(row) || '',
    firstBy: resolveUlaSurveyorDisplayName(row),
    secondBy: secondBy === '—' ? '' : secondBy,
    visitKey: visit.key,
    visitLabel: visit.label,
    visitsReady: ulaVisitsReadyForApproval(row),
    approvalStatus: Number(row.approval_status ?? 0),
    approvalRemarks: row.approval_remarks || '',
    approvalBy: row.approval_by || '',
    photos: row.photo_count ?? countUlaSurveyPhotos(row),
    panel1: row.panel_one_no || '',
    panel2: row.panel_two_no || '',
    inverter: row.inverter_no || '',
    latitude: row.latitude || '',
    longitude: row.longitude || '',
  }
}

const uniqueSorted = (values) =>
  [...new Set(values.map((value) => String(value || '').trim()).filter(Boolean))].sort((a, b) =>
    a.localeCompare(b)
  )

const StatButton = ({ icon: Icon, title, value, subtitle, tone = 'primary', active, onClick }) => (
  <button type="button" className={`bihar-amc-stat${active ? ' is-active' : ''}`} onClick={onClick}>
    <div className="bihar-amc-stat-top">
      <div className={`bihar-amc-stat-icon ${tone}`}>
        <Icon size={18} />
      </div>
      <strong>{value?.toLocaleString?.() ?? value ?? '—'}</strong>
    </div>
    <span>{title}</span>
    {subtitle ? <small>{subtitle}</small> : null}
  </button>
)

const PagedTable = ({ items, resetKey = '', children }) => {
  const [page, setPage] = useState(1)
  useEffect(() => {
    setPage(1)
  }, [resetKey])
  const totalPages = Math.max(Math.ceil(items.length / PER_PAGE), 1)
  const current = Math.min(page, totalPages)
  const visible = items.slice((current - 1) * PER_PAGE, current * PER_PAGE)
  return (
    <>
      {children(visible)}
      {items.length > PER_PAGE ? (
        <div className="d-flex justify-content-end p-3 pt-2 ula-dash-no-print">
          <Pagination currentPage={current} totalPages={totalPages} onPageChange={setPage} />
        </div>
      ) : null}
    </>
  )
}

const GroupTable = ({ table }) => {
  if (!table.rows.length) {
    return <div className="bihar-amc-empty">No rows match these filters.</div>
  }
  return (
    <div className="table-responsive">
      <table className="table bihar-amc-table mb-0">
        <thead>
          <tr>
            {table.headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, index) => (
            <tr key={`${row[0]}-${index}`}>
              {row.map((cell, cellIndex) => (
                <td key={`${table.headers[cellIndex]}-${index}`}>{cell === '' || cell == null ? '—' : cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const BiharUlaDashboard = () => {
  const navigate = useNavigate()
  const [rows, setRows] = useState([])
  const [allRows, setAllRows] = useState(null)
  const [allLoading, setAllLoading] = useState(false)
  const [allError, setAllError] = useState('')
  const [reportScope, setReportScope] = useState('mine')
  const [scope, setScope] = useState('mine')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)
  const [report, setReport] = useState('overview')
  const [filters, setFilters] = useState(EMPTY_FILTERS)
  const [page, setPage] = useState(1)
  const [actionId, setActionId] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectRemarks, setRejectRemarks] = useState('')
  const [rejectRemarksError, setRejectRemarksError] = useState('')
  const [todayKind, setTodayKind] = useState('')
  const [downloadDistrict, setDownloadDistrict] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    setAllRows(null)
    setAllError('')
    setReportScope('mine')
    fetchUlaReport()
      .then(({ rows: loaded, scope: loadedScope }) => {
        if (!cancelled) {
          setRows(loaded.map(mapReportRow))
          setScope(loadedScope === 'all' ? 'all' : 'mine')
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setRows([])
          setError(getApiErrorMessage(err, 'Could not load the ULA dashboard.'))
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const isAdmin = userIsAdmin()
  const seesAllSites = isAdmin && scope === 'all'
  const reportSource = useMemo(
    () => (seesAllSites || reportScope === 'mine' ? rows : (allRows || [])),
    [seesAllSites, reportScope, rows, allRows]
  )

  const districtOptions = useMemo(() => uniqueSorted(reportSource.map((row) => row.district)), [reportSource])
  const blockOptions = useMemo(
    () =>
      uniqueSorted(
        reportSource
          .filter((row) => !filters.district || row.district === filters.district)
          .map((row) => row.block)
      ),
    [reportSource, filters.district]
  )
  const panchayatOptions = useMemo(
    () =>
      uniqueSorted(
        reportSource
          .filter((row) => !filters.district || row.district === filters.district)
          .filter((row) => !filters.block || row.block === filters.block)
          .map((row) => row.panchayat)
      ),
    [reportSource, filters.district, filters.block]
  )
  const loadedSplit = useMemo(() => splitUlaCurrentAndRejected(rows), [rows])
  const sourceSplit = useMemo(() => splitUlaCurrentAndRejected(reportSource), [reportSource])
  const dleOptions = useMemo(() => {
    const counts = new Map()
    sourceSplit.current.forEach((row) => {
      const name = String(row.dleName || '').trim() || 'Not assigned'
      counts.set(name, (counts.get(name) || 0) + 1)
    })
    return [...counts.entries()]
      .map(([name, sites]) => ({ name, sites }))
      .sort((a, b) => b.sites - a.sites || a.name.localeCompare(b.name))
  }, [sourceSplit])
  const summaryFilters = useMemo(
    () => (seesAllSites || reportScope === 'mine' ? filters : EMPTY_FILTERS),
    [seesAllSites, reportScope, filters]
  )
  const currentSummaryFilters = useMemo(
    () => (String(summaryFilters.approval) === '2' ? { ...summaryFilters, approval: '' } : summaryFilters),
    [summaryFilters]
  )
  const personalFiltered = useMemo(
    () => filterUlaDashboardRows(loadedSplit.current, currentSummaryFilters),
    [loadedSplit, currentSummaryFilters]
  )
  const visitScope = useMemo(
    () =>
      filterUlaDashboardRows(seesAllSites || reportScope === 'mine' ? rows : reportSource, {
        ...currentSummaryFilters,
        approval: '',
        visit: '',
      }),
    [seesAllSites, reportScope, rows, reportSource, currentSummaryFilters]
  )
  const visitCounts = useMemo(() => countUlaVisitEvents(visitScope), [visitScope])
  const adminRejected = useMemo(() => adminRejectedUlaSites(visitScope), [visitScope])
  const filtered = useMemo(
    () =>
      String(filters.approval) === '2'
        ? filterUlaDashboardRows(adminRejected, { ...filters, approval: '' })
        : filterUlaDashboardRows(sourceSplit.current, filters),
    [sourceSplit, filters, adminRejected]
  )
  const dleReportSites = useMemo(
    () => filterUlaDashboardRows(uniqueUlaReportSites(reportSource), { ...filters, approval: '', visit: '' }),
    [reportSource, filters]
  )
  const outcomeSummary = useMemo(() => summarizeUlaOutcomes(dleReportSites), [dleReportSites])
  const outcomeDistricts = useMemo(
    () => groupUlaOutcomes(dleReportSites, (row) => row.district || 'Not set'),
    [dleReportSites]
  )
  const dleCountRows = useMemo(
    () => groupUlaOutcomes(dleReportSites, (row) => row.dleName || row.firstBy || 'Unknown DLE')
      .map((row) => [row.label, row.completed, row.secondPending, row.rejected]),
    [dleReportSites]
  )
  const summary = useMemo(() => summarizeUlaRows(personalFiltered), [personalFiltered])
  const countReport = report === 'district' || report === 'block' || report === 'panchayat' || report === 'surveyor'
  const table = useMemo(
    () => reportTableFor(report, countReport ? dleReportSites : filtered),
    [report, countReport, dleReportSites, filtered]
  )

  const totalPages = Math.ceil(table.rows.length / PER_PAGE) || 1
  const pagedRows = table.rows.slice((page - 1) * PER_PAGE, page * PER_PAGE)

  const setFilter = (key, value) => {
    setPage(1)
    setFilters((prev) => {
      const next = { ...prev, [key]: value }
      if (key === 'district') {
        next.block = ''
        next.panchayat = ''
      }
      if (key === 'block') next.panchayat = ''
      return next
    })
  }

  const loadAllReport = () => {
    setAllLoading(true)
    setAllError('')
    fetchUlaReport({ scope: 'all' })
      .then(({ rows: loaded }) => setAllRows(loaded.map(mapReportRow)))
      .catch((err) => {
        setAllRows(null)
        setAllError(getApiErrorMessage(err, 'Could not load the all-sites report.'))
      })
      .finally(() => setAllLoading(false))
  }

  const openReportScope = (next) => {
    setReportScope(next)
    setPage(1)
    setFilters(EMPTY_FILTERS)
    if (next === 'all' && allRows == null && !allLoading) loadAllReport()
  }

  const openVisitReport = (visitKey) => {
    if (!seesAllSites) setReportScope('mine')
    setFilter('visit', visitKey)
    setReport('register')
  }

  const openApprovalReport = (status) => {
    if (!seesAllSites) setReportScope('mine')
    setPage(1)
    setFilters((prev) => ({
      ...prev,
      approval: String(status),
      visit: Number(status) === 2 ? '' : prev.visit,
    }))
    setReport(Number(status) === 2 ? 'register' : 'approval')
  }

  const exportDleReport = async (format) => {
    const unique = uniqueUlaReportSites(reportSource)
    const sites = downloadDistrict
      ? unique.filter((row) => row.district === downloadDistrict)
      : unique
    const tables = buildDleReportTables(sites)
    const place = downloadDistrict || 'all-districts'
    const stamp = new Date().toISOString().slice(0, 10)
    const title = `Bihar ULA DLE report — ${downloadDistrict || 'All districts'}`
    const base = `bihar-ula-dle-${slugFilePart(place)}-${stamp}`
    if (format === 'csv') {
      downloadTextFile(`${base}.csv`, tablesToCsv(tables), 'text/csv;charset=utf-8')
      return
    }
    if (format === 'excel') {
      downloadTextFile(`${base}.xls`, tablesToExcelHtml(title, tables), 'application/vnd.ms-excel')
      return
    }
    await downloadUlaDlePdf(title, tables, `${base}.pdf`)
  }

  const exportTable = (format) => {
    const stamp = new Date().toISOString().slice(0, 10)
    const scopePart = seesAllSites || reportScope === 'all' ? 'all' : 'mine'
    const base = `${slugFilePart(table.title)}-${scopePart}-${stamp}`
    if (format === 'csv') {
      downloadTextFile(`${base}.csv`, tableToCsv(table), 'text/csv;charset=utf-8')
      return
    }
    if (format === 'excel') {
      downloadTextFile(`${base}.xls`, tableToExcelHtml(table), 'application/vnd.ms-excel')
      return
    }
    if (format === 'json') {
      const records = table.rows.map((row) =>
        Object.fromEntries(table.headers.map((header, index) => [header, row[index] ?? '']))
      )
      downloadTextFile(
        `${base}.json`,
        JSON.stringify({ title: table.title, count: records.length, records }, null, 2),
        'application/json'
      )
    }
  }

  const patchApproval = (id, status, remarks) => {
    setRows((prev) =>
      prev.map((row) =>
        String(row.id) === String(id)
          ? { ...row, approvalStatus: Number(status), approvalRemarks: remarks || '' }
          : row
      )
    )
  }

  const approveRow = async (row) => {
    if (!row?.visitsReady) return
    if (!window.confirm(`Approve CA ${row.caNumber || row.id}?`)) return
    setActionId(row.id)
    setError('')
    try {
      await updateUlaApproval(row.id, AMC_DOC_APPROVAL.APPROVED)
      patchApproval(row.id, AMC_DOC_APPROVAL.APPROVED, '')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not approve this ULA survey.'))
    } finally {
      setActionId(null)
    }
  }

  const submitReject = async () => {
    const remarks = rejectRemarks.trim()
    if (!remarks) {
      setRejectRemarksError('Remarks are required to reject.')
      return
    }
    if (!rejectTarget?.id) return
    setActionId(rejectTarget.id)
    setRejectRemarksError('')
    try {
      await updateUlaApproval(rejectTarget.id, AMC_DOC_APPROVAL.REJECTED, remarks)
      patchApproval(rejectTarget.id, AMC_DOC_APPROVAL.REJECTED, remarks)
      setRejectTarget(null)
      setRejectRemarks('')
    } catch (err) {
      setRejectRemarksError(getApiErrorMessage(err, 'Could not reject this ULA survey.'))
    } finally {
      setActionId(null)
    }
  }

  const approvalSeries = [summary.pending, summary.approved]
  const viewingAllReport = !seesAllSites && reportScope === 'all'
  const allReportReady = !viewingAllReport || (allRows != null && !allLoading)
  const reportFilterActive = !viewingAllReport

  const completionPct = summary.total
    ? Math.round(((summary.completeFirst + summary.completeSecond) / summary.total) * 100)
    : 0
  const todayKey = istTodayKey()
  const formatWorkTime = (value) => {
    if (!value) return '—'
    const date = new Date(value)
    if (Number.isNaN(date.getTime())) return '—'
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(date)
  }
  const todayWork = loadedSplit.current.flatMap((row) => {
    const items = []
    if (row.firstWorkDay === todayKey) {
      items.push({
        key: `${row.id}-1`,
        row,
        kind: '1st visit',
        by: row.firstBy,
        at: row.createdAt,
      })
    }
    if (row.secondWorkDay === todayKey) {
      items.push({
        key: `${row.id}-2`,
        row,
        kind: '2nd visit',
        by: row.secondBy || row.firstBy,
        at: row.secondVisitAt,
      })
    }
    return items
  }).sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')))
  const todayFirst = todayWork.filter((item) => item.kind === '1st visit')
  const todaySecond = todayWork.filter((item) => item.kind === '2nd visit')
  const visibleToday = todayKind ? todayWork.filter((item) => item.kind === todayKind) : todayWork
  const latestRecent = latestSites(personalFiltered)
  const latestRegister = latestSites(filtered)
  const todayBySurveyor = [...todayWork.reduce((map, item) => {
    const name = item.by || '—'
    const entry = map.get(name) || { name, total: 0, first: 0, second: 0 }
    entry.total += 1
    if (item.kind === '1st visit') entry.first += 1
    else entry.second += 1
    map.set(name, entry)
    return map
  }, new Map()).values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))

  return (
    <div>
      <PageHeader>
        <PageHeaderDate />
      </PageHeader>
      <div className="main-content bihar-amc-dashboard">
        <div className="row g-3">
          <div className="col-12">
            <div className="bihar-amc-hero">
              <div>
                <span className="bihar-amc-hero-badge">Bihar Operations</span>
                <h4>{seesAllSites ? 'ULA Dashboard' : 'Your ULA work'}</h4>
                <p>
                  {seesAllSites
                    ? 'Every ULA site, visit progress, and approval — in one dashboard.'
                    : 'Sites you surveyed on the 1st visit or the 2nd visit.'}
                </p>
              </div>
              <div className="d-flex flex-wrap gap-2 ula-dash-no-print">
                <Link to={pages.bihar.ulaForm} className="btn btn-primary d-inline-flex align-items-center gap-2">
                  <FiSun size={15} /> New 1st visit
                </Link>
                <Link to={pages.bihar.ulaList} className="btn btn-light-brand d-inline-flex align-items-center gap-2">
                  <FiFileText size={15} /> ULA data table
                </Link>
                <button
                  type="button"
                  className="btn btn-light d-inline-flex align-items-center gap-2"
                  onClick={() => setRefreshKey((value) => value + 1)}
                  disabled={loading}
                >
                  <FiRefreshCw size={15} />
                  {loading ? 'Refreshing...' : 'Refresh'}
                </button>
              </div>
            </div>
          </div>

          {loading && (
            <div className="col-12">
              <div className="bihar-amc-section-card">
                <div className="bihar-amc-empty">Loading ULA dashboard...</div>
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="col-12">
              <div className="bihar-amc-section-card">
                <div className="bihar-amc-empty">
                  <p className="text-danger mb-2">{error}</p>
                  <button type="button" className="btn btn-sm btn-primary" onClick={() => setRefreshKey((value) => value + 1)}>
                    Try again
                  </button>
                </div>
              </div>
            </div>
          )}

          {!loading && !error && (
            <>
              <div className="col-12 bihar-amc-section">
                <div className="bihar-amc-section-card">
                  <div className="bihar-amc-section-head">
                    <div className="bihar-amc-section-head-left">
                      <div className="bihar-amc-section-icon amc">
                        <FiActivity size={20} />
                      </div>
                      <div>
                        <h5>Site visits</h5>
                        <p>
                          Each CA is one site. Total visits counts the 1st visit and a finished 2nd visit separately.
                          {filters.surveyor ? ` Showing ${filters.surveyor}. A VLE's sites stay under that DLE.` : ''}
                        </p>
                      </div>
                    </div>
                    <button type="button" className="btn btn-sm btn-light-brand" onClick={() => openVisitReport('')}>
                      View site register
                    </button>
                  </div>
                  <div className="bihar-amc-section-body">
                    <div className="bihar-amc-stat-grid">
                      <StatButton icon={FiLayers} title="Total visits" value={visitCounts.totalVisits} subtitle={`${visitCounts.firstVisits} first, ${visitCounts.secondVisits} second, ${visitCounts.repeatVisits} repeat after rejection on the same CA`} tone="primary" onClick={() => { setFilters((prev) => ({ ...prev, visit: '', approval: '' })); setReport('register'); setPage(1) }} />
                      <StatButton icon={FiSun} title="1st visits" value={summary.firstVisits} subtitle="One per current site" tone="info" onClick={() => openVisitReport('')} />
                      <StatButton icon={FiMapPin} title="2nd visits" value={summary.secondVisits} subtitle="Finished second visits" tone="success" active={reportFilterActive && filters.visit === 'complete_second'} onClick={() => openVisitReport('complete_second')} />
                    </div>
                    <div className="bihar-amc-stat-grid">
                      <StatButton icon={FiCheckCircle} title="Complete sites" value={summary.completeFirst + summary.completeSecond} subtitle="1st and 2nd visit done, or both done on the 1st visit" tone="success" active={reportFilterActive && filters.visit === 'complete_site'} onClick={() => openVisitReport('complete_site')} />
                      <StatButton icon={FiCheckCircle} title="1st visit complete" value={summary.firstComplete} subtitle={`${completionPct}% of sites`} tone="success" active={reportFilterActive && filters.visit === 'first_complete'} onClick={() => openVisitReport('first_complete')} />
                      <StatButton icon={FiMapPin} title="2nd visit pending" value={summary.secondPending} subtitle="1st visit is complete" tone="warning" active={reportFilterActive && filters.visit === 'second_pending'} onClick={() => openVisitReport('second_pending')} />
                      <StatButton icon={FiSun} title="Complete on 1st visit" value={summary.completeFirst} subtitle="Solar meter already captured" tone="info" active={reportFilterActive && filters.visit === 'complete_first'} onClick={() => openVisitReport('complete_first')} />
                      <StatButton icon={FiCheckCircle} title="2nd visit complete" value={summary.completeSecond} subtitle="Both visits finished" tone="success" active={reportFilterActive && filters.visit === 'complete_second'} onClick={() => openVisitReport('complete_second')} />
                    </div>
                    <div className="bihar-amc-stat-grid">
                      <StatButton icon={FiActivity} title="Pending" value={summary.pending} subtitle="Waiting for admin" tone="warning" active={reportFilterActive && filters.approval === '0'} onClick={() => openApprovalReport(0)} />
                      <StatButton icon={FiCheckCircle} title="Approved" value={summary.approved} subtitle="Click to view sites" tone="success" active={reportFilterActive && filters.approval === '1'} onClick={() => openApprovalReport(1)} />
                      <StatButton icon={FiXCircle} title="Rejected" value={adminRejected.length} subtitle="Rejected by admin" tone="danger" active={reportFilterActive && filters.approval === '2'} onClick={() => openApprovalReport(2)} />
                      <StatButton icon={FiLayers} title="Sites" value={summary.total} subtitle={`${summary.districts} districts`} tone="primary" onClick={() => { setFilters(EMPTY_FILTERS); setReport('register'); setPage(1) }} />
                    </div>

                    <div className="bihar-amc-panel mb-3">
                      <div className="bihar-amc-panel-head">
                        <h6>Today&apos;s work</h6>
                        <span className="fs-12 text-muted">{todayWork.length} visit{todayWork.length === 1 ? '' : 's'}</span>
                      </div>
                      <div className="ula-today-stats">
                        <StatButton
                          icon={FiLayers}
                          title="Total visits"
                          value={todayWork.length}
                          subtitle="1st and 2nd visits today"
                          tone="primary"
                          active={!todayKind}
                          onClick={() => setTodayKind('')}
                        />
                        <StatButton
                          icon={FiSun}
                          title="1st visit"
                          value={todayFirst.length}
                          subtitle="Saved today"
                          tone="info"
                          active={todayKind === '1st visit'}
                          onClick={() => setTodayKind('1st visit')}
                        />
                        <StatButton
                          icon={FiMapPin}
                          title="2nd visit"
                          value={todaySecond.length}
                          subtitle="Completed today"
                          tone="success"
                          active={todayKind === '2nd visit'}
                          onClick={() => setTodayKind('2nd visit')}
                        />
                      </div>
                      <PagedTable items={todayBySurveyor} resetKey={`${todayKey}:${todayBySurveyor.length}`}>
                        {(rows) => (
                      <div className="table-responsive mb-3">
                        <table className="table bihar-amc-table mb-0">
                          <thead>
                            <tr>
                              <th>Surveyor</th>
                              <th>Total visits</th>
                              <th>1st visit</th>
                              <th>2nd visit</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.length === 0 ? (
                              <tr>
                                <td colSpan={4}><div className="bihar-amc-empty">No ULA visits today.</div></td>
                              </tr>
                            ) : (
                              rows.map((item) => (
                                <tr key={item.name}>
                                  <td className="fw-semibold">{item.name}</td>
                                  <td>{item.total}</td>
                                  <td>{item.first}</td>
                                  <td>{item.second}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                        )}
                      </PagedTable>
                      <PagedTable items={visibleToday} resetKey={`${todayKind}:${visibleToday.length}`}>
                        {(rows) => (
                      <div className="table-responsive">
                        <table className="table bihar-amc-table mb-0">
                          <thead>
                            <tr>
                              <th>Time</th>
                              <th>Visit</th>
                              <th>CA</th>
                              <th>Location</th>
                              <th>Surveyor</th>
                            </tr>
                          </thead>
                          <tbody>
                            {rows.length === 0 ? (
                              <tr>
                                <td colSpan={5}><div className="bihar-amc-empty">{todayKind ? `No ${todayKind}s today.` : 'No ULA visits today.'}</div></td>
                              </tr>
                            ) : (
                              rows.map((item) => (
                                <tr
                                  key={item.key}
                                  className="ula-clickable-row"
                                  onClick={() => navigate(`${pages.bihar.ulaDetails}?id=${item.row.id}`)}
                                >
                                  <td>{formatWorkTime(item.at)}</td>
                                  <td>{item.kind}</td>
                                  <td>
                                    <div className="fw-semibold">{item.row.caNumber || '—'}</div>
                                    <div className="fs-11 text-muted">{item.row.caName || '—'}</div>
                                  </td>
                                  <td className="fs-12 text-muted">
                                    {[item.row.village, item.row.block, item.row.district].filter(Boolean).join(' / ') || '—'}
                                  </td>
                                  <td>{item.by || '—'}</td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                        )}
                      </PagedTable>
                    </div>

                    <div className="bihar-amc-panel-grid">
                      <div className="bihar-amc-panel">
                        <div className="bihar-amc-panel-head">
                          <h6>Latest sites</h6>
                          <Link to={pages.bihar.ulaList} className="btn btn-link btn-sm p-0 fs-12 fw-semibold">
                            Open full table
                          </Link>
                        </div>
                        <p className="fs-12 text-muted px-3 mb-0">Latest {latestRecent.length} of {personalFiltered.length} sites.</p>
                        <PagedTable items={latestRecent} resetKey={latestRecent.length}>
                          {(rows) => (
                        <div className="table-responsive">
                          <table className="table bihar-amc-table mb-0">
                            <thead>
                              <tr>
                                <th>Date</th>
                                <th>CA</th>
                                <th>Location</th>
                                <th>Status</th>
                              </tr>
                            </thead>
                            <tbody>
                              {rows.length === 0 ? (
                                <tr>
                                  <td colSpan={4}><div className="bihar-amc-empty">No ULA sites yet.</div></td>
                                </tr>
                              ) : (
                                rows.map((row) => (
                                  <tr key={row.id}>
                                    <td>{row.surveyDateLabel}</td>
                                    <td>
                                      <div className="fw-semibold">{row.caNumber || '—'}</div>
                                      <div className="fs-11 text-muted">{row.caName || '—'}</div>
                                      {ulaRepeatVisitCount(row) > 0 ? (
                                        <div className="fs-11 text-warning">Repeat visit {ulaRepeatVisitCount(row)} — rejected, then visited again</div>
                                      ) : null}
                                      {ulaVisitCompleteNote(row) ? (
                                        <div className="fs-11 text-success">{ulaVisitCompleteNote(row)}</div>
                                      ) : null}
                                    </td>
                                    <td className="fs-12 text-muted">{[row.district, row.block, row.panchayat].filter(Boolean).join(' / ') || '—'}</td>
                                    <td>
                                      <span className={`badge ${getAmcApprovalBadgeClass(row.approvalStatus)}`}>
                                        {getAmcApprovalLabel(row.approvalStatus)}
                                      </span>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                          )}
                        </PagedTable>
                      </div>
                      <div className="bihar-amc-panel">
                        <div className="bihar-amc-panel-head">
                          <h6>Approval split</h6>
                        </div>
                        <div className="p-3">
                          {summary.total === 0 ? (
                            <div className="bihar-amc-empty">No ULA data to chart yet.</div>
                          ) : (
                            <ReactApexChart
                              type="donut"
                              height={280}
                              series={approvalSeries}
                              options={{
                                labels: ['Pending', 'Approved'],
                                colors: ['#e49e3d', '#25b865'],
                                legend: { position: 'bottom', fontSize: '12px' },
                                dataLabels: { enabled: true },
                                plotOptions: { pie: { donut: { size: '72%' } } },
                              }}
                            />
                          )}
                        </div>
                        <div className="bihar-amc-footer-stats">
                          <div className="bihar-amc-footer-stat"><span>Pending</span><strong>{summary.pending}</strong></div>
                          <div className="bihar-amc-footer-stat"><span>Approved</span><strong>{summary.approved}</strong></div>
                          <div className="bihar-amc-footer-stat"><span>Rejected</span><strong>{adminRejected.length}</strong></div>
                          <div className="bihar-amc-footer-stat"><span>Sites</span><strong>{summary.total}</strong></div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="col-12 bihar-amc-section">
                <div className="bihar-amc-section-card">
                  <div className="bihar-amc-section-head">
                    <div className="bihar-amc-section-head-left">
                      <div className="bihar-amc-section-icon docs">
                        <FiFileText size={20} />
                      </div>
                      <div>
                        <h5>Reports</h5>
                        <p>
                          {seesAllSites
                            ? 'District, block, surveyor, daily, and site register exports'
                            : viewingAllReport
                              ? 'Every surveyor in your company, the same report an admin sees'
                              : 'Your own visits. Switch to All report for every surveyor.'}
                        </p>
                      </div>
                    </div>
                    <div className="d-flex flex-wrap align-items-center gap-2 ula-dash-no-print">
                      <select
                        value={downloadDistrict}
                        onChange={(event) => setDownloadDistrict(event.target.value)}
                        aria-label="Download district"
                      >
                        <option value="">All districts</option>
                        {districtOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                      </select>
                      <button type="button" className="btn btn-sm btn-light d-inline-flex align-items-center gap-1" onClick={() => exportDleReport('pdf')} disabled={!allReportReady}>
                        <FiDownload size={13} /> PDF
                      </button>
                      <button type="button" className="btn btn-sm btn-light d-inline-flex align-items-center gap-1" onClick={() => exportDleReport('csv')} disabled={!allReportReady}>
                        <FiDownload size={13} /> CSV
                      </button>
                      <button type="button" className="btn btn-sm btn-light d-inline-flex align-items-center gap-1" onClick={() => exportDleReport('excel')} disabled={!allReportReady}>
                        <FiDownload size={13} /> XLS
                      </button>
                      <button type="button" className="btn btn-sm btn-light d-inline-flex align-items-center gap-1" onClick={() => exportTable('csv')} disabled={!allReportReady}>
                        This table
                      </button>
                      <button type="button" className="btn btn-sm btn-light d-inline-flex align-items-center gap-1" onClick={() => window.print()}>
                        <FiPrinter size={13} /> Print
                      </button>
                    </div>
                  </div>
                  <div className="bihar-amc-section-body">
                    {!seesAllSites ? (
                      <div className="ula-dash-tabs ula-dash-no-print">
                        <button type="button" className={reportScope === 'mine' ? 'is-active' : ''} onClick={() => openReportScope('mine')}>
                          My report
                        </button>
                        <button type="button" className={reportScope === 'all' ? 'is-active' : ''} onClick={() => openReportScope('all')}>
                          All report
                        </button>
                      </div>
                    ) : null}

                    {viewingAllReport && allLoading ? (
                      <div className="bihar-amc-empty">Loading all sites...</div>
                    ) : null}
                    {viewingAllReport && allError ? (
                      <div className="bihar-amc-empty">
                        <p className="text-danger mb-2">{allError}</p>
                        <button type="button" className="btn btn-sm btn-primary" onClick={loadAllReport}>
                          Try again
                        </button>
                      </div>
                    ) : null}

                    {allReportReady ? (
                    <>
                    <div className="ula-dash-filters ula-dash-no-print">
                      <input type="search" value={filters.q} placeholder="Search CA, name, village, serial" onChange={(event) => setFilter('q', event.target.value)} />
                      <select value={filters.district} onChange={(event) => setFilter('district', event.target.value)}>
                        <option value="">All districts</option>
                        {districtOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                      </select>
                      <select value={filters.block} onChange={(event) => setFilter('block', event.target.value)}>
                        <option value="">All blocks</option>
                        {blockOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                      </select>
                      <select value={filters.panchayat} onChange={(event) => setFilter('panchayat', event.target.value)}>
                        <option value="">All panchayats</option>
                        {panchayatOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                      </select>
                      <select value={filters.visit} onChange={(event) => setFilter('visit', event.target.value)}>
                        {ULA_VISIT_OPTIONS.map((option) => (
                          <option key={option.value || 'all'} value={option.value}>{option.label}</option>
                        ))}
                      </select>
                      <select value={filters.approval} onChange={(event) => setFilter('approval', event.target.value)}>
                        <option value="">Current sites</option>
                        <option value="0">Pending</option>
                        <option value="1">Approved</option>
                        <option value="2">Rejected</option>
                      </select>
                      {isAdmin || reportScope === 'all' ? (
                        <select value={filters.surveyor} onChange={(event) => setFilter('surveyor', event.target.value)} aria-label="DLE" title="A VLE's sites are counted under their DLE">
                          <option value="">All DLEs</option>
                          {dleOptions.map((item) => (
                            <option key={item.name} value={item.name}>
                              {item.name} — {item.sites} site{item.sites === 1 ? '' : 's'}
                            </option>
                          ))}
                        </select>
                      ) : null}
                      <input type="date" value={filters.from} onChange={(event) => setFilter('from', event.target.value)} aria-label="From date" />
                      <input type="date" value={filters.to} onChange={(event) => setFilter('to', event.target.value)} aria-label="To date" />
                      <button type="button" className="btn btn-sm btn-light" onClick={() => { setFilters(EMPTY_FILTERS); setPage(1) }}>
                        Clear
                      </button>
                    </div>

                    <div className="ula-dash-tabs ula-dash-no-print">
                      {ULA_REPORT_TABS.map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          className={report === tab.id ? 'is-active' : ''}
                          onClick={() => { setReport(tab.id); setPage(1) }}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>

                    {report === 'overview' && (
                      <>
                        <div className="bihar-amc-panel mb-3">
                          <div className="bihar-amc-panel-head">
                            <h6>{seesAllSites || viewingAllReport ? 'Unique survey counts by district' : 'Your unique survey counts'}</h6>
                          </div>
                          <div className="p-2 pb-0">
                            {outcomeDistricts.length ? (
                              <ReactApexChart
                                type="bar"
                                height={340}
                                series={[
                                  { name: 'Completed surveys', data: outcomeDistricts.map((row) => row.completed) },
                                  { name: '2nd visit pending', data: outcomeDistricts.map((row) => row.secondPending) },
                                  { name: 'Rejected surveys', data: outcomeDistricts.map((row) => row.rejected) },
                                ]}
                                options={{
                                  chart: { toolbar: { show: false } },
                                  colors: ['#25b865', '#e49e3d', '#ea4d4d'],
                                  stroke: { width: [0, 0, 0], curve: 'smooth' },
                                  plotOptions: { bar: { borderRadius: 6, columnWidth: '48%' } },
                                  xaxis: {
                                    categories: outcomeDistricts.map((row) => row.label),
                                    labels: { rotate: -35, style: { fontSize: '11px', colors: '#64748b' } },
                                  },
                                  grid: { borderColor: '#eef2f6', strokeDashArray: 4 },
                                  dataLabels: { enabled: false },
                                  legend: { position: 'top', horizontalAlign: 'right', fontSize: '12px' },
                                }}
                              />
                            ) : (
                              <div className="bihar-amc-empty">No district data.</div>
                            )}
                          </div>
                          <div className="bihar-amc-footer-stats">
                            <div className="bihar-amc-footer-stat"><span>Completed</span><strong>{outcomeSummary.completed}</strong></div>
                            <div className="bihar-amc-footer-stat"><span>2nd pending</span><strong>{outcomeSummary.secondPending}</strong></div>
                            <div className="bihar-amc-footer-stat"><span>Rejected</span><strong>{outcomeSummary.rejected}</strong></div>
                            <div className="bihar-amc-footer-stat"><span>Districts</span><strong>{outcomeDistricts.length}</strong></div>
                          </div>
                        </div>

                        <div className="bihar-amc-panel mb-3">
                          <div className="bihar-amc-panel-head">
                            <h6>All districts</h6>
                            <span className="fs-12 text-muted">One count per CA</span>
                          </div>
                          <PagedTable items={outcomeDistricts} resetKey={outcomeDistricts.length}>
                            {(rows) => (
                          <div className="table-responsive">
                            <table className="table bihar-amc-table mb-0">
                              <thead>
                                <tr>
                                  <th>District</th>
                                  <th>Completed surveys</th>
                                  <th>2nd visit pending</th>
                                  <th>Rejected surveys</th>
                                </tr>
                              </thead>
                              <tbody>
                                {rows.length === 0 ? (
                                  <tr><td colSpan={4}><div className="bihar-amc-empty">No districts yet.</div></td></tr>
                                ) : (
                                  rows.map((row) => (
                                    <tr key={row.label}>
                                      <td>
                                        <div className="bihar-amc-district-cell">
                                          <span className="bihar-amc-district-avatar">{row.label.trim().substring(0, 1)}</span>
                                          <span className="fw-semibold">{row.label}</span>
                                        </div>
                                      </td>
                                      <td>{row.completed}</td>
                                      <td>{row.secondPending}</td>
                                      <td>{row.rejected}</td>
                                    </tr>
                                  ))
                                )}
                              </tbody>
                            </table>
                          </div>
                            )}
                          </PagedTable>
                        </div>

                        <div className="bihar-amc-panel">
                          <div className="bihar-amc-panel-head">
                            <h6>DLE counts</h6>
                          </div>
                          <PagedTable items={dleCountRows} resetKey={dleCountRows.length}>
                            {(rows) => (
                              <GroupTable
                                table={{
                                  title: 'DLEs',
                                  headers: ['DLE', 'Completed surveys', '2nd visit pending', 'Rejected surveys'],
                                  rows,
                                }}
                              />
                            )}
                          </PagedTable>
                        </div>
                      </>
                    )}

                    {report !== 'overview' && report !== 'register' && (
                      <div className="bihar-amc-panel">
                        <div className="bihar-amc-panel-head">
                          <h6>{table.title}</h6>
                          <span className="fs-12 text-muted">{table.rows.length} rows</span>
                        </div>
                        <GroupTable table={{ ...table, rows: pagedRows }} />
                      </div>
                    )}

                    {report === 'register' && (
                      <div className="bihar-amc-panel">
                        <div className="bihar-amc-panel-head">
                          <h6>Latest sites</h6>
                          <span className="fs-12 text-muted">
                            Latest {latestRegister.length} of {filtered.length}. The ULA data table has every site.
                          </span>
                        </div>
                        <div className="table-responsive">
                          <table className="table bihar-amc-table mb-0">
                            <thead>
                              <tr>
                                <th>CA</th>
                                <th>Location</th>
                                <th>Visit</th>
                                <th>Surveyors</th>
                                <th>Approval</th>
                                <th className="ula-dash-no-print">View</th>
                                {isAdmin ? <th className="ula-dash-no-print">Actions</th> : null}
                              </tr>
                            </thead>
                            <tbody>
                              {latestRegister.length === 0 ? (
                                <tr>
                                  <td colSpan={isAdmin ? 7 : 6}><div className="bihar-amc-empty">No sites match these filters.</div></td>
                                </tr>
                              ) : (
                                latestRegister.map((row) => (
                                  <tr key={row.id}>
                                    <td>
                                      <div className="fw-semibold">{row.caNumber || '—'}</div>
                                      <div className="fs-11 text-muted">{row.caName || '—'}</div>
                                      {ulaRepeatVisitCount(row) > 0 ? (
                                        <div className="fs-11 text-warning">Repeat visit {ulaRepeatVisitCount(row)} — rejected, then visited again</div>
                                      ) : null}
                                      {ulaVisitCompleteNote(row) ? (
                                        <div className="fs-11 text-success">{ulaVisitCompleteNote(row)}</div>
                                      ) : null}
                                    </td>
                                    <td className="fs-12 text-muted">
                                      {[row.village, row.panchayat, row.block, row.district].filter(Boolean).join(' / ') || '—'}
                                    </td>
                                    <td>{row.visitLabel}</td>
                                    <td>
                                      <div>{row.firstBy || '—'}</div>
                                      <div className="fs-11 text-muted">{row.secondBy ? `2nd: ${row.secondBy}` : '2nd visit not done'}</div>
                                      <div className="fs-11 text-muted">DLE: {row.dleName || 'Not assigned'}</div>
                                    </td>
                                    <td>
                                      <span className={`badge ${getAmcApprovalBadgeClass(row.approvalStatus)}`}>
                                        {getAmcApprovalLabel(row.approvalStatus)}
                                      </span>
                                      {row.approvalRemarks ? <div className="fs-11 text-muted mt-1">{row.approvalRemarks}</div> : null}
                                    </td>
                                    <td className="ula-dash-no-print">
                                      <button type="button" className="btn btn-sm btn-light border d-inline-flex align-items-center gap-1" onClick={() => navigate(`${pages.bihar.ulaDetails}?id=${row.id}`)}>
                                        View
                                      </button>
                                    </td>
                                    {isAdmin ? (
                                      <td className="ula-dash-no-print">
                                        <div className="ula-decision">
                                          {row.approvalStatus === AMC_DOC_APPROVAL.APPROVED ? (
                                            <span className="ula-decision-state ula-decision-state--approved">
                                              Approved
                                            </span>
                                          ) : row.visitsReady ? (
                                            <button
                                              type="button"
                                              className="ula-decision-btn ula-decision-btn--approve"
                                              disabled={actionId === row.id}
                                              onClick={() => approveRow(row)}
                                              title="Approve this finished site"
                                            >
                                              <FiCheck size={13} aria-hidden />
                                              Approve
                                            </button>
                                          ) : null}
                                          {row.approvalStatus === AMC_DOC_APPROVAL.REJECTED ? (
                                            <span className="ula-decision-state ula-decision-state--rejected">
                                              Rejected
                                            </span>
                                          ) : (
                                            <button
                                              type="button"
                                              className="ula-decision-btn ula-decision-btn--reject"
                                              disabled={actionId === row.id}
                                              onClick={() => {
                                                setRejectTarget(row)
                                                setRejectRemarks('')
                                                setRejectRemarksError('')
                                              }}
                                              title="Reject survey"
                                            >
                                              <FiX size={13} aria-hidden />
                                              Reject
                                            </button>
                                          )}
                                        </div>
                                      </td>
                                    ) : null}
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {report !== 'overview' && report !== 'register' && table.rows.length > PER_PAGE && (
                      <div className="d-flex justify-content-end pt-3 ula-dash-no-print">
                        <Pagination currentPage={page} totalPages={totalPages} onPageChange={setPage} />
                      </div>
                    )}
                    </>
                    ) : null}
                  </div>
                </div>
              </div>
              {isAdmin ? (
                <div className="col-12 bihar-amc-section">
                  <BiharUlaPayments />
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>

      {isAdmin && rejectTarget ? (
        <>
          <div className="modal-backdrop fade show" style={{ zIndex: 100000 }} />
          <div className="modal fade show d-block" style={{ zIndex: 100001 }} role="dialog" aria-modal="true">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">Reject ULA survey</h5>
                  <button type="button" className="btn-close" aria-label="Close" onClick={() => setRejectTarget(null)} />
                </div>
                <div className="modal-body">
                  <p className="fs-13 text-muted">
                    CA {rejectTarget.caNumber || rejectTarget.id}
                    {rejectTarget.caName ? ` — ${rejectTarget.caName}` : ''}
                  </p>
                  <label className="form-label" htmlFor="ula-dash-reject">
                    Remarks <span className="text-danger">*</span>
                  </label>
                  <textarea
                    id="ula-dash-reject"
                    className={`form-control${rejectRemarksError ? ' is-invalid' : ''}`}
                    rows={4}
                    value={rejectRemarks}
                    placeholder="Write the reason for rejection"
                    onChange={(event) => {
                      setRejectRemarks(event.target.value)
                      if (rejectRemarksError) setRejectRemarksError('')
                    }}
                  />
                  {rejectRemarksError ? <div className="invalid-feedback d-block">{rejectRemarksError}</div> : null}
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-light" onClick={() => setRejectTarget(null)} disabled={Boolean(actionId)}>
                    Cancel
                  </button>
                  <button type="button" className="btn btn-warning" onClick={submitReject} disabled={Boolean(actionId)}>
                    {actionId ? 'Rejecting…' : 'Reject'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </div>
  )
}

export default BiharUlaDashboard
