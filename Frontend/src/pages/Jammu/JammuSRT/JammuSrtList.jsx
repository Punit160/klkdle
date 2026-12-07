import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { FiDownload, FiEye, FiPlus } from 'react-icons/fi'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import Pagination from '@/components/shared/Pagination'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { PORTAL_JAMMU_SRT_ADD } from '../../../constants/portalPermissions'
import { AMC_DOC_APPROVAL, getAmcApprovalBadgeClass, getAmcApprovalLabel } from '../../../utils/amcApproval'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userHasPortalPermission } from '../../../utils/portalAccess'
import { getSessionUser, userCanManageAllWork } from '../../../utils/userRoles'
import FileZipButton from '@/components/shared/FileZipButton'
import {
  downloadJammuSrtImagesZip,
  downloadSrtCsv,
  formatSrtDate,
  srtSiteType,
  updateJammuSrtApproval,
} from './jammuSrtShared'
import SrtRejectModal from './SrtRejectModal'
import '../../../styles/jammu-srt.css'

const PER_PAGE = 20

const JammuSrtList = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const canManageAll = userCanManageAllWork()
  const canAdd = userHasPortalPermission(getSessionUser(), PORTAL_JAMMU_SRT_ADD)
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [kind, setKind] = useState(params.get('type') || '')
  const [approval, setApproval] = useState(params.get('approval') || '')
  const [district, setDistrict] = useState('')
  const [stateName, setStateName] = useState('')
  const [page, setPage] = useState(1)
  const [zipId, setZipId] = useState('')
  const [actionId, setActionId] = useState('')
  const [rejectTarget, setRejectTarget] = useState(null)
  const [rejectRemarks, setRejectRemarks] = useState('')
  const [rejectError, setRejectError] = useState('')

  const load = () => {
    setLoading(true)
    setError('')
    localApi
      .get(api.jammuSrt.list)
      .then((res) => setRows(Array.isArray(res?.data?.data) ? res.data.data : []))
      .catch((err) => setError(getApiErrorMessage(err, 'Could not load surveys.')))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    load()
  }, [])

  const districts = useMemo(
    () => [...new Set(rows.map((row) => String(row.district || '').trim()).filter(Boolean))].sort(),
    [rows]
  )
  const states = useMemo(
    () => [...new Set(rows.map((row) => String(row.state || '').trim()).filter(Boolean))].sort(),
    [rows]
  )

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (kind === 'installed' && !row.external_site_id) return false
      if (kind === 'added' && row.external_site_id) return false
      if (approval !== '' && Number(row.approval_status ?? 0) !== Number(approval)) return false
      if (district && String(row.district || '') !== district) return false
      if (stateName && String(row.state || '') !== stateName) return false
      if (!query) return true
      return [
        row.site_code,
        row.site_name,
        row.department,
        row.district,
        row.block,
        row.village,
        row.surveyed_by,
        row.caretaker_name,
      ]
        .join(' ')
        .toLowerCase()
        .includes(query)
    })
  }, [rows, search, kind, approval, district, stateName])

  useEffect(() => {
    setPage(1)
  }, [search, kind, approval, district, stateName])

  const totalPages = Math.max(Math.ceil(filtered.length / PER_PAGE), 1)
  const currentPage = Math.min(page, totalPages)
  const visible = filtered.slice((currentPage - 1) * PER_PAGE, currentPage * PER_PAGE)

  const patchRow = (id, status, remarks) => {
    setRows((prev) =>
      prev.map((row) =>
        String(row.id) === String(id)
          ? {
              ...row,
              approval_status: Number(status),
              approval_remarks: remarks || '',
              approval_label: getAmcApprovalLabel(status),
            }
          : row
      )
    )
  }

  const handleZip = async (row) => {
    if (!row?.id || zipId) return
    setZipId(String(row.id))
    setError('')
    try {
      await downloadJammuSrtImagesZip(row.id, row.site_code || row.site_name)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not download the survey photos.'))
    } finally {
      setZipId('')
    }
  }

  const handleApprove = async (row) => {
    if (!window.confirm(`Approve the survey for ${row.site_name}?`)) return
    setActionId(String(row.id))
    setError('')
    try {
      await updateJammuSrtApproval(row.id, AMC_DOC_APPROVAL.APPROVED)
      patchRow(row.id, AMC_DOC_APPROVAL.APPROVED, '')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not approve this survey.'))
    } finally {
      setActionId('')
    }
  }

  const submitReject = async () => {
    const remarks = rejectRemarks.trim()
    if (!remarks) {
      setRejectError('Remarks are required to reject.')
      return
    }
    if (!rejectTarget?.id) return
    setActionId(String(rejectTarget.id))
    setRejectError('')
    setError('')
    try {
      await updateJammuSrtApproval(rejectTarget.id, AMC_DOC_APPROVAL.REJECTED, remarks)
      patchRow(rejectTarget.id, AMC_DOC_APPROVAL.REJECTED, remarks)
      setRejectTarget(null)
      setRejectRemarks('')
    } catch (err) {
      setRejectError(getApiErrorMessage(err, 'Could not reject this survey.'))
    } finally {
      setActionId('')
    }
  }

  const exportCsv = () => {
    if (!filtered.length) {
      setError('No surveys match these filters.')
      return
    }
    downloadSrtCsv(
      filtered.map((row) => ({
        ...row,
        approval_label: getAmcApprovalLabel(row.approval_status),
      })),
      `Jammu_SRT_Surveys_${Date.now()}.csv`
    )
  }

  return (
    <>
      <PageHeader>
        <button type="button" className="btn btn-outline-secondary me-2" onClick={exportCsv}>
          <FiDownload /> Export CSV
        </button>
        <button type="button" className="btn btn-primary" onClick={() => navigate(pages.jammu.srtForm)}>
          <FiPlus /> New survey
        </button>
      </PageHeader>
      <div className="main-content">
        <div className="card">
          <div className="card-body">
            <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
              <div>
                <h4 className="mb-1">Jammu SRT surveys</h4>
                <p className="text-muted mb-0">
                  A site can be surveyed again only after its current survey is rejected.
                </p>
              </div>
              <button type="button" className="btn btn-light" onClick={() => navigate(pages.jammu.srtDashboard)}>
                Open dashboard
              </button>
            </div>
            <div className="row g-2 my-3">
              <div className="col-md-4">
                <input
                  className="form-control"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search site, district, or surveyor"
                />
              </div>
              <div className="col-md-2">
                <select className="form-select" value={kind} onChange={(event) => setKind(event.target.value)}>
                  <option value="">All sites</option>
                  <option value="installed">Installed site</option>
                  <option value="added">Added site</option>
                </select>
              </div>
              <div className="col-md-2">
                <select className="form-select" value={approval} onChange={(event) => setApproval(event.target.value)}>
                  <option value="">All approval</option>
                  <option value={AMC_DOC_APPROVAL.PENDING}>Pending</option>
                  <option value={AMC_DOC_APPROVAL.APPROVED}>Approved</option>
                  <option value={AMC_DOC_APPROVAL.REJECTED}>Rejected</option>
                </select>
              </div>
              <div className="col-md-2">
                <select className="form-select" value={stateName} onChange={(event) => setStateName(event.target.value)}>
                  <option value="">All states</option>
                  {states.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-2">
                <select className="form-select" value={district} onChange={(event) => setDistrict(event.target.value)}>
                  <option value="">All districts</option>
                  {districts.map((item) => (
                    <option key={item} value={item}>{item}</option>
                  ))}
                </select>
              </div>
            </div>
            {error ? <div className="alert alert-danger">{error}</div> : null}
            {loading ? <p>Loading surveys…</p> : null}
            {!loading && !filtered.length ? <p className="text-muted">No surveys match these filters.</p> : null}
            {filtered.length ? (
              <div className="table-responsive">
                <table className="table align-middle">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Site</th>
                      <th>District</th>
                      <th>Surveyed by</th>
                      <th>Photos</th>
                      <th>Approval</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((row) => {
                      const status = Number(row.approval_status ?? 0)
                      const busy = actionId === String(row.id)
                      return (
                        <tr key={row.id}>
                          <td>{formatSrtDate(row.created_at)}</td>
                          <td>{srtSiteType(row)}</td>
                          <td>
                            <strong>{row.site_name}</strong>
                            <div className="text-muted fs-12">
                              {[row.site_code, row.department].filter(Boolean).join(' · ') || '—'}
                            </div>
                          </td>
                          <td>{[row.district, row.block].filter(Boolean).join(' · ') || '—'}</td>
                          <td>{row.surveyed_by || '—'}</td>
                          <td>
                            <FileZipButton
                              count={row.photo_count || 0}
                              busy={zipId === String(row.id)}
                              label="photos"
                              onClick={() => handleZip(row)}
                            />
                          </td>
                          <td>
                            <span className={`badge ${getAmcApprovalBadgeClass(status)}`}>
                              {getAmcApprovalLabel(status)}
                            </span>
                            {row.approval_remarks ? (
                              <div className="text-muted fs-12 mt-1">{row.approval_remarks}</div>
                            ) : null}
                          </td>
                          <td className="srt-row-actions">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => navigate(`${pages.jammu.srtDetails}?id=${row.id}`)}
                            >
                              <FiEye /> View
                            </button>
                            {canManageAll && status !== AMC_DOC_APPROVAL.APPROVED ? (
                              <button
                                type="button"
                                className="btn btn-sm btn-success"
                                disabled={busy}
                                onClick={() => handleApprove(row)}
                              >
                                Approve
                              </button>
                            ) : null}
                            {canManageAll && status !== AMC_DOC_APPROVAL.REJECTED ? (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                disabled={busy}
                                onClick={() => {
                                  setRejectTarget(row)
                                  setRejectRemarks('')
                                  setRejectError('')
                                }}
                              >
                                Reject
                              </button>
                            ) : null}
                            {canAdd && status === AMC_DOC_APPROVAL.REJECTED ? (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-secondary"
                                onClick={() => navigate(pages.jammu.srtForm)}
                              >
                                Survey again
                              </button>
                            ) : null}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
            {filtered.length > PER_PAGE ? (
              <div className="d-flex justify-content-between align-items-center flex-wrap gap-2">
                <span className="fs-12 text-muted">
                  Showing {(currentPage - 1) * PER_PAGE + 1}–{Math.min(currentPage * PER_PAGE, filtered.length)} of {filtered.length}
                </span>
                <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <SrtRejectModal
        target={rejectTarget}
        remarks={rejectRemarks}
        error={rejectError}
        busy={Boolean(actionId)}
        onChange={(value) => {
          setRejectRemarks(value)
          if (rejectError) setRejectError('')
        }}
        onClose={() => {
          if (actionId) return
          setRejectTarget(null)
          setRejectRemarks('')
          setRejectError('')
        }}
        onSubmit={submitReject}
      />
    </>
  )
}

export default JammuSrtList
