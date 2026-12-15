import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { AMC_DOC_APPROVAL, getAmcApprovalBadgeClass, getAmcApprovalLabel } from '../../../utils/amcApproval'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userCanManageAllWork } from '../../../utils/userRoles'
import {
  billingLabel,
  connectionLabel,
  downloadJammuPreImagesZip,
  formatPreDate,
  meterLabel,
  stateLabel,
  statusLabel,
  substationLabel,
  supplyLabel,
  updateJammuPreApproval,
} from './jammuPreShared'

const Item = ({ label, value }) => (
  <div className="col-md-4 mb-3">
    <div className="text-muted fs-12">{label}</div>
    <div>{value || '—'}</div>
  </div>
)

const JammuPreDetails = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const canManage = userCanManageAllWork()
  const [row, setRow] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [rejecting, setRejecting] = useState(false)
  const [remarks, setRemarks] = useState('')

  const id = params.get('id')

  useEffect(() => {
    if (!id) {
      setError('Survey not found.')
      setLoading(false)
      return undefined
    }
    let cancelled = false
    setLoading(true)
    localApi
      .get(api.jammuPre.view(id))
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

  const approve = async () => {
    setBusy(true)
    setError('')
    try {
      const res = await updateJammuPreApproval(row.id, AMC_DOC_APPROVAL.APPROVED)
      setRow(res?.data || row)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not approve this survey.'))
    } finally {
      setBusy(false)
    }
  }

  const reject = async () => {
    if (!remarks.trim()) {
      setError('Remarks are required when rejecting a survey.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const res = await updateJammuPreApproval(row.id, AMC_DOC_APPROVAL.REJECTED, remarks.trim())
      setRow(res?.data || row)
      setRejecting(false)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not reject this survey.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader />
      <div className="main-content">
        <div className="card">
          <div className="card-body">
            <button type="button" className="btn btn-link px-0" onClick={() => navigate(pages.jammu.preList)}>Back to J&K SRT pre surveys</button>
            {loading ? <p className="text-muted">Loading survey…</p> : null}
            {error ? <div className="alert alert-warning">{error}</div> : null}
            {row ? (
              <>
                <div className="d-flex justify-content-between flex-wrap gap-2 align-items-start">
                  <div>
                    <h4 className="mb-1">{row.building_name}</h4>
                    <p className="text-muted mb-2">{row.department} · {stateLabel(row.state)} · {row.district}</p>
                    <span className={getAmcApprovalBadgeClass(row.approval_status)}>{getAmcApprovalLabel(row.approval_status)}</span>
                  </div>
                  <button type="button" className="btn btn-outline-primary btn-sm" onClick={() => downloadJammuPreImagesZip(row.id, row.building_name)}>
                    Download photos
                  </button>
                </div>
                <div className="row mt-4">
                  <Item label="Address" value={row.address} />
                  <Item label="Coordinates" value={row.latitude && row.longitude ? `${row.latitude}, ${row.longitude}` : ''} />
                  <Item label="Surveyed by" value={row.surveyed_by} />
                  <Item label="Date" value={formatPreDate(row.created_at)} />
                  <Item label="Nodal officer" value={[row.nodal_name, row.nodal_designation, row.nodal_contact].filter(Boolean).join(' · ')} />
                  <Item label="Consumer ID" value={row.consumer_id} />
                  <Item label="Name on the bill" value={row.consumer_name} />
                  <Item label="Sanctioned load" value={row.sanctioned_load} />
                  <Item label="Shadow-free area" value={row.shadow_free_area ? `${row.shadow_free_area} sq ft` : ''} />
                  <Item label="Substation" value={`${substationLabel(row.substation_type)} · ${row.substation_capacity || '—'} kVA`} />
                  <Item label="Meter" value={[meterLabel(row.meter_type), supplyLabel(row.meter_supply), statusLabel(row.meter_status)].filter((part) => part !== '—').join(' · ')} />
                  <Item label="Billing" value={billingLabel(row.billing_basis)} />
                  <Item label="Average consumption" value={row.average_consumption ? `${row.average_consumption} kWh` : ''} />
                  <Item label="Connected load" value={row.connected_load ? `${row.connected_load} kW` : ''} />
                  <Item label="Service connection" value={connectionLabel(row.connection_type)} />
                  <Item label="Existing solar plant" value={row.existing_spp ? row.existing_spp_detail || 'Yes' : 'No'} />
                  <Item label="Proposed capacity" value={row.proposed_capacity ? `${row.proposed_capacity} kWp` : ''} />
                  {row.approval_remarks ? <Item label="Approval remarks" value={row.approval_remarks} /> : null}
                </div>
                <div className="srt-photo-grid">
                  {[
                    ['terrace_image', 'Terrace'],
                    ['meter_image', 'Meter'],
                    ['bill_image', 'Electricity bill'],
                  ].map(([key, label]) => (
                    <div key={key}>
                      <div className="fw-semibold mb-2">{label}</div>
                      {row.photos?.[key]?.url ? <img src={row.photos[key].url} alt={label} className="img-fluid rounded" /> : <p className="text-muted">No photo</p>}
                    </div>
                  ))}
                </div>
                {canManage ? (
                  <div className="d-flex gap-2 mt-4">
                    {Number(row.approval_status) !== AMC_DOC_APPROVAL.APPROVED ? (
                      <button type="button" className="btn btn-success" disabled={busy} onClick={approve}>Approve</button>
                    ) : null}
                    {Number(row.approval_status) !== AMC_DOC_APPROVAL.REJECTED ? (
                      <button type="button" className="btn btn-outline-danger" disabled={busy} onClick={() => setRejecting(true)}>Reject</button>
                    ) : null}
                  </div>
                ) : null}
                {rejecting ? (
                  <div className="mt-3" style={{ maxWidth: 480 }}>
                    <label className="form-label">Rejection remarks</label>
                    <textarea className="form-control mb-2" rows={3} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
                    <button type="button" className="btn btn-danger" disabled={busy} onClick={reject}>Confirm reject</button>
                  </div>
                ) : null}
              </>
            ) : null}
          </div>
        </div>
      </div>
    </>
  )
}

export default JammuPreDetails
