import React, { useState, useEffect } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  FiArrowLeft,
  FiMapPin,
  FiUser,
  FiCamera,
  FiCpu,
  FiMaximize2,
  FiPhone,
  FiCalendar,
  FiPaperclip,
  FiCheck,
  FiX,
} from 'react-icons/fi'
import Swal from 'sweetalert2'
import 'sweetalert2/dist/sweetalert2.min.css'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import { pages } from '../../../api/routes'
import {
  getUlaSlotsForVisit,
  ulaCompleteVisitChoice,
  ulaLegacySecondVisit,
  fetchUlaSurveyById,
  downloadUlaImagesZip,
  mapSurveyToDetailsRecord,
  buildMapsUrl,
  formatGpsDistance,
  updateUlaApproval,
} from './ulaHelpers'
import { ulaVisitCompleteNote } from './ulaDashboardReports'
import { userCanManageAllWork, userIsAdmin, userSeesAllPortalData } from '../../../utils/userRoles'
import { UlaSitePaymentEditor } from './BiharUlaPayments'
import {
  AMC_DOC_APPROVAL,
  getAmcApprovalBadgeClass,
  getAmcApprovalLabel,
} from '../../../utils/amcApproval'
import { getApiErrorMessage } from '../../../utils/apiError'
import { resolveUploadUrl } from '../../../utils/uploadUrl'
import UlaPhotoLightbox from './UlaPhotoLightbox'
import UlaConsentUpload from './UlaConsentUpload'
import '../../../styles/bihar-ula.css'

const DetailItem = ({ label, value, highlight = false }) => (
  <div className="col-lg-4 col-md-6">
    <div
      className="h-100 px-3 py-3 rounded-3"
      style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}
    >
      <div className="fs-11 text-muted mb-1 text-uppercase fw-semibold">{label}</div>
      <div
        className={`fs-13 ${highlight ? 'fw-bold text-primary' : 'fw-semibold text-dark'} text-break`}
      >
        {value == null || value === '' ? '—' : value}
      </div>
    </div>
  </div>
)

