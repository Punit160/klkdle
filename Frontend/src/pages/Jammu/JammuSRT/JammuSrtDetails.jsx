import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { PORTAL_JAMMU_SRT_ADD } from '../../../constants/portalPermissions'
import { AMC_DOC_APPROVAL, formatApprovalDate, getAmcApprovalBadgeClass, getAmcApprovalLabel } from '../../../utils/amcApproval'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userHasPortalPermission } from '../../../utils/portalAccess'
import { getSessionUser, userCanManageAllWork } from '../../../utils/userRoles'
import {
  BILL_REASONS,
  CHECKLIST_ITEMS,
  METER_REASONS,
  PHOTO_FIELDS,
  downloadJammuSrtImagesZip,
  meterLabel,
  reasonLabel,
  surveyKindLabel,
  updateJammuSrtApproval,
} from './jammuSrtShared'
import SrtRejectModal from './SrtRejectModal'
import '../../../styles/jammu-srt.css'

const JammuSrtDetails = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const id = params.get('id')
  const canManageAll = userCanManageAllWork()
  const canAdd = userHasPortalPermission(getSessionUser(), PORTAL_JAMMU_SRT_ADD)
  const [row, setRow] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [zipBusy, setZipBusy] = useState(false)
  const [actionBusy, setActionBusy] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectRemarks, setRejectRemarks] = useState('')
  const [rejectError, setRejectError] = useState('')

  useEffect(() => {
    if (!id) {
      setLoading(false)
      setError('Survey not found.')
      return undefined
    }
    let cancelled = false
    localApi
      .get(api.jammuSrt.view(id))
      .then((res) => {
        if (!cancelled) setRow(res?.data?.data || null)
      })
      .catch((err) => {
        if (!cancelled) setError(getApiErrorMessage(err, 'Could not open this survey.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  const status = Number(row?.approval_status ?? 0)

  const handleZip = async () => {
    if (!row?.id || zipBusy) return
    setZipBusy(true)
    setError('')
    try {
      await downloadJammuSrtImagesZip(row.id, row.site_code || row.site_name)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not download the survey photos.'))
    } finally {
      setZipBusy(false)
    }
  }

  const handleApprove = async () => {
    if (!row?.id || !window.confirm(`Approve the survey for ${row.site_name}?`)) return
    setActionBusy(true)
    setError('')
    try {
      const res = await updateJammuSrtApproval(row.id, AMC_DOC_APPROVAL.APPROVED)
      setRow(res?.data || { ...row, approval_status: AMC_DOC_APPROVAL.APPROVED, approval_remarks: '' })
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not approve this survey.'))
    } finally {
      setActionBusy(false)
    }
  }

  const submitReject = async () => {
    const remarks = rejectRemarks.trim()
    if (!remarks) {
      setRejectError('Remarks are required to reject.')
      return
    }
    setActionBusy(true)
    setRejectError('')
    setError('')
    try {
      const res = await updateJammuSrtApproval(row.id, AMC_DOC_APPROVAL.REJECTED, remarks)
      setRow(res?.data || { ...row, approval_status: AMC_DOC_APPROVAL.REJECTED, approval_remarks: remarks })
      setRejectOpen(false)
      setRejectRemarks('')
    } catch (err) {
      setRejectError(getApiErrorMessage(err, 'Could not reject this survey.'))
    } finally {
      setActionBusy(false)
    }
  }

  return (
    <>
      <PageHeader>
        <Link className="btn btn-outline-secondary" to={pages.jammu.srtList}>Back to surveys</Link>
      </PageHeader>
      <div className="main-content">
        <div className="card">
          <div className="card-body">
            {loading ? <p>Loading survey…</p> : null}
            {error ? <div className="alert alert-danger">{error}</div> : null}
            {row ? (
              <>
                <div className="d-flex justify-content-between align-items-start gap-3 flex-wrap">
                  <div>
                    <h4 className="mb-1">{row.site_name}</h4>
                    <p className="text-muted mb-2">
                      {surveyKindLabel(row.survey_kind)} · {row.external_site_id ? 'Installed site' : 'Added site'} · {row.surveyed_by || 'Surveyor'}
                    </p>
                    <span className={`badge ${getAmcApprovalBadgeClass(status)}`}>{getAmcApprovalLabel(status)}</span>
                    {row.approval_by ? (
                      <div className="text-muted fs-12 mt-2">
                        {getAmcApprovalLabel(status)} by {row.approval_by}
                        {row.approval_date ? ` on ${formatApprovalDate(row.approval_date)}` : ''}
                      </div>
                    ) : null}
                    {row.approval_remarks ? <div className="mt-2">{row.approval_remarks}</div> : null}
                  </div>
                  <div className="srt-row-actions">
                    {row.photo_count ? (
                      <button type="button" className="btn btn-outline-secondary" onClick={handleZip} disabled={zipBusy}>
                        {zipBusy ? 'Preparing ZIP…' : 'Download photos'}
                      </button>
                    ) : null}
                    {canManageAll && status !== AMC_DOC_APPROVAL.APPROVED ? (
                      <button type="button" className="btn btn-success" onClick={handleApprove} disabled={actionBusy}>
                        Approve
                      </button>
                    ) : null}
                    {canManageAll && status !== AMC_DOC_APPROVAL.REJECTED ? (
                      <button
                        type="button"
                        className="btn btn-outline-danger"
                        disabled={actionBusy}
                        onClick={() => {
                          setRejectOpen(true)
                          setRejectRemarks('')
                          setRejectError('')
                        }}
                      >
                        Reject
                      </button>
                    ) : null}
                    {canAdd && status === AMC_DOC_APPROVAL.REJECTED ? (
                      <button type="button" className="btn btn-primary" onClick={() => navigate(pages.jammu.srtForm)}>
                        Survey again
                      </button>
                    ) : null}
                  </div>
                </div>
                {status !== AMC_DOC_APPROVAL.REJECTED ? (
                  <p className="text-muted mt-3 mb-0">
                    This site stays closed for a new survey until this survey is rejected.
                  </p>
                ) : (
                  <p className="text-muted mt-3 mb-0">
                    This survey was rejected, so the site can be surveyed again.
                  </p>
                )}
                <div className="row g-3 my-4">
                  <div className="col-md-4"><strong>Site code</strong><div>{row.site_code || '—'}</div></div>
                  <div className="col-md-4"><strong>Department</strong><div>{row.department || '—'}</div></div>
                  <div className="col-md-4"><strong>State</strong><div>{row.state || '—'}</div></div>
                  <div className="col-md-4"><strong>District</strong><div>{[row.district, row.block, row.village].filter(Boolean).join(' · ') || '—'}</div></div>
                  <div className="col-md-4"><strong>Capacity</strong><div>{row.capacity || '—'}</div></div>
                  <div className="col-md-4"><strong>Vendor</strong><div>{row.vendor_name || '—'}</div></div>
                  <div className="col-md-4"><strong>Installation</strong><div>{row.installation_date || '—'}</div></div>
                  <div className="col-md-4"><strong>Address</strong><div>{row.address || '—'}</div></div>
                  <div className="col-md-4"><strong>Caretaker</strong><div>{row.caretaker_name} · {row.caretaker_phone}</div></div>
                  <div className="col-md-4"><strong>Consumer number</strong><div>{row.consumer_unavailable ? 'Not available' : row.consumer_number || '—'}</div></div>
                  <div className="col-md-4"><strong>Meter</strong><div>{meterLabel(row.meter_type)}{row.meter_type === 'none' ? ` · ${reasonLabel(row.meter_absent_reason, METER_REASONS)}` : ''}</div></div>
                  <div className="col-md-4"><strong>Sanctioned load</strong><div>{row.load_unavailable ? 'Not available' : row.sanctioned_load || '—'}</div></div>
                  <div className="col-md-4"><strong>Electricity bill</strong><div>{row.bill_available ? 'Available' : reasonLabel(row.bill_absent_reason, BILL_REASONS)}</div></div>
                  <div className="col-md-4"><strong>GPS</strong><div>{row.latitude}, {row.longitude}</div></div>
                  <div className="col-md-4"><strong>Photos</strong><div>{row.photo_count || 0}</div></div>
                </div>

                <h5>Verification</h5>
                <div className="table-responsive mb-4">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Item</th>
                        <th>Installed</th>
                        <th>Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {CHECKLIST_ITEMS.map((item, index) => (
                        <tr key={item.key}>
                          <td>{index + 1}. {item.label}</td>
                          <td>{row.checklist?.[item.key]?.status === 'yes' ? 'Yes' : row.checklist?.[item.key]?.status === 'no' ? 'No' : '—'}</td>
                          <td>{row.checklist?.[item.key]?.remarks || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <h5>Photos</h5>
                <div className="srt-photo-grid">
                  {PHOTO_FIELDS.map((item) => {
                    const photo = row.photos?.[item.key]
                    if (!photo?.url) return null
                    return (
                      <div key={item.key} className="srt-detail-photo border rounded p-2">
                        <strong>{item.label}</strong>
                        <a href={photo.url} target="_blank" rel="noreferrer">
                          <img src={photo.url} alt={item.label} />
                        </a>
                      </div>
                    )
                  })}
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>
      <SrtRejectModal
        target={rejectOpen ? row : null}
        remarks={rejectRemarks}
        error={rejectError}
        busy={actionBusy}
        onChange={(value) => {
          setRejectRemarks(value)
          if (rejectError) setRejectError('')
        }}
        onClose={() => {
          if (actionBusy) return
          setRejectOpen(false)
          setRejectRemarks('')
          setRejectError('')
        }}
        onSubmit={submitReject}
      />
    </>
  )
}

export default JammuSrtDetails
