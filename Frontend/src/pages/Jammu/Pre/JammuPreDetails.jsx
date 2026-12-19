import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  FiArrowLeft,
  FiCalendar,
  FiCamera,
  FiCheck,
  FiDownload,
  FiHome,
  FiMapPin,
  FiMaximize2,
  FiSun,
  FiUser,
  FiX,
  FiZap,
} from 'react-icons/fi'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { PORTAL_JAMMU_PRE_ADD } from '../../../constants/portalPermissions'
import {
  AMC_DOC_APPROVAL,
  formatApprovalDate,
  getAmcApprovalBadgeClass,
  getAmcApprovalLabel,
} from '../../../utils/amcApproval'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userHasPortalPermission } from '../../../utils/portalAccess'
import { getSessionUser, userCanManageAllWork, userCanUploadJammuPreSignature } from '../../../utils/userRoles'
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
import { downloadJammuPreFormPdf } from './jammuPrePdf'
import JammuPreSignatureCard from './JammuPreSignatureCard'
import '../../../styles/jammu-srt.css'

const PHOTOS = [
  { key: 'terrace_image', label: 'Terrace', badge: 'Required' },
  { key: 'meter_image', label: 'Meter', badge: 'Optional' },
  { key: 'bill_image', label: 'Electricity bill', badge: 'Optional' },
]

const displayValue = (value) => (value == null || value === '' ? '—' : value)

const Field = ({ label, value, highlight = false }) => (
  <div className="col-lg-4 col-md-6">
    <div className={`pre-detail-field${highlight ? ' is-highlight' : ''}`}>
      <div className="pre-detail-label">{label}</div>
      <div className="pre-detail-value">{displayValue(value)}</div>
    </div>
  </div>
)

const Section = ({ icon, title, subtitle, children }) => (
  <section className="pre-detail-section">
    <div className="pre-detail-section-head">
      <span className="pre-detail-section-icon">{icon}</span>
      <div>
        <h5>{title}</h5>
        {subtitle ? <p>{subtitle}</p> : null}
      </div>
    </div>
    {children}
  </section>
)

const PhotoLightbox = ({ photo, onClose, downloadName }) => {
  useEffect(() => {
    if (!photo?.src) return undefined
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.()
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
    }
  }, [photo?.src, onClose])

  if (!photo?.src) return null

  return (
    <div className="pre-lightbox-backdrop" role="dialog" aria-modal="true" aria-label={photo.title || 'Photo preview'} onClick={onClose}>
      <div className="pre-lightbox-panel" onClick={(event) => event.stopPropagation()}>
        <div className="pre-lightbox-head">
          <span>{photo.title || 'Photo'}</span>
          <button type="button" className="btn btn-sm btn-light border" onClick={onClose} aria-label="Close">
            <FiX size={16} />
          </button>
        </div>
        <div className="pre-lightbox-body">
          <img src={photo.src} alt={photo.title || 'Survey photo'} />
        </div>
        <div className="pre-lightbox-foot">
          <a
            href={photo.src}
            download={`${downloadName || 'pre-survey'}_${(photo.title || 'photo').replace(/\s+/g, '_')}.jpg`}
            className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1"
            target="_blank"
            rel="noreferrer"
          >
            <FiDownload size={13} /> Download
          </a>
        </div>
      </div>
    </div>
  )
}

