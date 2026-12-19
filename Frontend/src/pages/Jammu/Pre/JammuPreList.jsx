import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import Pagination from '@/components/shared/Pagination'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { AMC_DOC_APPROVAL, getAmcApprovalBadgeClass, getAmcApprovalLabel } from '../../../utils/amcApproval'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userCanManageAllWork, userCanUploadJammuPreSignature } from '../../../utils/userRoles'
import {
  downloadJammuPreImagesZip,
  formatPreDate,
  stateLabel,
  updateJammuPreApproval,
} from './jammuPreShared'
import { downloadJammuPreFormPdf } from './jammuPrePdf'
import JammuPreSignatureCard from './JammuPreSignatureCard'
import '../../../styles/jammu-srt.css'

const PER_PAGE = 20

const JammuPreList = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const canManage = userCanManageAllWork()
  const canUploadSignature = userCanUploadJammuPreSignature()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [approval, setApproval] = useState(params.get('approval') || '')
  const [stateName, setStateName] = useState('')
  const [page, setPage] = useState(1)
  const [busyId, setBusyId] = useState('')
  const [rejectTarget, setRejectTarget] = useState(null)
  const [remarks, setRemarks] = useState('')
  const [rejectError, setRejectError] = useState('')

  const load = () => {
    setLoading(true)
    setError('')
    localApi
      .get(api.jammuPre.list)
      .then((res) => setRows(Array.isArray(res?.data?.data) ? res.data.data : []))
      .catch((err) => setError(getApiErrorMessage(err, 'Could not load pre surveys.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (approval !== '' && Number(row.approval_status ?? 0) !== Number(approval)) return false
      if (stateName && String(row.state || '') !== stateName) return false
      if (!needle) return true
      return [row.building_name, row.department, row.district, row.consumer_id, row.surveyed_by]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [rows, query, approval, stateName])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE))
  const safePage = Math.min(page, totalPages)
  const pageRows = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE)

  const approve = async (row) => {
    setBusyId(row.id)
    setError('')
    try {
      await updateJammuPreApproval(row.id, AMC_DOC_APPROVAL.APPROVED)
      load()
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not approve this survey.'))
    } finally {
      setBusyId('')
    }
  }

  const reject = async () => {
    if (!rejectTarget) return
    if (!remarks.trim()) {
      setRejectError('Remarks are required.')
      return
    }
    setBusyId(rejectTarget.id)
    setRejectError('')
    try {
      await updateJammuPreApproval(rejectTarget.id, AMC_DOC_APPROVAL.REJECTED, remarks.trim())
      setRejectTarget(null)
      setRemarks('')
      load()
    } catch (err) {
      setRejectError(getApiErrorMessage(err, 'Could not reject this survey.'))
    } finally {
      setBusyId('')
    }
  }

  return (
    <>
      <PageHeader />
      <div className="main-content">
        <div className="card">
          <div className="card-body">
            <h4 className="mb-3">J&K SRT Pre Surveys</h4>
            {canUploadSignature ? <JammuPreSignatureCard /> : null}
            {error ? <div className="alert alert-warning">{error}</div> : null}
            <div className="row g-2 mb-3">
              <div className="col-md-6">
                <input className="form-control" value={query} placeholder="Building, department, district, consumer ID" onChange={(e) => { setQuery(e.target.value); setPage(1) }} />
              </div>
              <div className="col-md-3">
                <select className="form-select" value={stateName} onChange={(e) => { setStateName(e.target.value); setPage(1) }}>
                  <option value="">Jammu and Kashmir</option>
                  <option value="jammu">Jammu</option>
                  <option value="kashmir">Kashmir</option>
                </select>
              </div>
              <div className="col-md-3">
                <select className="form-select" value={approval} onChange={(e) => { setApproval(e.target.value); setPage(1) }}>
                  <option value="">All approval</option>
                  <option value="0">Pending</option>
                  <option value="1">Approved</option>
                  <option value="2">Rejected</option>
                </select>
              </div>
            </div>
            {loading ? <p className="text-muted">Loading surveys…</p> : null}
            {!loading ? (
              <div className="table-responsive">
                <table className="table align-middle">
                  <thead>
                    <tr>
                      <th>Building</th>
                      <th>State</th>
                      <th>District</th>
                      <th>Surveyor</th>
                      <th>Date</th>
                      <th>Photos</th>
                      <th>Approval</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr><td colSpan={8} className="text-center text-muted py-4">No pre surveys match this filter.</td></tr>
                    ) : pageRows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          <div className="fw-semibold">{row.building_name}</div>
                          <div className="text-muted fs-12">{row.department}</div>
                        </td>
                        <td>{stateLabel(row.state)}</td>
                        <td>{row.district}</td>
                        <td>{row.surveyed_by || '—'}</td>
                        <td>{formatPreDate(row.created_at)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-link btn-sm p-0"
                            disabled={!row.photo_count}
                            onClick={() => downloadJammuPreImagesZip(row.id, row.building_name).catch((err) => setError(err.message))}
                          >
                            {row.photo_count || 0}
                          </button>
                        </td>
                        <td><span className={getAmcApprovalBadgeClass(row.approval_status)}>{getAmcApprovalLabel(row.approval_status)}</span></td>
                        <td className="text-end">
                          <div className="d-flex flex-wrap gap-1 justify-content-end">
                            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => navigate(`${pages.jammu.preDetails}?id=${row.id}`)}>View</button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              disabled={busyId === row.id}
                              onClick={() => {
                                setBusyId(row.id)
                                setError('')
                                downloadJammuPreFormPdf(row)
                                  .catch((err) => setError(err.message || 'Could not download the survey form.'))
                                  .finally(() => setBusyId(''))
                              }}
                            >
                              PDF
                            </button>
                            {canManage && Number(row.approval_status) !== AMC_DOC_APPROVAL.APPROVED ? (
                              <button type="button" className="btn btn-sm btn-success" disabled={busyId === row.id} onClick={() => approve(row)}>Approve</button>
                            ) : null}
                            {canManage && Number(row.approval_status) !== AMC_DOC_APPROVAL.REJECTED ? (
                              <button type="button" className="btn btn-sm btn-outline-danger" disabled={busyId === row.id} onClick={() => { setRejectTarget(row); setRemarks(''); setRejectError('') }}>Reject</button>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
            {totalPages > 1 ? <Pagination currentPage={safePage} totalPages={totalPages} onPageChange={setPage} /> : null}
          </div>
        </div>
      </div>
      {rejectTarget ? (
        <>
          <div className="modal-backdrop fade show" style={{ zIndex: 100000 }} />
          <div className="modal fade show d-block" style={{ zIndex: 100001 }} role="dialog" aria-modal="true">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title">Reject J&K SRT pre survey</h5>
                  <button type="button" className="btn-close" aria-label="Close" onClick={() => setRejectTarget(null)} />
                </div>
                <div className="modal-body">
                  <p className="text-muted">{rejectTarget.building_name}</p>
                  <label className="form-label">Remarks</label>
                  <textarea className="form-control" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
                  {rejectError ? <div className="text-danger fs-13 mt-2">{rejectError}</div> : null}
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-light" onClick={() => setRejectTarget(null)}>Cancel</button>
                  <button type="button" className="btn btn-danger" disabled={busyId === rejectTarget.id} onClick={reject}>Reject</button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </>
  )
}

export default JammuPreList
