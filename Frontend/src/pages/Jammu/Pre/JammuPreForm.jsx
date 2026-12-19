import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import CameraCapture from '@/components/shared/CameraCapture'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { getApiErrorMessage } from '../../../utils/apiError'
import { dataUrlToUploadFile } from '../../Bihar/BiharULA/ulaHelpers'
import { METER_OPTIONS } from './jammuPreShared'
import '../../../styles/camera-capture.css'
import '../../../styles/jammu-srt.css'

const PHOTOS = [
  { key: 'terrace_image', label: 'Terrace image', hint: 'Shadow-free roof where the plant will go.', required: true },
  { key: 'meter_image', label: 'Meter image', hint: 'The electricity meter, or the meter point if none is installed.', required: false },
  { key: 'bill_image', label: 'Electricity bill image', hint: 'A photo of the latest electricity bill.', required: false },
]

const empty = {
  state: '',
  district: '',
  department: '',
  building_name: '',
  address: '',
  nodal_name: '',
  nodal_designation: '',
  nodal_contact: '',
  consumer_id: '',
  consumer_name: '',
  sanctioned_load: '',
  shadow_free_area: '',
  substation_type: '',
  substation_capacity: '',
  meter_type: '',
  meter_supply: '',
  meter_status: '',
  billing_basis: '',
  average_consumption: '',
  connected_load: '',
  connection_type: '',
  existing_spp: '',
  existing_spp_detail: '',
  proposed_capacity: '',
}