const JammuPreDetails = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const canManage = userCanManageAllWork()
  const canUploadSignature = userCanUploadJammuPreSignature()
  const canAdd = userHasPortalPermission(getSessionUser(), PORTAL_JAMMU_PRE_ADD)
  const [row, setRow] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [zipBusy, setZipBusy] = useState(false)
  const [pdfBusy, setPdfBusy] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [remarks, setRemarks] = useState('')
  const [rejectError, setRejectError] = useState('')
  const [selectedPhoto, setSelectedPhoto] = useState(null)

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

  const status = Number(row?.approval_status ?? 0)
  const photoCount = Number(row?.photo_count || 0)
  const mapUrl =
    row?.latitude && row?.longitude
      ? `https://www.google.com/maps?q=${encodeURIComponent(row.latitude)},${encodeURIComponent(row.longitude)}`
      : ''
  const existingPlant = row?.existing_spp === true || row?.existing_spp === 1 || row?.existing_spp === '1'

  const downloadPdf = async () => {
    if (!row || pdfBusy) return
    setPdfBusy(true)
    setError('')
    try {
      await downloadJammuPreFormPdf(row)
    } catch (err) {
      setError(err.message || 'Could not download the survey form.')
    } finally {
      setPdfBusy(false)
    }
  }

  const downloadPhotos = async () => {
    if (!row?.id || zipBusy) return
    setZipBusy(true)
    setError('')
    try {
      await downloadJammuPreImagesZip(row.id, row.building_name)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not download the survey photos.'))
    } finally {
      setZipBusy(false)
    }
  }

  const approve = async () => {
    if (!row?.id || !window.confirm(`Approve the pre survey for ${row.building_name}?`)) return
    setBusy(true)
    setError('')
    try {
      const res = await updateJammuPreApproval(row.id, AMC_DOC_APPROVAL.APPROVED)
      setRow(res?.data?.data || row)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not approve this survey.'))
    } finally {
      setBusy(false)
    }
  }

  const reject = async () => {
    if (!remarks.trim()) {
      setRejectError('Remarks are required to reject.')
      return
    }
    setBusy(true)
    setRejectError('')
    setError('')
    try {
      const res = await updateJammuPreApproval(row.id, AMC_DOC_APPROVAL.REJECTED, remarks.trim())
      setRow(res?.data?.data || row)
      setRejectOpen(false)
      setRemarks('')
    } catch (err) {
      setRejectError(getApiErrorMessage(err, 'Could not reject this survey.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader />
      <div className="main-content">
        {canUploadSignature ? <JammuPreSignatureCard /> : null}
        <div className="card border-0 shadow-sm overflow-hidden">
          {loading ? (
            <div className="pre-detail-state">
              <span className="spinner-border spinner-border-sm text-success" aria-hidden="true" />
              Loading survey…
            </div>
          ) : null}
          {!loading && error && !row ? (
            <div className="pre-detail-state">
              <div className="alert alert-danger mb-3">{error}</div>
              <button type="button" className="btn btn-light" onClick={() => navigate(pages.jammu.preList)}>
                <FiArrowLeft size={14} className="me-1" />
                Back to pre surveys
              </button>
            </div>
          ) : null}
          {row ? (
            <>
              <div className="pre-detail-hero">
                <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
                  <div>
                    <button
                      type="button"
                      className="btn btn-sm btn-light mb-3 d-inline-flex align-items-center gap-1"
                      onClick={() => navigate(pages.jammu.preList)}
                    >
                      <FiArrowLeft size={14} /> Back to pre surveys
                    </button>
                    <div className="pre-detail-kicker">J&K SRT Pre Survey</div>
                    <h4 className="pre-detail-title">{row.building_name}</h4>
                    <p className="pre-detail-sub mb-0">
                      {row.department} · {stateLabel(row.state)} · {row.district}
                    </p>
                    <div className="pre-detail-chips">
                      <span className={`badge ${getAmcApprovalBadgeClass(status)}`}>{getAmcApprovalLabel(status)}</span>
                      <span className="pre-detail-chip"><FiUser size={12} /> {row.surveyed_by || 'Surveyor'}</span>
                      <span className="pre-detail-chip"><FiCalendar size={12} /> {formatPreDate(row.created_at)}</span>
                      {mapUrl ? (
                        <a className="pre-detail-chip" href={mapUrl} target="_blank" rel="noreferrer">
                          <FiMapPin size={12} /> {row.latitude}, {row.longitude}
                        </a>
                      ) : null}
                      <button
                        type="button"
                        className="pre-detail-chip"
                        disabled={!photoCount || zipBusy}
                        onClick={downloadPhotos}
                      >
                        <FiCamera size={12} /> {zipBusy ? 'Preparing ZIP…' : `${photoCount} photo${photoCount === 1 ? '' : 's'}`}
                      </button>
                    </div>
                  </div>
                  <div className="pre-detail-actions">
                    <button type="button" className="btn btn-primary d-inline-flex align-items-center justify-content-center gap-1" disabled={pdfBusy} onClick={downloadPdf}>
                      <FiDownload size={14} />
                      {pdfBusy ? 'Preparing PDF…' : 'Download form PDF'}
                    </button>
                    {photoCount ? (
                      <button type="button" className="btn btn-outline-secondary d-inline-flex align-items-center justify-content-center gap-1" disabled={zipBusy} onClick={downloadPhotos}>
                        <FiCamera size={14} />
                        {zipBusy ? 'Preparing ZIP…' : 'Download photos'}
                      </button>
                    ) : null}
                    {canManage && status !== AMC_DOC_APPROVAL.APPROVED ? (
                      <button type="button" className="btn btn-success d-inline-flex align-items-center justify-content-center gap-1" disabled={busy} onClick={approve}>
                        <FiCheck size={14} /> Approve
                      </button>
                    ) : null}
                    {canManage && status !== AMC_DOC_APPROVAL.REJECTED ? (
                      <button
                        type="button"
                        className="btn btn-outline-danger d-inline-flex align-items-center justify-content-center gap-1"
                        disabled={busy}
                        onClick={() => {
                          setRejectOpen(true)
                          setRemarks('')
                          setRejectError('')
                        }}
                      >
                        <FiX size={14} /> Reject
                      </button>
                    ) : null}
                    {canAdd && status === AMC_DOC_APPROVAL.REJECTED ? (
                      <button type="button" className="btn btn-outline-primary" onClick={() => navigate(pages.jammu.preForm)}>
                        Survey again
                      </button>
                    ) : null}
                  </div>
                </div>
                {error ? <div className="alert alert-danger mt-3 mb-0">{error}</div> : null}
                <div className={`pre-detail-note${status === AMC_DOC_APPROVAL.REJECTED ? ' is-rejected' : status === AMC_DOC_APPROVAL.APPROVED ? ' is-approved' : ''}`}>
                  {status === AMC_DOC_APPROVAL.REJECTED
                    ? 'This survey was rejected, so this building can be surveyed again.'
                    : status === AMC_DOC_APPROVAL.APPROVED
                      ? 'This survey is approved. The building stays closed for a new survey.'
                      : 'This building stays closed for a new survey until this survey is rejected.'}
                </div>
              </div>

              {(row.approval_by || row.approval_remarks) ? (
                <Section icon={<FiCheck size={16} />} title="Approval">
                  <div className="row g-3">
                    <Field label="Status" value={getAmcApprovalLabel(status)} />
                    {row.approval_by ? <Field label="Reviewed by" value={row.approval_by} /> : null}
                    {row.approval_date ? <Field label="Reviewed on" value={formatApprovalDate(row.approval_date)} /> : null}
                    {row.approval_remarks ? <Field label="Remarks" value={row.approval_remarks} /> : null}
                  </div>
                </Section>
              ) : null}

              <Section icon={<FiHome size={16} />} title="Building" subtitle="Department, location, and nodal officer">
                <div className="row g-3">
                  <Field label="Department" value={row.department} />
                  <Field label="Office / building" value={row.building_name} highlight />
                  <Field label="State" value={stateLabel(row.state)} />
                  <Field label="District" value={row.district} />
                  <Field label="Address" value={row.address} />
                  <Field
                    label="Coordinates"
                    value={
                      mapUrl ? (
                        <a href={mapUrl} target="_blank" rel="noreferrer">{row.latitude}, {row.longitude}</a>
                      ) : ''
                    }
                  />
                  <Field label="Nodal officer" value={row.nodal_name} />
                  <Field label="Designation" value={row.nodal_designation} />
                  <Field
                    label="Contact"
                    value={
                      row.nodal_contact ? (
                        <a href={`tel:${row.nodal_contact}`}>{row.nodal_contact}</a>
                      ) : ''
                    }
                  />
                </div>
              </Section>

              <Section icon={<FiZap size={16} />} title="Electricity" subtitle="Meter, billing, and connected load">
                <div className="row g-3">
                  <Field label="Consumer ID" value={row.consumer_id} />
                  <Field label="Name on the bill" value={row.consumer_name} />
                  <Field label="Sanctioned load" value={row.sanctioned_load} />
                  <Field label="Shadow-free roof area" value={row.shadow_free_area ? `${row.shadow_free_area} sq ft` : ''} />
                  <Field label="Substation type" value={substationLabel(row.substation_type)} />
                  <Field label="Substation capacity" value={row.substation_capacity ? `${row.substation_capacity} kVA` : ''} />
                  <Field label="Meter" value={meterLabel(row.meter_type)} />
                  <Field label="Meter supply" value={row.meter_type === 'none' ? 'Not installed' : supplyLabel(row.meter_supply)} />
                  <Field label="Meter status" value={row.meter_type === 'none' ? '—' : statusLabel(row.meter_status)} />
                  <Field label="Billing" value={billingLabel(row.billing_basis)} />
                  <Field label="Average consumption" value={row.average_consumption ? `${row.average_consumption} kWh` : ''} />
                  <Field label="Connected load" value={row.connected_load ? `${row.connected_load} kW` : ''} />
                  <Field label="Service connection" value={connectionLabel(row.connection_type)} />
                </div>
              </Section>

              <Section icon={<FiSun size={16} />} title="Solar proposal" subtitle="Existing plant and proposed capacity">
                <div className="row g-3">
                  <Field label="Existing solar plant" value={existingPlant ? 'Yes' : 'No'} />
                  {existingPlant ? <Field label="Existing plant details" value={row.existing_spp_detail} /> : null}
                  <Field
                    label="Proposed capacity"
                    value={row.proposed_capacity ? `${row.proposed_capacity} kWp` : ''}
                    highlight
                  />
                </div>
              </Section>

              <Section icon={<FiCamera size={16} />} title="Photos" subtitle="Tap a photo to view full size">
                <div className="row g-3">
                  {PHOTOS.map((item, index) => {
                    const photo = row.photos?.[item.key]
                    return (
                      <div key={item.key} className="col-lg-4 col-md-6">
                        <div className="pre-photo-card">
                          <div className="pre-photo-card-head">
                            <span>{index + 1}. {item.label}</span>
                            <span className={`badge ${photo?.url ? 'bg-soft-success text-success' : 'bg-light text-muted'} fs-10`}>
                              {photo?.url ? 'Uploaded' : item.badge}
                            </span>
                          </div>
                          {photo?.url ? (
                            <div
                              className="pre-photo-frame"
                              role="button"
                              tabIndex={0}
                              onClick={() => setSelectedPhoto({ src: photo.url, title: item.label })}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') setSelectedPhoto({ src: photo.url, title: item.label })
                              }}
                            >
                              <img src={photo.url} alt={item.label} />
                              <span className="pre-photo-zoom" title="Enlarge">
                                <FiMaximize2 size={13} />
                              </span>
                            </div>
                          ) : (
                            <div className="pre-photo-empty">
                              <FiCamera size={22} />
                              <span>Not uploaded</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </Section>
            </>
          ) : null}
        </div>
      </div>

      <PhotoLightbox
        photo={selectedPhoto}
        onClose={() => setSelectedPhoto(null)}
        downloadName={row?.building_name || 'pre-survey'}
      />

      {rejectOpen && row ? (
        <>
          <div className="modal-backdrop fade show" style={{ zIndex: 100000 }} />
          <div className="modal fade show d-block" style={{ zIndex: 100001 }} role="dialog" aria-modal="true" aria-labelledby="pre-reject-title">
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title" id="pre-reject-title">Reject J&K SRT pre survey</h5>
                  <button type="button" className="btn-close" aria-label="Close" disabled={busy} onClick={() => setRejectOpen(false)} />
                </div>
                <div className="modal-body">
                  <p className="fs-13 text-muted mb-3">{row.building_name}</p>
                  <p className="fs-13 mb-3">After rejection, this building can be surveyed again.</p>
                  <label className="form-label" htmlFor="pre-reject-remarks">
                    Remarks <span className="text-danger">*</span>
                  </label>
                  <textarea
                    id="pre-reject-remarks"
                    className={`form-control${rejectError ? ' is-invalid' : ''}`}
                    rows={4}
                    value={remarks}
                    placeholder="Write the reason for rejection"
                    autoFocus
                    onChange={(event) => {
                      setRemarks(event.target.value)
                      if (rejectError) setRejectError('')
                    }}
                  />
                  {rejectError ? <div className="invalid-feedback d-block">{rejectError}</div> : null}
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-light" disabled={busy} onClick={() => setRejectOpen(false)}>Cancel</button>
                  <button type="button" className="btn btn-warning" disabled={busy} onClick={reject}>
                    {busy ? 'Rejecting…' : 'Reject'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}
    </>
  )
}

export default JammuPreDetails
