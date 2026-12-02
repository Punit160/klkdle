import { getAmcApprovalLabel } from '../../../utils/amcApproval'

export const INSPECTION_POINTS = [
  { key: 'mms_structure', sno: 1, label: 'MMS Structure' },
  { key: 'mms_foundation', sno: 2, label: 'MMS Structure Foundation' },
  { key: 'pv_panel', sno: 3, label: 'PV Panel' },
  { key: 'shadow_pv', sno: 4, label: 'Shadow on PV Panel' },
  { key: 'inverter', sno: 5, label: 'Inverter' },
  { key: 'acdb', sno: 6, label: 'ACDB' },
  { key: 'solar_meter', sno: 7, label: 'Solar Meter' },
  { key: 'plant_status', sno: 8, label: 'Plant Status' },
  { key: 'la', sno: 9, label: 'LA (Lightning Arrester)' },
  { key: 'la_foundation', sno: 10, label: 'LA Foundation' },
  { key: 'la_height', sno: 11, label: 'Height of LA' },
  { key: 'dc_cable', sno: 12, label: 'DC Cable' },
  { key: 'dc_cable_dressing', sno: 13, label: 'DC Cable Dressing' },
  { key: 'ac_cable', sno: 14, label: 'AC Cable' },
  { key: 'ac_cable_dressing', sno: 15, label: 'AC Cable Dressing' },
  { key: 'earthing_cable', sno: 16, label: 'Earthing Cable' },
  { key: 'earthing_cable_dressing', sno: 17, label: 'Earthing Cable Dressing' },
  { key: 'earthing_electrode', sno: 18, label: 'Earthing (Earth Electrode)' },
  { key: 'earth_distance', sno: 19, label: 'Distance Between Each Earth Electrode' },
  { key: 'rms', sno: 20, label: 'RMS' },
  { key: 'rms_sim', sno: 21, label: 'RMS SIM' },
  { key: 'portal_upload', sno: 22, label: 'Portal Upload' },
]

const inspectionExportDate = (value) => {
  const match = String(value || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return match ? `${match[3]}-${match[2]}-${match[1]}` : ''
}

/** One row per inspection, with every checklist point, not only the on-screen columns. */
export const inspectionFullExcelTable = (records) => ({
  title: 'Bihar ULA site inspections',
  headers: [
    'CA number',
    'Consumer',
    'Mobile',
    'District',
    'Block',
    'Panchayat',
    'Village',
    'Inspection date',
    'Inspected by',
    'Latitude',
    'Longitude',
    'Photos',
    'Approval',
    'Approval date',
    'Approval remarks',
    'Approved / rejected by',
    ...INSPECTION_POINTS.flatMap((item) => [
      `${item.sno}. ${item.label} — status`,
      `${item.sno}. ${item.label} — remarks`,
      `${item.sno}. ${item.label} — serial`,
      `${item.sno}. ${item.label} — photo`,
    ]),
  ],
  rows: records.map((row) => {
    const answers = row.answers || {}
    return [
      row.ca_no || row.ca || '',
      row.consumer_name || row.name || '',
      row.mobile || '',
      row.district || '',
      row.block || '',
      row.panchayat || '',
      row.village || '',
      inspectionExportDate(row.inspection_date || row.day),
      row.user_name || row.inspector || '',
      row.latitude || '',
      row.longitude || '',
      row.photo_count ?? row.photos ?? '',
      getAmcApprovalLabel(row.approval_status ?? row.status),
      inspectionExportDate(row.approval_date),
      row.approval_remarks || row.remarks || '',
      row.approval_by || row.by || '',
      ...INSPECTION_POINTS.flatMap((item) => {
        const answer = answers[item.key] || {}
        return [
          answer.status || '',
          answer.remarks || '',
          answer.serial || '',
          answer.photo_url || answer.photo || '',
        ]
      }),
    ]
  }),
})

export const INSPECTION_REPORT_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'district', label: 'District' },
  { id: 'block', label: 'Block' },
  { id: 'panchayat', label: 'Panchayat' },
  { id: 'inspector', label: 'Inspector' },
  { id: 'daily', label: 'Daily' },
  { id: 'monthly', label: 'Monthly' },
  { id: 'approval', label: 'Approval' },
  { id: 'register', label: 'Inspection register' },
]