const JammuPreForm = () => {
  const navigate = useNavigate()
  const [form, setForm] = useState(empty)
  const [photos, setPhotos] = useState({})
  const [gps, setGps] = useState(null)
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  const submit = async (event) => {
    event.preventDefault()
    if (submitting) return
    setError('')
    if (!form.department.trim() || !form.building_name.trim() || !form.address.trim() || !form.district.trim() || !form.state) {
      setError('Enter the department, building, address, district, and Jammu or Kashmir.')
      return
    }
    if (!form.nodal_name.trim() || form.nodal_contact.replace(/\D/g, '').length !== 10) {
      setError('Enter the nodal officer name and a 10-digit contact number.')
      return
    }
    if (!form.consumer_id.trim() || !form.consumer_name.trim() || !form.sanctioned_load.trim()) {
      setError('Enter the consumer ID, the name on the bill, and the sanctioned load.')
      return
    }
    if (!form.shadow_free_area.trim() || !form.substation_type || !form.substation_capacity.trim()) {
      setError('Enter the shadow-free roof area and the substation type and capacity.')
      return
    }
    if (!form.meter_type) {
      setError('Select whether a smart meter, normal meter, or no meter is installed.')
      return
    }
    if (form.meter_type !== 'none' && (!form.meter_supply || !form.meter_status)) {
      setError('For an installed meter, select LT or HT and whether it is functional.')
      return
    }
    if (!form.billing_basis) {
      setError('Select metered or flat-rate billing.')
      return
    }
    if (form.billing_basis === 'metered' && !form.average_consumption.trim()) {
      setError('Enter the average energy consumption in kWh.')
      return
    }
    if (form.billing_basis === 'flat' && !form.connected_load.trim()) {
      setError('Enter the connected load in kW.')
      return
    }
    if (!form.connection_type) {
      setError('Select 1 phase, 3 phase, or HT connection.')
      return
    }
    if (form.existing_spp !== 'yes' && form.existing_spp !== 'no') {
      setError('Say whether a solar plant is already installed.')
      return
    }
    if (form.existing_spp === 'yes' && !form.existing_spp_detail.trim()) {
      setError('Enter the type and capacity of the existing solar plant.')
      return
    }
    if (!form.proposed_capacity.trim()) {
      setError('Enter the proposed solar capacity in kWp.')
      return
    }
    if (!photos.terrace_image) {
      setError('Take the terrace photo.')
      return
    }
    if (!gps?.latitude || !gps?.longitude) {
      setError('Turn on GPS and retake a photo so the building coordinates are saved.')
      return
    }

    setSubmitting(true)
    try {
      const fd = new FormData()
      Object.entries(form).forEach(([key, value]) => {
        if (key === 'existing_spp') fd.append(key, value === 'yes' ? '1' : '0')
        else fd.append(key, value)
      })
      fd.append('latitude', gps.latitude)
      fd.append('longitude', gps.longitude)
      for (const item of PHOTOS) {
        if (!photos[item.key]) continue
        const file = await dataUrlToUploadFile(photos[item.key], `${item.key}.jpg`)
        fd.append(item.key, file)
      }
      const res = await localApi.post(api.jammuPre.store, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180000,
      })
      const saved = res?.data?.data
      const id = saved?.id
      navigate(id ? `${pages.jammu.preDetails}?id=${id}` : pages.jammu.preList)
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save the pre survey.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <PageHeader />
      <div className="main-content">
        <div className="card">
          <div className="card-body">
            <h4 className="mb-1">J&K SRT Pre Survey</h4>
            <p className="text-muted">
              Building-wise survey for Jammu and Kashmir before a rooftop solar plant is installed. The same building in the same district
              can be surveyed again only after an admin or manager rejects the earlier survey. Keep GPS on while taking photos.
            </p>
            {error ? <div className="alert alert-warning">{error}</div> : null}
            <form onSubmit={submit}>
              <h5 className="mb-3">Building</h5>
              <div className="row g-3 mb-4">
                <div className="col-md-6">
                  <label className="form-label">Department</label>
                  <input className="form-control" value={form.department} onChange={(e) => set('department', e.target.value)} />
                </div>
                <div className="col-md-6">
                  <label className="form-label">Office / building name</label>
                  <input className="form-control" value={form.building_name} onChange={(e) => set('building_name', e.target.value)} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">State</label>
                  <select className="form-select" value={form.state} onChange={(e) => set('state', e.target.value)}>
                    <option value="">Select</option>
                    <option value="jammu">Jammu</option>
                    <option value="kashmir">Kashmir</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label">District</label>
                  <input className="form-control" value={form.district} onChange={(e) => set('district', e.target.value)} />
                </div>
                <div className="col-md-12">
                  <label className="form-label">Address</label>
                  <textarea className="form-control" rows={2} value={form.address} onChange={(e) => set('address', e.target.value)} />
                </div>
              </div>

              <h5 className="mb-3">Nodal officer</h5>
              <div className="row g-3 mb-4">
                <div className="col-md-4">
                  <label className="form-label">Name</label>
                  <input className="form-control" value={form.nodal_name} onChange={(e) => set('nodal_name', e.target.value)} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Designation</label>
                  <input className="form-control" value={form.nodal_designation} onChange={(e) => set('nodal_designation', e.target.value)} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Contact</label>
                  <input className="form-control" inputMode="numeric" value={form.nodal_contact} onChange={(e) => set('nodal_contact', e.target.value)} />
                </div>
              </div>

              <h5 className="mb-3">Electricity</h5>
              <div className="row g-3 mb-4">
                <div className="col-md-4">
                  <label className="form-label">Consumer ID</label>
                  <input className="form-control" value={form.consumer_id} onChange={(e) => set('consumer_id', e.target.value)} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Name on the bill</label>
                  <input className="form-control" value={form.consumer_name} onChange={(e) => set('consumer_name', e.target.value)} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Sanctioned load</label>
                  <input className="form-control" value={form.sanctioned_load} onChange={(e) => set('sanctioned_load', e.target.value)} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Shadow-free roof area (sq ft)</label>
                  <input className="form-control" value={form.shadow_free_area} onChange={(e) => set('shadow_free_area', e.target.value)} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Substation</label>
                  <select className="form-select" value={form.substation_type} onChange={(e) => set('substation_type', e.target.value)}>
                    <option value="">Select</option>
                    <option value="dedicated">Dedicated transformer</option>
                    <option value="common">Common transformer</option>
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label">Substation capacity (kVA)</label>
                  <input className="form-control" value={form.substation_capacity} onChange={(e) => set('substation_capacity', e.target.value)} />
                </div>
                <div className="col-md-4">
                  <label className="form-label">Meter</label>
                  <select className="form-select" value={form.meter_type} onChange={(e) => set('meter_type', e.target.value)}>
                    <option value="">Select</option>
                    {METER_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>{item.label}</option>
                    ))}
                  </select>
                </div>
                {form.meter_type && form.meter_type !== 'none' ? (
                  <>
                    <div className="col-md-4">
                      <label className="form-label">LT or HT</label>
                      <select className="form-select" value={form.meter_supply} onChange={(e) => set('meter_supply', e.target.value)}>
                        <option value="">Select</option>
                        <option value="lt">LT</option>
                        <option value="ht">HT</option>
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label">Meter status</label>
                      <select className="form-select" value={form.meter_status} onChange={(e) => set('meter_status', e.target.value)}>
                        <option value="">Select</option>
                        <option value="functional">Functional</option>
                        <option value="non_functional">Non-functional</option>
                      </select>
                    </div>
                  </>
                ) : null}
                <div className="col-md-4">
                  <label className="form-label">Billing</label>
                  <select className="form-select" value={form.billing_basis} onChange={(e) => set('billing_basis', e.target.value)}>
                    <option value="">Select</option>
                    <option value="metered">Metered</option>
                    <option value="flat">Flat rate / consolidated</option>
                  </select>
                </div>
                {form.billing_basis === 'metered' ? (
                  <div className="col-md-4">
                    <label className="form-label">Average consumption (kWh)</label>
                    <input className="form-control" value={form.average_consumption} onChange={(e) => set('average_consumption', e.target.value)} />
                  </div>
                ) : null}
                {form.billing_basis === 'flat' ? (
                  <div className="col-md-4">
                    <label className="form-label">Connected load (kW)</label>
                    <input className="form-control" value={form.connected_load} onChange={(e) => set('connected_load', e.target.value)} />
                  </div>
                ) : null}
                <div className="col-md-4">
                  <label className="form-label">Service connection</label>
                  <select className="form-select" value={form.connection_type} onChange={(e) => set('connection_type', e.target.value)}>
                    <option value="">Select</option>
                    <option value="1_phase">1 phase</option>
                    <option value="3_phase">3 phase</option>
                    <option value="ht">HT connection</option>
                  </select>
                </div>
              </div>

              <h5 className="mb-3">Solar plant</h5>
              <div className="row g-3 mb-4">
                <div className="col-md-4">
                  <label className="form-label">Solar plant already installed?</label>
                  <select className="form-select" value={form.existing_spp} onChange={(e) => set('existing_spp', e.target.value)}>
                    <option value="">Select</option>
                    <option value="no">No</option>
                    <option value="yes">Yes</option>
                  </select>
                </div>
                {form.existing_spp === 'yes' ? (
                  <div className="col-md-8">
                    <label className="form-label">Type and capacity</label>
                    <input className="form-control" value={form.existing_spp_detail} onChange={(e) => set('existing_spp_detail', e.target.value)} />
                  </div>
                ) : null}
                <div className="col-md-4">
                  <label className="form-label">Proposed capacity (kWp)</label>
                  <input className="form-control" value={form.proposed_capacity} onChange={(e) => set('proposed_capacity', e.target.value)} />
                </div>
              </div>

              <h5 className="mb-3">Photos</h5>
              <div className="srt-photo-grid mb-4">
                {PHOTOS.map((item) => (
                  <div key={item.key} className="border rounded p-3">
                    <strong>{item.label}{item.required ? ' *' : ''}</strong>
                    {item.required ? null : <span className="text-muted fs-12"> Optional</span>}
                    <p className="text-muted fs-12 mb-2">{item.hint}</p>
                    <CameraCapture
                      label="Open camera"
                      hint="Camera only"
                      freshGps
                      previewDataUrl={photos[item.key] || ''}
                      stampCaNumber={form.building_name}
                      onCaptureDataUrl={(dataUrl, coords) => {
                        setPhotos((prev) => ({ ...prev, [item.key]: dataUrl }))
                        if (coords?.latitude != null && coords?.longitude != null) {
                          setGps({ latitude: String(coords.latitude), longitude: String(coords.longitude) })
                        }
                      }}
                      onClear={() => setPhotos((prev) => ({ ...prev, [item.key]: '' }))}
                    />
                  </div>
                ))}
              </div>
              {gps ? (
                <p className="text-muted fs-13">Coordinates: {gps.latitude}, {gps.longitude}</p>
              ) : null}
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Saving…' : 'Submit pre survey'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </>
  )
}

export default JammuPreForm
