import localApi from '../../../api/localApi'
import { api } from '../../../api/routes'

export const CHECKLIST_ITEMS = [
  { key: 'foundation', label: 'Foundation' },
  { key: 'structure_hdg', label: 'Structure (HDG) – if used' },
  { key: 'aluminium_structure', label: 'Aluminium Structure (Tin Shed) – if used' },
  { key: 'acdb', label: 'ACDB (AC Distribution Box)' },
  { key: 'dcdb', label: 'DCDB (DC Distribution Box)' },
  { key: 'inverter', label: 'Inverter' },
  { key: 'earthing', label: 'Earthing' },
  { key: 'dc_wire', label: 'DC Wire' },
  { key: 'ac_wire', label: 'AC Wire' },
  { key: 'body_earthing', label: 'Body Earthing' },
  { key: 'insulators', label: 'Insulators' },
  { key: 'fire_safety', label: 'Fire Extinguisher & Fire Bucket (above 10 kW)' },
  { key: 'modules', label: 'Modules (Solar PV Panels)' },
]

export const PHOTO_FIELDS = [
  {
    key: 'panel_stand',
    label: 'Solar panels, stand and base',
    hint: 'One wide photo of the modules, metal stand, and base. GPS must be on.',
    required: true,
  },
  {
    key: 'panel_stand_extra',
    label: 'Base close-up',
    hint: 'Optional extra photo if the foundation or tin-shed rails are hidden in the wide shot.',
    required: false,
  },
  {
    key: 'inverter_boxes',
    label: 'Inverter, boxes and wires',
    hint: 'Inverter, ACDB, DCDB, and the AC / DC wires. Take an extra photo if the boxes are on different walls.',
    required: true,
  },
  {
    key: 'inverter_boxes_extra',
    label: 'Second box photo',
    hint: 'Optional, when the boxes are on different walls.',
    required: false,
  },
  {
    key: 'earthing',
    label: 'Earthing and insulators',
    hint: 'Earthing pit or connection, body earthing, and insulators.',
    required: true,
  },
  {
    key: 'fire_safety',
    label: 'Fire extinguisher and fire bucket',
    hint: 'Required for sites above 10 kW, and whenever this item is marked Yes.',
    required: false,
  },
  {
    key: 'meter',
    label: 'Electricity meter',
    hint: 'Close-up of the serial number or screen. Required for a Smart Meter or Old Meter.',
    required: false,
  },
  {
    key: 'bill',
    label: 'Latest electricity bill',
    hint: 'Required when the bill is available at the site.',
    required: false,
  },
  {
    key: 'selfie',
    label: 'Site visit selfie',
    hint: 'You in front of the building or plant, with the caretaker if they are present. GPS must be on.',
    required: true,
  },
]

export const METER_OPTIONS = [
  { value: 'smart', label: 'Smart Meter' },
  { value: 'old', label: 'Old Meter' },
  { value: 'none', label: 'No Meter' },
]

export const METER_REASONS = [
  { value: 'direct_unmetered', label: 'Direct / unmetered connection' },
  { value: 'no_connection', label: 'No electricity connection' },
]

export const BILL_REASONS = [
  { value: 'bill_not_at_office', label: 'Bill not at office' },
  { value: 'caretaker_unavailable', label: 'Caretaker unavailable' },
  { value: 'no_connection', label: 'No electricity connection' },
]

export const emptyChecklist = () =>
  Object.fromEntries(CHECKLIST_ITEMS.map((item) => [item.key, { status: '', remarks: '' }]))

export const capacityKw = (value) => {
  const match = String(value || '').replace(/,/g, '').match(/[\d.]+/)
  const number = match ? Number(match[0]) : NaN
  return Number.isFinite(number) ? number : null
}

export const meterLabel = (value) =>
  METER_OPTIONS.find((item) => item.value === value)?.label || value || '—'

export const reasonLabel = (value, options) =>
  options.find((item) => item.value === value)?.label || value || '—'

export const surveyKindLabel = (value) => (value === 'post' ? 'Post survey' : 'Pre survey')

export const formatSrtDate = (value) => {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return '—'
  return `${match[3]}-${match[2]}-${match[1]}`
}

export const srtSiteType = (row) => (row?.external_site_id ? 'Installed site' : 'Added site')

export const updateJammuSrtApproval = async (id, approvalStatus, approvalRemarks = '') => {
  const res = await localApi.patch(api.jammuSrt.approval(id), {
    approval_status: approvalStatus,
    approval_remarks: approvalRemarks,
  })
  return res?.data
}

export const downloadJammuSrtImagesZip = async (id, siteCode) => {
  const res = await localApi.get(api.jammuSrt.images(id), {
    responseType: 'blob',
    timeout: 180000,
  })
  const type = String(res?.headers?.['content-type'] || res?.data?.type || '')
  if (type.includes('application/json')) {
    throw new Error('Could not download the survey photos.')
  }
  const safeName = String(siteCode || id)
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 80)
  const url = URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = url
  link.download = `${safeName || 'srt'}.zip`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`

export const downloadSrtCsv = (rows, filename) => {
  const headers = [
    'ID',
    'Date',
    'Type',
    'Site code',
    'Site name',
    'Department',
    'State',
    'District',
    'Block',
    'Village',
    'Surveyed by',
    'Approval',
    'Approval remarks',
    'Approved by',
    'Photos',
    'Latitude',
    'Longitude',
  ]
  const lines = rows.map((row) =>
    [
      row.id,
      formatSrtDate(row.created_at),
      srtSiteType(row),
      row.site_code,
      row.site_name,
      row.department,
      row.state,
      row.district,
      row.block,
      row.village,
      row.surveyed_by,
      row.approval_label,
      row.approval_remarks,
      row.approval_by,
      row.photo_count,
      row.latitude,
      row.longitude,
    ]
      .map(csvCell)
      .join(',')
  )
  const blob = new Blob([[headers.map(csvCell).join(','), ...lines].join('\n')], {
    type: 'text/csv;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

