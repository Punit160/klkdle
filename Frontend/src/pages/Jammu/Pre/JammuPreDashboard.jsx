import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { AMC_DOC_APPROVAL, getAmcApprovalLabel } from '../../../utils/amcApproval'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userSeesAllPortalData } from '../../../utils/userRoles'
import { formatPreDate, stateLabel } from './jammuPreShared'
import '../../../styles/Bihar/bihar-ssl-amc-dashboard.css'

const EMPTY = {
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
  by_district: [],
  by_department: [],
  by_surveyor: [],
  by_state: [],
  recent: [],
}

const CountTable = ({ title, rows }) => (
  <div className="card h-100">
    <div className="card-body">
      <h5 className="mb-3">{title}</h5>
      {rows?.length ? (
        <table className="table table-sm mb-0">
          <thead><tr><th>Name</th><th className="text-end">Surveys</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}><td>{row.label}</td><td className="text-end">{row.count}</td></tr>
            ))}
          </tbody>
        </table>
      ) : <p className="text-muted mb-0">No surveys yet.</p>}
    </div>
  </div>
)

const JammuPreDashboard = () => {
  const navigate = useNavigate()
  const seesAll = userSeesAllPortalData()
  const [report, setReport] = useState(EMPTY)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    localApi
      .get(api.jammuPre.report)
      .then((res) => {
        if (!cancelled) setReport({ ...EMPTY, ...(res?.data?.data || {}) })
      })
      .catch((err) => {
        if (!cancelled) setError(getApiErrorMessage(err, 'Could not load the pre survey report.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const cards = [
    { label: 'Total', value: report.total, approval: '' },
    { label: 'Pending', value: report.pending, approval: String(AMC_DOC_APPROVAL.PENDING) },
    { label: 'Approved', value: report.approved, approval: String(AMC_DOC_APPROVAL.APPROVED) },
    { label: 'Rejected', value: report.rejected, approval: String(AMC_DOC_APPROVAL.REJECTED) },
  ]

  return (
    <>
      <PageHeader />
      <div className="main-content">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <div>
            <h4 className="mb-1">J&K SRT Pre Survey</h4>
            <p className="text-muted mb-0">{seesAll ? 'Every building survey in your company.' : 'Your building surveys.'}</p>
          </div>
          <button type="button" className="btn btn-primary" onClick={() => navigate(pages.jammu.preList)}>Open table</button>
        </div>
        {error ? <div className="alert alert-warning">{error}</div> : null}
        {loading ? <p className="text-muted">Loading report…</p> : null}
        <div className="row g-3 mb-3">
          {cards.map((card) => (
            <div className="col-6 col-lg-3" key={card.label}>
              <button
                type="button"
                className="card w-100 text-start border-0"
                onClick={() => navigate(`${pages.jammu.preList}${card.approval ? `?approval=${card.approval}` : ''}`)}
              >
                <div className="card-body">
                  <div className="text-muted fs-12">{card.label}</div>
                  <div className="fs-3 fw-bold">{card.value}</div>
                </div>
              </button>
            </div>
          ))}
        </div>
        <div className="row g-3 mb-3">
          <div className="col-lg-6"><CountTable title="By district" rows={report.by_district} /></div>
          <div className="col-lg-6"><CountTable title="By department" rows={report.by_department} /></div>
          <div className="col-lg-6"><CountTable title="By surveyor" rows={report.by_surveyor} /></div>
          <div className="col-lg-6"><CountTable title="By state" rows={report.by_state} /></div>
        </div>
        <div className="card">
          <div className="card-body">
            <h5 className="mb-3">Recent surveys</h5>
            <div className="table-responsive">
              <table className="table align-middle mb-0">
                <thead>
                  <tr><th>Building</th><th>State</th><th>District</th><th>Date</th><th>Approval</th></tr>
                </thead>
                <tbody>
                  {report.recent?.length ? report.recent.map((row) => (
                    <tr key={row.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`${pages.jammu.preDetails}?id=${row.id}`)}>
                      <td>{row.building_name}</td>
                      <td>{stateLabel(row.state)}</td>
                      <td>{row.district}</td>
                      <td>{formatPreDate(row.created_at)}</td>
                      <td>{getAmcApprovalLabel(row.approval_status)}</td>
                    </tr>
                  )) : (
                    <tr><td colSpan={5} className="text-muted">No surveys yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default JammuPreDashboard
