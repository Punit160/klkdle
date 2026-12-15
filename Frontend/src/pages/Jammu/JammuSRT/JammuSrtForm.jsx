import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import CameraCapture from '@/components/shared/CameraCapture'
import SelectDropdown from '@/components/shared/SelectDropdown'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { getApiErrorMessage } from '../../../utils/apiError'
import { dataUrlToUploadFile } from '../../Bihar/BiharULA/ulaHelpers'
import {
  BILL_REASONS,
  CHECKLIST_ITEMS,
  METER_OPTIONS,
  METER_REASONS,
  PHOTO_FIELDS,
  capacityKw,
  emptyChecklist,
} from './jammuSrtShared'
import '../../../styles/camera-capture.css'
import '../../../styles/jammu-srt.css'

const emptySite = {
  site_name: '',
  site_code: '',
  state: '',
  district: '',
  block: '',
  village: '',
  address: '',
  capacity: '',
}

const JammuSrtForm = () => {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [addingNew, setAddingNew] = useState(false)
  const [sites, setSites] = useState([])
  const [assignedOnly, setAssignedOnly] = useState(true)
  const [sitesError, setSitesError] = useState('')
  const [sitesLoading, setSitesLoading] = useState(false)
  const [stateFilter, setStateFilter] = useState('')
  const [selectedSite, setSelectedSite] = useState(null)
  const [manual, setManual] = useState(emptySite)
  const [caretakerName, setCaretakerName] = useState('')
  const [caretakerPhone, setCaretakerPhone] = useState('')
  const [consumerNumber, setConsumerNumber] = useState('')
  const [consumerUnavailable, setConsumerUnavailable] = useState(false)
  const [meterType, setMeterType] = useState('')
  const [meterReason, setMeterReason] = useState('')
  const [sanctionedLoad, setSanctionedLoad] = useState('')
  const [loadUnavailable, setLoadUnavailable] = useState(false)
  const [billAvailable, setBillAvailable] = useState('')
  const [billReason, setBillReason] = useState('')
  const [checklist, setChecklist] = useState(emptyChecklist)
  const [photos, setPhotos] = useState({})
  const [gps, setGps] = useState(null)
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    let cancelled = false
    setSitesLoading(true)
    setSitesError('')
    localApi
      .get(api.jammuSrt.sites)
      .then((res) => {
        if (cancelled) return
        setSites(Array.isArray(res?.data?.data) ? res.data.data : [])
        setAssignedOnly(Boolean(res?.data?.assigned_only))
      })
      .catch((err) => {
        if (cancelled) return
        setSites([])
        setSitesError(getApiErrorMessage(err, 'Could not load installed sites.'))
      })
      .finally(() => {
        if (!cancelled) setSitesLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    const siteId = params.get('site')
    if (!siteId || !sites.length) return
    const site = sites.find((item) => String(item.id) === siteId)
    if (!site) return
    setAddingNew(false)
    setStateFilter(String(site.state || '').toLowerCase())
    setSelectedSite(site)
  }, [params, sites])

  const capacity = addingNew ? manual.capacity : selectedSite?.capacity || ''
  const fireRequired =
    (capacityKw(capacity) != null && capacityKw(capacity) > 10) ||
    checklist.fire_safety?.status === 'yes'
  const meterPhotoRequired = meterType === 'smart' || meterType === 'old'
  const billPhotoRequired = billAvailable === 'yes'

  const stateOptions = useMemo(() => {
    const labels = { jammu: 'Jammu', kashmir: 'Kashmir' }
    const found = [...new Set(sites.map((site) => String(site.state || '').toLowerCase()).filter(Boolean))]
    found.sort((a, b) => {
      const order = ['jammu', 'kashmir']
      const left = order.indexOf(a)
      const right = order.indexOf(b)
      if (left === -1 && right === -1) return a.localeCompare(b)
      if (left === -1) return 1
      if (right === -1) return -1
      return left - right
    })
    return found.map((value) => ({
      value,
      label: labels[value] || value,
      count: sites.filter((site) => String(site.state || '').toLowerCase() === value).length,
    }))
  }, [sites])

  const visibleSites = useMemo(() => {
    if (!stateFilter) return []
    return sites
      .filter((site) => String(site.state || '').toLowerCase() === stateFilter)
      .slice()
      .sort((a, b) => String(a.site_name || '').localeCompare(String(b.site_name || '')))
  }, [sites, stateFilter])

  const siteOptions = useMemo(
    () =>
      visibleSites.map((site) => ({
        value: String(site.id),
        label: [site.site_code, site.site_name, site.department, site.district].filter(Boolean).join(', '),
        site,
      })),
    [visibleSites]
  )

  const setCheck = (key, patch) => {
    setChecklist((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }))
  }

  const photoRequired = (key) => {
    if (key === 'fire_safety') return fireRequired
    if (key === 'meter') return meterPhotoRequired
    if (key === 'bill') return billPhotoRequired
    return PHOTO_FIELDS.find((item) => item.key === key)?.required
  }

  const submit = async (event) => {
    event.preventDefault()
    if (submitting) return
    setSubmitError('')

    if (assignedOnly && addingNew) {
      setSubmitError('You can survey only the installed sites assigned to you.')
      return
    }
    if (!addingNew && !selectedSite) {
      setSubmitError(
        assignedOnly
          ? 'Select an installed site assigned to you.'
          : 'Select an installed site, or add the site if it is not in the list.'
      )
      return
    }
    if (addingNew && !manual.site_name.trim()) {
      setSubmitError('Enter the site name.')
      return
    }
    if (addingNew && !manual.state) {
      setSubmitError('Select Jammu or Kashmir for the new site.')
      return
    }
    if (addingNew && !manual.district.trim()) {
      setSubmitError('Enter the district for the new site.')
      return
    }
    if (!caretakerName.trim() || caretakerPhone.replace(/\D/g, '').length !== 10) {
      setSubmitError('Enter the caretaker name and a 10-digit phone number.')
      return
    }
    if (!meterType) {
      setSubmitError('Select the meter type.')
      return
    }
    if (meterType === 'none' && !meterReason) {
      setSubmitError('Select why the meter is not present.')
      return
    }
    if (billAvailable !== 'yes' && billAvailable !== 'no') {
      setSubmitError('Say whether the latest electricity bill is available.')
      return
    }
    if (billAvailable === 'no' && !billReason) {
      setSubmitError('Select why the bill is not available.')
      return
    }
    if (!consumerUnavailable && !consumerNumber.trim()) {
      setSubmitError('Enter the consumer number, or mark it not available.')
      return
    }
    if (!loadUnavailable && !sanctionedLoad.trim()) {
      setSubmitError('Enter the sanctioned load, or mark it not available.')
      return
    }
    for (const item of CHECKLIST_ITEMS) {
      if (checklist[item.key]?.status !== 'yes' && checklist[item.key]?.status !== 'no') {
        setSubmitError(`Mark Yes or No for ${item.label}.`)
        return
      }
    }
    for (const item of PHOTO_FIELDS) {
      if (photoRequired(item.key) && !photos[item.key]) {
        setSubmitError(`Photo is required: ${item.label}.`)
        return
      }
    }

    if (!gps?.latitude || !gps?.longitude) {
      setSubmitError('Take a site photo so the visit latitude and longitude are saved.')
      return
    }

    setSubmitting(true)
    try {
      const location = gps
      const fd = new FormData()
      fd.append('survey_kind', 'post')
      fd.append('caretaker_name', caretakerName.trim())
      fd.append('caretaker_phone', caretakerPhone.replace(/\D/g, '').slice(0, 10))
      fd.append('consumer_number', consumerUnavailable ? '' : consumerNumber.trim())
      fd.append('consumer_unavailable', consumerUnavailable ? '1' : '0')
      fd.append('meter_type', meterType)
      fd.append('meter_absent_reason', meterType === 'none' ? meterReason : '')
      fd.append('sanctioned_load', loadUnavailable ? '' : sanctionedLoad.trim())
      fd.append('load_unavailable', loadUnavailable ? '1' : '0')
      fd.append('bill_available', billAvailable === 'yes' ? '1' : '0')
      fd.append('bill_absent_reason', billAvailable === 'yes' ? '' : billReason)
      fd.append('latitude', location.latitude)
      fd.append('longitude', location.longitude)
      fd.append(
        'checklist',
        JSON.stringify(
          Object.fromEntries(
            CHECKLIST_ITEMS.map((item) => [
              item.key,
              {
                status: checklist[item.key].status,
                remarks: checklist[item.key].remarks || '',
              },
            ])
          )
        )
      )
      if (addingNew) {
        Object.entries(manual).forEach(([key, value]) => fd.append(key, value.trim()))
      } else {
        fd.append('site', JSON.stringify(selectedSite))
      }
      for (const item of PHOTO_FIELDS) {
        if (!photos[item.key]) continue
        const file = await dataUrlToUploadFile(photos[item.key], `${item.key}.jpg`)
        fd.append(item.key, file)
      }
      const res = await localApi.post(api.jammuSrt.store, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000,
      })
      const id = res?.data?.data?.id
      navigate(id ? `${pages.jammu.srtDetails}?id=${id}` : pages.jammu.srtList)
    } catch (err) {
      setSubmitError(getApiErrorMessage(err, 'Could not save the survey.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader />
      <div className="main-content">
        <div className="row">
          <div className="col-12">
            <div className="card">
              <div className="card-body">
                <h4 className="mb-1">J&K SRT Survey</h4>
                <p className="text-muted mb-3">
                  {assignedOnly
                    ? `Choose one of the ${sites.length} installed site${sites.length === 1 ? '' : 's'} assigned to you.`
                    : 'Choose an installed site from Jammu or Kashmir. If the site is not in the list, add it here.'}{' '}
                  Keep GPS on before taking photos. A site that already has a pending or approved survey can be surveyed again only after that survey is rejected.
                </p>

                <form onSubmit={submit}>
                  <div className="mb-4">
                      {sitesLoading ? <p className="text-muted">Loading installed sites…</p> : null}
                      {sitesError ? <div className="alert alert-warning">{sitesError}</div> : null}
                      {!sitesLoading && !sitesError && assignedOnly && sites.length === 0 ? (
                        <div className="alert alert-info">
                          No J&K SRT sites are assigned to you yet. An admin or manager assigns the sites you can survey.
                        </div>
                      ) : null}
                      <div className="row g-3">
                        <div className="col-md-4">
                          <label className="form-label">State</label>
                          <select
                            className="form-select"
                            value={stateFilter}
                            disabled={addingNew}
                            onChange={(event) => {
                              setStateFilter(event.target.value)
                              setSelectedSite(null)
                            }}
                          >
                            <option value="">Select state</option>
                            {stateOptions.map((item) => (
                              <option key={item.value} value={item.value}>
                                {item.label} ({item.count})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-md-8">
                          <label className="form-label">Installed site</label>
                          {stateFilter && !addingNew ? (
                            <SelectDropdown
                              key={stateFilter}
                              className="srt-site-select"
                              options={siteOptions}
                              selectedOption={
                                selectedSite
                                  ? siteOptions.find((option) => option.value === String(selectedSite.id))
                                  : null
                              }
                              onSelectOption={(option) => setSelectedSite(option?.site || null)}
                              listAction={
                                assignedOnly
                                  ? undefined
                                  : {
                                      label: 'Site is not in the list? Add it',
                                      onSelect: () => {
                                        setAddingNew(true)
                                        setSelectedSite(null)
                                      },
                                    }
                              }
                            />
                          ) : (
                            <select className="form-select" disabled defaultValue="">
                              <option value="">{addingNew ? 'Adding a site that is not in the list' : 'Select a state first'}</option>
                            </select>
                          )}
                        </div>
                      </div>
                      {selectedSite ? (
                        <div className="border rounded p-3 mt-3 bg-light">
                          <strong>{selectedSite.site_name}</strong>
                          <div className="text-muted">
                            {[
                              selectedSite.state === 'kashmir' ? 'Kashmir' : selectedSite.state === 'jammu' ? 'Jammu' : selectedSite.state,
                              selectedSite.site_code,
                              selectedSite.district,
                              selectedSite.block,
                              selectedSite.village,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                          {selectedSite.department ? <div>Department: {selectedSite.department}</div> : null}
                          {selectedSite.ca_no ? <div>CA number: {selectedSite.ca_no}</div> : null}
                          {selectedSite.capacity ? <div>Capacity: {selectedSite.capacity} kW</div> : null}
                          {selectedSite.vendor_name ? <div>Vendor: {selectedSite.vendor_name}</div> : null}
                          {selectedSite.installation_date ? (
                            <div>Installation: {selectedSite.installation_date}</div>
                          ) : null}
                        </div>
                      ) : null}
                      {assignedOnly ? null : (
                      <button
                        type="button"
                        className="srt-add-site"
                        onClick={() => {
                          setAddingNew((current) => !current)
                          setSelectedSite(null)
                        }}
                      >
                        {addingNew ? 'Choose a site from the list' : 'Site is not in the list? Add it'}
                      </button>
                      )}
                      {addingNew && !assignedOnly ? (
                        <div className="row g-3 mt-1">
                          <div className="col-md-6">
                            <label className="form-label">Site / building name</label>
                            <input className="form-control" value={manual.site_name} onChange={(e) => setManual({ ...manual, site_name: e.target.value })} />
                          </div>
                          <div className="col-md-6">
                            <label className="form-label">Site code, if any</label>
                            <input className="form-control" value={manual.site_code} onChange={(e) => setManual({ ...manual, site_code: e.target.value })} />
                          </div>
                          <div className="col-md-4">
                            <label className="form-label">State</label>
                            <select className="form-select" value={manual.state} onChange={(e) => setManual({ ...manual, state: e.target.value })}>
                              <option value="">Select state</option>
                              <option value="jammu">Jammu</option>
                              <option value="kashmir">Kashmir</option>
                            </select>
                          </div>
                          <div className="col-md-4">
                            <label className="form-label">District</label>
                            <input className="form-control" value={manual.district} onChange={(e) => setManual({ ...manual, district: e.target.value })} />
                          </div>
                          <div className="col-md-4">
                            <label className="form-label">Block</label>
                            <input className="form-control" value={manual.block} onChange={(e) => setManual({ ...manual, block: e.target.value })} />
                          </div>
                          <div className="col-md-4">
                            <label className="form-label">Village</label>
                            <input className="form-control" value={manual.village} onChange={(e) => setManual({ ...manual, village: e.target.value })} />
                          </div>
                          <div className="col-md-4">
                            <label className="form-label">Address</label>
                            <input className="form-control" value={manual.address} onChange={(e) => setManual({ ...manual, address: e.target.value })} />
                          </div>
                          <div className="col-md-4">
                            <label className="form-label">Capacity (kW)</label>
                            <input className="form-control" value={manual.capacity} onChange={(e) => setManual({ ...manual, capacity: e.target.value })} placeholder="Example: 10" />
                          </div>
                        </div>
                      ) : null}
                    </div>

                  <h5 className="mb-3">Caretaker, meter and bill</h5>
                  <div className="row g-3 mb-4">
                    <div className="col-md-6">
                      <label className="form-label">Caretaker name</label>
                      <input className="form-control" value={caretakerName} onChange={(e) => setCaretakerName(e.target.value)} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Caretaker phone</label>
                      <input className="form-control" inputMode="numeric" value={caretakerPhone} onChange={(e) => setCaretakerPhone(e.target.value)} />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Meter type</label>
                      <select className="form-select" value={meterType} onChange={(e) => setMeterType(e.target.value)}>
                        <option value="">Select</option>
                        {METER_OPTIONS.map((item) => (
                          <option key={item.value} value={item.value}>{item.label}</option>
                        ))}
                      </select>
                    </div>
                    {meterType === 'none' ? (
                      <div className="col-md-8">
                        <label className="form-label">Why is there no meter?</label>
                        <select className="form-select" value={meterReason} onChange={(e) => setMeterReason(e.target.value)}>
                          <option value="">Select</option>
                          {METER_REASONS.map((item) => (
                            <option key={item.value} value={item.value}>{item.label}</option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                    <div className="col-md-4">
                      <label className="form-label">Latest bill available?</label>
                      <select className="form-select" value={billAvailable} onChange={(e) => setBillAvailable(e.target.value)}>
                        <option value="">Select</option>
                        <option value="yes">Yes</option>
                        <option value="no">Bill not available</option>
                      </select>
                    </div>
                    {billAvailable === 'no' ? (
                      <div className="col-md-8">
                        <label className="form-label">Why is the bill not available?</label>
                        <select className="form-select" value={billReason} onChange={(e) => setBillReason(e.target.value)}>
                          <option value="">Select</option>
                          {BILL_REASONS.map((item) => (
                            <option key={item.value} value={item.value}>{item.label}</option>
                          ))}
                        </select>
                      </div>
                    ) : null}
                    <div className="col-md-6">
                      <label className="form-label">Consumer number</label>
                      <input className="form-control" value={consumerNumber} disabled={consumerUnavailable} onChange={(e) => setConsumerNumber(e.target.value)} />
                      <label className="mt-2">
                        <input type="checkbox" className="me-2" checked={consumerUnavailable} onChange={(e) => setConsumerUnavailable(e.target.checked)} />
                        Not available
                      </label>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Sanctioned load (kW / kVA)</label>
                      <input className="form-control" value={sanctionedLoad} disabled={loadUnavailable} onChange={(e) => setSanctionedLoad(e.target.value)} />
                      <label className="mt-2">
                        <input type="checkbox" className="me-2" checked={loadUnavailable} onChange={(e) => setLoadUnavailable(e.target.checked)} />
                        Not available
                      </label>
                    </div>
                  </div>

                  <h5 className="mb-2">Installed items</h5>
                  <p className="text-muted">Mark each item Yes or No. Remarks are optional.</p>
                  <div className="table-responsive mb-4">
                    <table className="table table-sm align-middle">
                      <thead>
                        <tr>
                          <th>Item</th>
                          <th style={{ width: 160 }}>Installed</th>
                          <th>Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {CHECKLIST_ITEMS.map((item, index) => (
                          <tr key={item.key}>
                            <td>{index + 1}. {item.label}</td>
                            <td>
                              <select
                                className="form-select form-select-sm"
                                value={checklist[item.key].status}
                                onChange={(e) => setCheck(item.key, { status: e.target.value })}
                              >
                                <option value="">Select</option>
                                <option value="yes">Yes</option>
                                <option value="no">No</option>
                              </select>
                            </td>
                            <td>
                              <input
                                className="form-control form-control-sm"
                                value={checklist[item.key].remarks}
                                onChange={(e) => setCheck(item.key, { remarks: e.target.value })}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <h5 className="mb-3">Photos</h5>
                  <div className="srt-photo-grid mb-4">
                    {PHOTO_FIELDS.map((item) => (
                      <div key={item.key} className="border rounded p-3">
                        <strong>
                          {item.label}
                          {photoRequired(item.key) ? ' *' : ''}
                        </strong>
                        <p className="text-muted fs-12 mb-2">{item.hint}</p>
                        <CameraCapture
                          label="Open camera"
                          hint="Camera only"
                          freshGps
                          previewDataUrl={photos[item.key] || ''}
                          stampCaNumber={addingNew ? manual.site_code || manual.site_name : selectedSite?.site_code}
                          onCaptureDataUrl={(dataUrl, coords) => {
                            setPhotos((prev) => ({ ...prev, [item.key]: dataUrl }))
                            if (coords?.latitude != null && coords?.longitude != null) {
                              setGps({
                                latitude: String(coords.latitude),
                                longitude: String(coords.longitude),
                              })
                            }
                          }}
                          onClear={() => setPhotos((prev) => ({ ...prev, [item.key]: '' }))}
                        />
                      </div>
                    ))}
                  </div>

                  {submitError ? <div className="alert alert-danger">{submitError}</div> : null}
                  <button type="submit" className="btn btn-primary" disabled={submitting}>
                    {submitting ? 'Saving…' : 'Save survey'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default JammuSrtForm
