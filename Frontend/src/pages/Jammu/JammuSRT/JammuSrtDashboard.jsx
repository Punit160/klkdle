import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FiCheckCircle, FiDownload, FiRefreshCw, FiXCircle } from 'react-icons/fi'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { AMC_DOC_APPROVAL, getAmcApprovalLabel } from '../../../utils/amcApproval'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userSeesAllPortalData } from '../../../utils/userRoles'
import { downloadSrtCsv, formatSrtDate, srtSiteType } from './jammuSrtShared'
import '../../../styles/Bihar/bihar-ssl-amc-dashboard.css'
import '../../../styles/jammu-srt.css'

const EMPTY = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  installed: 0,
  added: 0,
  by_district: [],
  by_surveyor: [],
  by_state: [],
  by_department: [],
  recent: [],
  rows: [],
}

const CountTable = ({ title, rows }) => (
  <div className="card h-100">
    <div className="card-body">
      <h5 className="mb-3">{title}</h5>
      {rows?.length ? (
        <div className="table-responsive">
          <table className="table table-sm mb-0">
            <thead>
              <tr>
                <th>Name</th>
                <th className="text-end">Surveys</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <td>{row.label}</td>
                  <td className="text-end">{row.count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-muted mb-0">No surveys yet.</p>
      )}
    </div>
  </div>
)

const JammuSrtDashboard = () => {
  const navigate = useNavigate()
  const seesAll = userSeesAllPortalData()
  const [report, setReport] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    localApi
      .get(api.jammuSrt.report)
      .then((res) => {
        if (!cancelled) setReport({ ...EMPTY, ...(res?.data?.data || {}) })
      })
      .catch((err) => {
        if (!cancelled) setError(getApiErrorMessage(err, 'Could not load the Jammu SRT report.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [refreshKey])

  const cards = useMemo(
    () => [
      { label: 'Total surveys', value: report.total, filter: '' },
      { label: 'Pending', value: report.pending, filter: String(AMC_DOC_APPROVAL.PENDING) },
      { label: 'Approved', value: report.approved, filter: String(AMC_DOC_APPROVAL.APPROVED) },
      { label: 'Rejected', value: report.rejected, filter: String(AMC_DOC_APPROVAL.REJECTED) },
      { label: 'Installed sites', value: report.installed, filter: 'installed' },
      { label: 'Added sites', value: report.added, filter: 'added' },
    ],
    [report]
  )

  const openList = (filter) => {
    const params = new URLSearchParams()
    if (filter === 'installed' || filter === 'added') params.set('type', filter)
    else if (filter !== '') params.set('approval', filter)
    const query = params.toString()
    navigate(query ? `${pages.jammu.srtList}?${query}` : pages.jammu.srtList)
  }

  const exportCsv = () => {
    const rows = Array.isArray(report.rows) ? report.rows : []
    if (!rows.length) {
      setError('No surveys to export.')
      return
    }
    downloadSrtCsv(
      rows.map((row) => ({
        ...row,
        approval_label: getAmcApprovalLabel(row.approval_status),
      })),
      `Jammu_SRT_Report_${Date.now()}.csv`
    )
  }

  return (
    <>
      <PageHeader>
        <button type="button" className="btn btn-light me-2" onClick={() => setRefreshKey((value) => value + 1)}>
          <FiRefreshCw /> Refresh
        </button>
        <button type="button" className="btn btn-outline-secondary" onClick={exportCsv}>
          <FiDownload /> Export report
        </button>
      </PageHeader>
      <div className="main-content">
        <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap mb-3">
          <div>
            <h4 className="mb-1">Jammu SRT dashboard</h4>
            <p className="text-muted mb-0">
              {seesAll ? 'All Jammu SRT surveys in this portal.' : 'Surveys from your team.'}
              {' '}A new survey of a site is allowed only after the current survey is rejected.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => navigate(pages.jammu.srtList)}>
            Open survey table
          </button>
        </div>
        {error ? <div className="alert alert-danger">{error}</div> : null}
        {loading ? <p>Loading report…</p> : null}
        <div className="bihar-amc-stat-grid mb-3">
          {cards.map((card) => (
            <button key={card.label} type="button" className="bihar-amc-stat" onClick={() => openList(card.filter)}>
              <div className="bihar-amc-stat-top">
                <div className={`bihar-amc-stat-icon ${card.label === 'Approved' ? 'success' : card.label === 'Rejected' ? 'danger' : 'primary'}`}>
                  {card.label === 'Rejected' ? <FiXCircle size={18} /> : <FiCheckCircle size={18} />}
                </div>
                <strong>{Number(card.value || 0).toLocaleString('en-IN')}</strong>
              </div>
              <span>{card.label}</span>
            </button>
          ))}
        </div>
        <div className="row g-3 mb-3">
          <div className="col-lg-6"><CountTable title="By district" rows={report.by_district} /></div>
          <div className="col-lg-6"><CountTable title="By surveyor" rows={report.by_surveyor} /></div>
          <div className="col-lg-6"><CountTable title="By state" rows={report.by_state} /></div>
          <div className="col-lg-6"><CountTable title="By department" rows={report.by_department} /></div>
        </div>
        <div className="card">
          <div className="card-body">
            <h5 className="mb-3">Recent surveys</h5>
            {report.recent?.length ? (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Site</th>
                      <th>District</th>
                      <th>Type</th>
                      <th>Surveyed by</th>
                      <th>Approval</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.recent.map((row) => (
                      <tr key={row.id}>
                        <td>{formatSrtDate(row.created_at)}</td>
                        <td>
                          <strong>{row.site_name}</strong>
                          <div className="text-muted fs-12">{row.site_code || '—'}</div>
                        </td>
                        <td>{row.district || '—'}</td>
                        <td>{srtSiteType(row)}</td>
                        <td>{row.surveyed_by || '—'}</td>
                        <td>{getAmcApprovalLabel(row.approval_status)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => navigate(`${pages.jammu.srtDetails}?id=${row.id}`)}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-muted mb-0">No surveys yet.</p>
            )}
          </div>
        </div>
      </div>
    </>
  )
}

export default JammuSrtDashboard