const GpsDetailValue = ({ latitude, longitude }) => {
  const lat = latitude != null && latitude !== '' ? Number(latitude) : NaN
  const lng = longitude != null && longitude !== '' ? Number(longitude) : NaN
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return '—'
  const text = `${lat.toFixed(6)}, ${lng.toFixed(6)}`
  const mapUrl = buildMapsUrl(lat, lng)
  if (!mapUrl) return text
  return (
    <a
      href={mapUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="ula-gps-link text-decoration-none"
    >
      {text}
    </a>
  )
}

const BiharUlaDetails = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const recordId = searchParams.get('id')

  const [record, setRecord] = useState(location.state?.row || null)
  const [selectedPhoto, setSelectedPhoto] = useState(null)
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(Boolean(recordId && !location.state?.row))
  const [surveyRaw, setSurveyRaw] = useState(null)
  const [actionId, setActionId] = useState(null)
  const [actionError, setActionError] = useState('')
  const [zipBusy, setZipBusy] = useState(false)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [rejectRemarks, setRejectRemarks] = useState('')
  const [rejectRemarksError, setRejectRemarksError] = useState('')
  const isAdmin = userSeesAllPortalData()
  const canManageAll = userCanManageAllWork()

  useEffect(() => {
    if (!recordId) return

    let cancelled = false
    setLoading(true)
    fetchUlaSurveyById(recordId)
      .then((survey) => {
        if (cancelled) return
        setSurveyRaw(survey)
        const mapped = mapSurveyToDetailsRecord(survey)
        if (mapped) setRecord(mapped)
        else setLoadError('Record not found.')
      })
      .catch(() => {
        if (!cancelled) setLoadError('Failed to load ULA record from server.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [recordId])

  const patchApproval = (status, remarks) => {
    setRecord((prev) =>
      prev
        ? { ...prev, approvalStatus: Number(status), approvalRemarks: remarks || '' }
        : prev
    )
  }

  const handleApprove = async () => {
    if (!record?.visitsReady || !record?.id) return
    const result = await Swal.fire({
      title: 'Approve this ULA survey?',
      text: `CA ${record.caNumber || record.id} — ${record.caName || ''}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Approve',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
    })
    if (!result.isConfirmed) return
    setActionId(record.id)
    setActionError('')
    try {
      await updateUlaApproval(record.id, AMC_DOC_APPROVAL.APPROVED)
      patchApproval(AMC_DOC_APPROVAL.APPROVED, '')
    } catch (err) {
      setActionError(getApiErrorMessage(err, 'Could not approve this ULA survey.'))
    } finally {
      setActionId(null)
    }
  }

  const openReject = () => {
    setRejectOpen(true)
    setRejectRemarks('')
    setRejectRemarksError('')
  }

  const closeReject = () => {
    if (actionId) return
    setRejectOpen(false)
    setRejectRemarks('')
    setRejectRemarksError('')
  }

  const submitReject = async () => {
    const remarks = rejectRemarks.trim()
    if (!remarks) {
      setRejectRemarksError('Remarks are required to reject.')
      return
    }
    if (!record?.id) return
    setActionId(record.id)
    setActionError('')
    setRejectRemarksError('')
    try {
      await updateUlaApproval(record.id, AMC_DOC_APPROVAL.REJECTED, remarks)
      patchApproval(AMC_DOC_APPROVAL.REJECTED, remarks)
      setRejectOpen(false)
      setRejectRemarks('')
    } catch (err) {
      setRejectRemarksError(getApiErrorMessage(err, 'Could not reject this ULA survey.'))
    } finally {
      setActionId(null)
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader />
        <div className="main-content">
          <div className="card border-0 shadow-sm">
            <div className="card-body text-center py-5 text-muted">Loading ULA record…</div>
          </div>
        </div>
      </>
    )
  }

  if (!record) {
    return (
      <>
        <PageHeader />
        <div className="main-content">
          <div className="card border-0 shadow-sm">
            <div className="card-body text-center py-5">
              <h5 className="text-dark">Record not found</h5>
              <p className="text-muted fs-13">
                {loadError || 'The requested Bihar ULA record could not be loaded.'}
              </p>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                onClick={() => navigate(pages.bihar.ulaList || '/bihar/ula/list')}
              >
                <FiArrowLeft size={13} /> Back to list
              </button>
            </div>
          </div>
        </div>
      </>
    )
  }

  const fullLocation = [record.village, record.panchayat, record.block, record.district]
    .filter(Boolean)
    .join(', ')

  const completeChoice = record.completeVisit ?? ulaCompleteVisitChoice(record)
  const firstVisitSlots = getUlaSlotsForVisit('1st Visit', {
    completeVisit:
      completeChoice === true ||
      (completeChoice == null && Boolean(record.images?.acdb || record.images?.system_wiring)),
  }).filter((slot) => !slot.whenCompleteVisit || record.images?.[slot.key])
  const secondVisitSlots = getUlaSlotsForVisit('2nd Visit', {
    deferredVisit: completeChoice === false,
    legacySecondVisit: ulaLegacySecondVisit({
      complete_visit: completeChoice,
      system_img_url: record.images?.system_wiring,
    }),
    includeCapturedDeferred: true,
    acdbAlreadyCaptured: Boolean(record.images?.acdb),
    systemAlreadyCaptured: Boolean(record.images?.system_wiring),
    solarAlreadyCaptured: Boolean(record.images?.solar_meter_v1),
    inverterAlreadyCaptured: Boolean(record.images?.inverter_qr && record.serialNumbers?.inverter_qr),
  }).filter((slot) => record.images?.[slot.key])
  const hasSecondVisitPhotos =
    record.secondVisitComplete ||
    secondVisitSlots.some((slot) => record.images?.[slot.key])

  const secondVisitPending = Boolean(record.secondVisitPending)

  const photoCount =
    Object.values(record.images || {}).filter(Boolean).length +
    (record.consentFormUrl ? 1 : 0) +
    (record.simImgUrl ? 1 : 0)

  const renderPhotoGrid = (slots) =>
    slots.map((slot, index) => {
      const imgRaw = slot.image ?? record.images?.[slot.key]
      const imgData = imgRaw ? resolveUploadUrl(imgRaw) || imgRaw : null
      const serial = slot.serial ?? record.serialNumbers?.[slot.key]
      const serialLabel = slot.serialLabel || 'Serial'
      const isPdf = imgData && /\.pdf($|\?)/i.test(imgData)

      return (
        <div key={slot.id} className="col-lg-4 col-md-6">
          <div className="ula-photo-card">
            <div className="ula-photo-card-head">
              <span className="fs-12 fw-bold text-dark text-truncate" title={slot.title}>
                {index + 1}. {slot.title}
              </span>
              <span className={`badge ${slot.badgeClass} fs-10`}>{slot.badge}</span>
            </div>
            {imgData ? (
              <>
                {isPdf ? (
                  <a className="ula-photo-frame d-flex align-items-center justify-content-center text-decoration-none" href={imgData} target="_blank" rel="noreferrer">
                    <span className="fs-12 fw-semibold">Open consent form</span>
                  </a>
                ) : (
                  <div
                    className="ula-photo-frame"
                    onClick={() => setSelectedPhoto({ src: imgData, title: slot.title })}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') setSelectedPhoto({ src: imgData, title: slot.title })
                    }}
                  >
                    <img src={imgData} alt={slot.title} />
                    <div
                      className="position-absolute top-0 end-0 m-2 bg-dark bg-opacity-75 text-white rounded p-1"
                      title="Enlarge"
                    >
                      <FiMaximize2 size={13} />
                    </div>
                  </div>
                )}
                {serial ? (
                  <div className="p-2 fs-11 border-top bg-light">
                    <span className="text-muted">{serialLabel}: </span>
                    <span className="font-monospace fw-semibold">{serial}</span>
                  </div>
                ) : null}
              </>
            ) : (
              <>
                <div className="ula-photo-empty">
                  <FiCamera size={22} className="mb-2 opacity-50" />
                  <span className="fs-12">Not uploaded</span>
                </div>
                {serial ? (
                  <div className="p-2 fs-11 border-top bg-light">
                    <span className="text-muted">{serialLabel}: </span>
                    <span className="font-monospace fw-semibold">{serial}</span>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      )
    })

  return (
    <>
      <PageHeader />
      <div className="main-content">
        <div className="card border-0 shadow-sm overflow-hidden">
          <div className="ula-detail-hero">
            <div className="d-flex flex-wrap justify-content-between align-items-start gap-3">
              <div>
                <button
                  type="button"
                  className="btn btn-sm btn-light mb-3 d-inline-flex align-items-center gap-1"
                  onClick={() => navigate(pages.bihar.ulaList || '/bihar/ula/list')}
                >
                  <FiArrowLeft size={14} /> Back to list
                </button>
                <div className="ula-detail-hero-title">CA {record.caNumber || record.id}</div>
                {ulaVisitCompleteNote(record) ? (
                  <div className="fs-12 text-success fw-semibold mt-1">{ulaVisitCompleteNote(record)}</div>
                ) : null}
                <div className="ula-detail-hero-sub">
                  {record.caName}
                  {fullLocation ? ` · ${fullLocation}` : ''}
                </div>
                <div className="ula-detail-chip-row">
                  <span className="ula-detail-chip">
                    <FiCalendar size={12} /> 1st: {record.firstVisitAtDisplay || record.surveyDate}
                  </span>
                  {record.secondVisitAtDisplay && (
                    <span className="ula-detail-chip">
                      <FiCalendar size={12} /> 2nd: {record.secondVisitAtDisplay}
                    </span>
                  )}
                  {record.beneficiaryContact && record.beneficiaryContact !== '-' && (
                    <span className="ula-detail-chip">
                      <FiPhone size={12} /> {record.beneficiaryContact}
                    </span>
                  )}
                  <button
                    type="button"
                    className="ula-detail-chip"
                    disabled={!photoCount || zipBusy}
                    onClick={async () => {
                      setZipBusy(true)
                      setActionError('')
                      try {
                        await downloadUlaImagesZip(record.id, record.caNumber)
                      } catch {
                        setActionError('Could not download the survey photos and documents.')
                      } finally {
                        setZipBusy(false)
                      }
                    }}
                  >
                    <FiCamera size={12} /> {zipBusy ? 'Preparing ZIP…' : `${photoCount} photos`}
                  </button>
                  <span className="ula-detail-chip">
                    <FiUser size={12} /> 1st visit: {record.createdByName || '—'}
                  </span>
                  <span className="ula-detail-chip">
                    <FiUser size={12} /> 2nd visit:{' '}
                    {record.secondVisitSurveyor ||
                      record.secondVisitByName ||
                      (record.secondVisitById
                        ? `User #${record.secondVisitById}`
                        : secondVisitPending
                          ? 'Pending'
                          : '—')}
                  </span>
                  <span
                    className={`ula-detail-chip ${
                      record.secondVisitComplete ? 'text-success' : ''
                    }`}
                  >
                    {record.visitType}
                  </span>
                  <span className={`badge ${getAmcApprovalBadgeClass(record.approvalStatus ?? 0)}`}>
                    {getAmcApprovalLabel(record.approvalStatus ?? 0)}
                  </span>
                </div>
              </div>
              <div className="d-flex flex-column gap-2 align-items-stretch">
                {canManageAll ? (
                  <div className="ula-decision">
                    {record.approvalStatus === AMC_DOC_APPROVAL.APPROVED ? (
                      <span className="ula-decision-state ula-decision-state--approved">
                        Approved
                      </span>
                    ) : record.visitsReady ? (
                      <button
                        type="button"
                        className="ula-decision-btn ula-decision-btn--approve"
                        disabled={actionId === record.id}
                        onClick={handleApprove}
                        title="Approve this finished site"
                      >
                        <FiCheck size={13} aria-hidden />
                        Approve
                      </button>
                    ) : null}
                    {record.approvalStatus === AMC_DOC_APPROVAL.REJECTED ? (
                      <span className="ula-decision-state ula-decision-state--rejected">
                        Rejected
                      </span>
                    ) : (
                      <button
                        type="button"
                        className="ula-decision-btn ula-decision-btn--reject"
                        disabled={actionId === record.id}
                        onClick={openReject}
                        title="Reject survey"
                      >
                        <FiX size={13} aria-hidden />
                        Reject
                      </button>
                    )}
                  </div>
                ) : null}
                {actionError ? <div className="fs-12 text-danger">{actionError}</div> : null}
                {secondVisitPending && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() =>
                      navigate(`${pages.bihar.ulaForm}?visit=2&id=${record.id}`)
                    }
                  >
                    Complete 2nd visit
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => navigate(pages.bihar.ulaForm || '/bihar/ula/form')}
                >
                  New 1st visit
                </button>
              </div>
            </div>
          </div>

          {userIsAdmin() ? (
            <UlaSitePaymentEditor
              surveyId={record.id}
              counted={record.approvalStatus === AMC_DOC_APPROVAL.APPROVED}
            />
          ) : null}

          <div className="ula-detail-section">
            <h6 className="fw-bold mb-3 d-flex align-items-center gap-2">
              <FiUser size={16} className="text-primary" /> Consumer & location
            </h6>
            <div className="row g-3">
              <DetailItem label="CA number" value={record.caNumber} highlight />
              <DetailItem label="CA / beneficiary name" value={record.caName} />
              <DetailItem label="Beneficiary contact" value={record.beneficiaryContact} />
              <DetailItem label="District" value={record.district} />
              <DetailItem label="Block" value={record.block} />
              <DetailItem label="Panchayat" value={record.panchayat} />
              <DetailItem label="Village" value={record.village} />
              <DetailItem label="1st visit survey by" value={record.createdByName || '—'} />
              <DetailItem
                label="2nd visit survey by"
                value={
                  record.secondVisitSurveyor ||
                  record.secondVisitByName ||
                  (record.secondVisitById
                    ? `User #${record.secondVisitById}`
                    : secondVisitPending
                      ? 'Pending'
                      : '—')
                }
              />
            </div>
          </div>

          {(record.approvalRemarks || record.approvalBy) && (
            <div className="ula-detail-section">
              <h6 className="fw-bold mb-3">Approval</h6>
              <div className="row g-3">
                <DetailItem
                  label="Status"
                  value={getAmcApprovalLabel(record.approvalStatus ?? 0)}
                />
                {record.approvalRemarks ? (
                  <DetailItem label="Remarks" value={record.approvalRemarks} />
                ) : null}
                {record.approvalBy ? (
                  <DetailItem label="Approved / rejected by" value={record.approvalBy} />
                ) : null}
              </div>
            </div>
          )}

          {(record.visit1Remarks || record.visit2Remarks) && (
            <div className="ula-detail-section">
              <h6 className="fw-bold mb-3 d-flex align-items-center gap-2">
                <FiPaperclip size={16} className="text-primary" /> Survey remarks
              </h6>
              <div className="row g-3">
                {record.visit1Remarks ? (
                  <DetailItem label="1st visit remarks" value={record.visit1Remarks} />
                ) : null}
                {record.visit2Remarks ? (
                  <DetailItem label="2nd visit remarks" value={record.visit2Remarks} />
                ) : null}
              </div>
            </div>
          )}

          <div className="ula-detail-section">
            <h6 className="fw-bold mb-3 d-flex align-items-center gap-2">
              <FiCalendar size={16} className="text-primary" /> Visit date, time & GPS
            </h6>
            <div className="row g-3">
              <DetailItem
                label="1st visit date & time"
                value={record.firstVisitAtDisplay || '—'}
              />
              <DetailItem
                label="2nd visit date & time"
                value={record.secondVisitAtDisplay || '—'}
              />
              <DetailItem
                label="1st visit GPS"
                value={
                  <GpsDetailValue latitude={record.latitude} longitude={record.longitude} />
                }
              />
              <DetailItem
                label="2nd visit GPS"
                value={
                  <GpsDetailValue latitude={record.latitude2} longitude={record.longitude2} />
                }
              />
              {record.secondVisitComplete ? (
                <DetailItem
                  label="Distance between visits"
                  value={formatGpsDistance(
                    record.latitude,
                    record.longitude,
                    record.latitude2,
                    record.longitude2
                  )}
                />
              ) : null}
            </div>
          </div>

          <div className="ula-detail-section">
            <h6 className="fw-bold mb-3 d-flex align-items-center gap-2">
              <FiCpu size={16} className="text-primary" /> Equipment serial numbers
            </h6>
            <div className="row g-3">
              {[
                { label: 'Panel 1', value: record.serialNumbers?.panel1_qr },
                { label: 'Panel 2', value: record.serialNumbers?.panel2_qr },
                { label: 'Inverter', value: record.serialNumbers?.inverter_qr },
                { label: 'IMEI', value: record.imeiNo },
              ].map(({ label, value }) => (
                <div key={label} className="col-md-4">
                  <div className="ula-serial-card">
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <span className="fs-12 fw-bold">{label}</span>
                      <span className="badge bg-soft-warning text-warning fs-10">QR</span>
                    </div>
                    <div className="ula-serial-value">
                      {value || '—'}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(isAdmin || record.consentFormUrl || record.imeiNo || record.simImgUrl) ? (
            <div className="ula-detail-section">
              <div className="d-flex justify-content-between align-items-center gap-2 mb-3">
                <h6 className="fw-bold mb-0 d-flex align-items-center gap-2">
                  <FiPaperclip size={16} className="text-primary" /> Consent, IMEI, and SIM
                </h6>
                {userIsAdmin() ? (
                  <UlaConsentUpload
                    id={record.id}
                    caNumber={record.caNumber}
                    imei={record.imeiNo}
                    consentUrl={record.consentFormUrl}
                    simUrl={record.simImgUrl}
                    disabled={actionId === record.id}
                    onError={setActionError}
                    onUploaded={(survey) => {
                      setRecord((prev) =>
                        prev
                          ? {
                              ...prev,
                              consentFormUrl: survey?.consent_form_url || '',
                              imeiNo: survey?.imei_no || '',
                              simImgUrl: survey?.sim_img_url || '',
                            }
                          : prev
                      )
                    }}
                  />
                ) : null}
              </div>
              <p className="fs-12 text-muted mb-3">Tap a photo to view full size</p>
              <div className="row g-3">
                {renderPhotoGrid([
                  {
                    id: 'consent_form',
                    title: 'Consent form',
                    badge: 'Document',
                    badgeClass: 'bg-soft-primary text-primary',
                    image: record.consentFormUrl,
                  },
                  {
                    id: 'sim_img',
                    title: 'SIM photo',
                    badge: 'SIM',
                    badgeClass: 'bg-soft-info text-info',
                    image: record.simImgUrl,
                    serial: record.imeiNo,
                    serialLabel: 'IMEI',
                  },
                ])}
              </div>
            </div>
          ) : null}

          <div className="ula-detail-section">
            <h6 className="fw-bold mb-1 d-flex align-items-center gap-2">
              <FiCamera size={16} className="text-primary" /> 1st visit photos
            </h6>
            <p className="fs-12 text-muted mb-3">Tap a photo to view full size</p>
            <div className="row g-3">{renderPhotoGrid(firstVisitSlots)}</div>
          </div>

          {hasSecondVisitPhotos && (
            <div className="ula-detail-section">
              <h6 className="fw-bold mb-1 d-flex align-items-center gap-2">
                <FiMapPin size={16} className="text-success" /> 2nd visit photos
              </h6>
              <p className="fs-12 text-muted mb-3">Photos captured on the 2nd visit</p>
              <div className="row g-3">{renderPhotoGrid(secondVisitSlots)}</div>
            </div>
          )}
        </div>
      </div>

      <UlaPhotoLightbox
        photo={selectedPhoto}
        onClose={() => setSelectedPhoto(null)}
        downloadPrefix={record.caNumber || 'ula'}
      />

      {canManageAll && rejectOpen ? (
        <>
          <div className="modal-backdrop fade show" style={{ zIndex: 100000 }} />
          <div
            className="modal fade show d-block"
            style={{ zIndex: 100001 }}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="ula-detail-reject-title"
          >
            <div className="modal-dialog modal-dialog-centered">
              <div className="modal-content">
                <div className="modal-header">
                  <h5 className="modal-title" id="ula-detail-reject-title">
                    Reject ULA survey
                  </h5>
                  <button
                    type="button"
                    className="btn-close"
                    aria-label="Close"
                    onClick={closeReject}
                    disabled={Boolean(actionId)}
                  />
                </div>
                <div className="modal-body">
                  <p className="fs-13 text-muted mb-3">
                    CA {record.caNumber || record.id}
                    {record.caName ? ` — ${record.caName}` : ''}
                  </p>
                  <label className="form-label" htmlFor="ula-detail-reject-remarks">
                    Remarks <span className="text-danger">*</span>
                  </label>
                  <textarea
                    id="ula-detail-reject-remarks"
                    className={`form-control${rejectRemarksError ? ' is-invalid' : ''}`}
                    rows={4}
                    value={rejectRemarks}
                    placeholder="Write the reason for rejection"
                    onChange={(e) => {
                      setRejectRemarks(e.target.value)
                      if (rejectRemarksError) setRejectRemarksError('')
                    }}
                    autoFocus
                  />
                  {rejectRemarksError ? (
                    <div className="invalid-feedback d-block">{rejectRemarksError}</div>
                  ) : null}
                </div>
                <div className="modal-footer">
                  <button
                    type="button"
                    className="btn btn-light"
                    onClick={closeReject}
                    disabled={Boolean(actionId)}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-warning"
                    onClick={submitReject}
                    disabled={Boolean(actionId)}
                  >
                    {actionId ? 'Rejecting…' : 'Reject'}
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

export default BiharUlaDetails