const GROUP_HEADERS = ['Group', 'Inspections', 'Pending', 'Approved', 'Rejected']

const blankBucket = (label) => ({
  label,
  total: 0,
  pending: 0,
  approved: 0,
  rejected: 0,
})

const addInspection = (bucket, row) => {
  bucket.total += 1
  if (row.status === 1) bucket.approved += 1
  else if (row.status === 2) bucket.rejected += 1
  else bucket.pending += 1
}

export const groupInspections = (rows, labelOf) => {
  const map = new Map()
  rows.forEach((row) => {
    const label = String(labelOf(row) || '').trim() || 'Not set'
    if (!map.has(label)) map.set(label, blankBucket(label))
    addInspection(map.get(label), row)
  })
  return [...map.values()].sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
}

const bucketCells = (row) => [row.label, row.total, row.pending, row.approved, row.rejected]

export const inspectionReportTable = (reportId, rows) => {
  if (reportId === 'district') {
    return {
      title: 'District report',
      headers: GROUP_HEADERS,
      rows: groupInspections(rows, (row) => row.district).map(bucketCells),
    }
  }
  if (reportId === 'block') {
    return {
      title: 'Block report',
      headers: ['District', 'Block', 'Inspections', 'Pending', 'Approved', 'Rejected'],
      rows: groupInspections(rows, (row) => `${row.district || 'Not set'}|||${row.block || 'Not set'}`).map(
        (row) => {
          const [district, block] = row.label.split('|||')
          return [district, block, row.total, row.pending, row.approved, row.rejected]
        }
      ),
    }
  }
  if (reportId === 'panchayat') {
    return {
      title: 'Panchayat report',
      headers: ['District', 'Block', 'Panchayat', 'Inspections', 'Pending', 'Approved', 'Rejected'],
      rows: groupInspections(
        rows,
        (row) => `${row.district || 'Not set'}|||${row.block || 'Not set'}|||${row.panchayat || 'Not set'}`
      ).map((row) => {
        const [district, block, panchayat] = row.label.split('|||')
        return [district, block, panchayat, row.total, row.pending, row.approved, row.rejected]
      }),
    }
  }
  if (reportId === 'inspector') {
    return {
      title: 'Inspector report',
      headers: ['Inspector', 'Inspections', 'Pending', 'Approved', 'Rejected'],
      rows: groupInspections(rows, (row) => row.inspector).map(bucketCells),
    }
  }
  if (reportId === 'daily') {
    return {
      title: 'Daily report',
      headers: GROUP_HEADERS,
      rows: groupInspections(rows, (row) => row.day || 'No date')
        .sort((a, b) => String(b.label).localeCompare(String(a.label)))
        .map(bucketCells),
    }
  }
  if (reportId === 'monthly') {
    return {
      title: 'Monthly report',
      headers: GROUP_HEADERS,
      rows: groupInspections(rows, (row) => row.month || 'No date')
        .sort((a, b) => String(b.label).localeCompare(String(a.label)))
        .map(bucketCells),
    }
  }
  if (reportId === 'approval') {
    return {
      title: 'Approval report',
      headers: ['CA number', 'Consumer', 'District', 'Inspection date', 'Inspector', 'Status', 'Remarks', 'Decision by'],
      rows: [...rows]
        .sort((a, b) => a.status - b.status || String(a.ca).localeCompare(String(b.ca)))
        .map((row) => [
          row.ca,
          row.name,
          row.district,
          row.day,
          row.inspector,
          getAmcApprovalLabel(row.status),
          row.remarks,
          row.by,
        ]),
    }
  }

  return {
    title: 'Inspection register',
    headers: [
      'CA number',
      'Consumer',
      'Mobile',
      'District',
      'Block',
      'Panchayat',
      'Village',
      'Inspection date',
      'Inspector',
      'Photos',
      'Status',
      'Remarks',
      'Latitude',
      'Longitude',
    ],
    rows: rows.map((row) => [
      row.ca,
      row.name,
      row.mobile,
      row.district,
      row.block,
      row.panchayat,
      row.village,
      row.day,
      row.inspector,
      row.photos,
      getAmcApprovalLabel(row.status),
      row.remarks,
      row.latitude,
      row.longitude,
    ]),
  }
}
