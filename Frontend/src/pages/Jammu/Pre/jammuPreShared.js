import localApi from '../../../api/localApi'
import { api } from '../../../api/routes'

export const METER_OPTIONS = [
  { value: 'smart', label: 'Smart meter' },
  { value: 'normal', label: 'Normal digital meter' },
  { value: 'none', label: 'Not installed' },
]

export const meterLabel = (value) => METER_OPTIONS.find((item) => item.value === value)?.label || value || '—'

export const supplyLabel = (value) => (value === 'ht' ? 'HT' : value === 'lt' ? 'LT' : '—')

export const statusLabel = (value) =>
  value === 'functional' ? 'Functional' : value === 'non_functional' ? 'Non-functional' : '—'

export const billingLabel = (value) => (value === 'metered' ? 'Metered' : value === 'flat' ? 'Flat rate' : '—')

export const connectionLabel = (value) =>
  ({ '1_phase': '1 phase', '3_phase': '3 phase', ht: 'HT connection' }[value] || '—')

export const substationLabel = (value) =>
  value === 'dedicated' ? 'Dedicated' : value === 'common' ? 'Common' : '—'

export const stateLabel = (value) =>
  String(value || '').toLowerCase() === 'kashmir' ? 'Kashmir' : String(value || '').toLowerCase() === 'jammu' ? 'Jammu' : value || '—'

export const formatPreDate = (value) => {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (!match) return '—'
  return `${match[3]}-${match[2]}-${match[1]}`
}

export const updateJammuPreApproval = async (id, approvalStatus, approvalRemarks = '') => {
  const res = await localApi.patch(api.jammuPre.approval(id), {
    approval_status: approvalStatus,
    approval_remarks: approvalRemarks,
  })
  return res?.data
}

export const downloadJammuPreImagesZip = async (id, buildingName) => {
  const res = await localApi.get(api.jammuPre.images(id), { responseType: 'blob', timeout: 180000 })
  const type = String(res?.headers?.['content-type'] || res?.data?.type || '')
  if (type.includes('application/json')) throw new Error('Could not download the survey photos.')
  const safeName = String(buildingName || id).trim().replace(/[^a-zA-Z0-9._-]+/g, '_').slice(0, 80)
  const url = URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = url
  link.download = `${safeName || 'pre-survey'}.zip`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
