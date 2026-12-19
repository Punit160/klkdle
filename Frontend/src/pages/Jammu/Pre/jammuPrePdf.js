import { PDFDocument, StandardFonts, rgb } from 'pdf-lib'
import localApi from '../../../api/localApi'
import { api } from '../../../api/routes'
import {
  billingLabel,
  connectionLabel,
  meterLabel,
  stateLabel,
  statusLabel,
  substationLabel,
  supplyLabel,
} from './jammuPreShared'

const TEMPLATE_URL = '/forms/jk-srt-pre-survey-form.pdf'
const DETAIL_X = 390
const DETAIL_WIDTH = 178
const INK = rgb(0.05, 0.05, 0.05)
const LAT_X = 418
const LAT_MAX = 62
const LONG_X = 520
const LONG_MAX = 54
const COORD_Y = 584.2

/** Details-column rows from the JAKEDA form. y is the PDF bottom of the row. */
const ROWS = {
  1: { y: 646.3, h: 23.2 },
  2: { y: 625.8, h: 20.0 },
  3: { y: 599.7, h: 25.6 },
  5: { y: 523.8, h: 52.1 },
  6: { y: 494.0, h: 29.3 },
  7: { y: 464.9, h: 28.6 },
  8: { y: 436.0, h: 28.4 },
  9: { y: 407.0, h: 28.4 },
  10: { y: 377.9, h: 28.6 },
  11: { y: 348.2, h: 29.3 },
  12: { y: 290.5, h: 57.1 },
  13: { y: 261.6, h: 28.4 },
  14: { y: 231.7, h: 29.4 },
  15: { y: 202.8, h: 28.4 },
  16: { y: 173.8, h: 28.6 },
  17: { y: 144.7, h: 28.6 },
  18: { y: 115.8, h: 28.4 },
  19: { y: 86.8, h: 28.6 },
}

const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim()

const wrapText = (font, text, size, maxWidth) => {
  const words = clean(text).split(' ').filter(Boolean)
  if (!words.length) return []
  const lines = []
  let line = ''
  words.forEach((word) => {
    const next = line ? `${line} ${word}` : word
    if (font.widthOfTextAtSize(next, size) <= maxWidth) {
      line = next
      return
    }
    if (line) lines.push(line)
    line = word
  })
  if (line) lines.push(line)
  return lines
}

const drawInRow = (page, font, rowNo, text) => {
  const row = ROWS[rowNo]
  const value = clean(text)
  if (!row || !value) return
  const size = row.h >= 48 ? 9 : 8.5
  const lineHeight = size + 1.5
  const maxLines = Math.max(1, Math.floor((row.h - 4) / lineHeight))
  const lines = wrapText(font, value, size, DETAIL_WIDTH).slice(0, maxLines)
  const block = lines.length * lineHeight
  let y = row.y + (row.h - block) / 2 + 1
  lines.forEach((line) => {
    page.drawText(line, { x: DETAIL_X, y, size, font, color: INK })
    y -= lineHeight
  })
}

const formatCoord = (value) => {
  const raw = clean(value)
  if (!raw) return ''
  const number = Number(raw)
  if (!Number.isFinite(number)) return raw
  return number.toFixed(6)
}

const fitSize = (font, text, maxWidth, startSize = 8) => {
  let size = startSize
  while (size > 6 && font.widthOfTextAtSize(text, size) > maxWidth) size -= 0.25
  return size
}

const drawCoord = (page, font, text, x, maxWidth) => {
  const value = formatCoord(text)
  if (!value) return
  const size = fitSize(font, value, maxWidth)
  page.drawText(value, { x, y: COORD_Y, size, font, color: INK })
}

const meterDetails = (row) => {
  if (row.meter_type === 'none') return 'Not installed'
  return [meterLabel(row.meter_type), row.meter_supply ? supplyLabel(row.meter_supply) : '']
    .filter((part) => part && part !== '—')
    .join(', ')
}

const formValues = (row) => {
  const state = stateLabel(row.state)
  const address = [clean(row.address), clean(row.district), state !== '—' ? state : '']
    .filter(Boolean)
    .join(', ')
  const nodal = [clean(row.nodal_name), clean(row.nodal_designation), clean(row.nodal_contact)]
    .filter(Boolean)
    .join(', ')
  const existing = Number(row.existing_spp)
    ? `Yes${clean(row.existing_spp_detail) ? `, ${clean(row.existing_spp_detail)}` : ''}`
    : 'No'
  return {
    1: clean(row.department),
    2: clean(row.building_name),
    3: address,
    5: nodal,
    6: clean(row.consumer_id),
    7: clean(row.consumer_name),
    8: clean(row.sanctioned_load),
    9: clean(row.shadow_free_area) ? `${clean(row.shadow_free_area)} sq ft` : '',
    10: substationLabel(row.substation_type) === '—' ? '' : substationLabel(row.substation_type),
    11: clean(row.substation_capacity) ? `${clean(row.substation_capacity)} kVA` : '',
    12: meterDetails(row),
    13: row.meter_type === 'none' ? '' : statusLabel(row.meter_status) === '—' ? '' : statusLabel(row.meter_status),
    14: billingLabel(row.billing_basis) === '—' ? '' : billingLabel(row.billing_basis),
    15: row.billing_basis === 'metered' && clean(row.average_consumption) ? `${clean(row.average_consumption)} kWh` : '',
    16: row.billing_basis === 'flat' && clean(row.connected_load) ? `${clean(row.connected_load)} kW` : '',
    17: connectionLabel(row.connection_type) === '—' ? '' : connectionLabel(row.connection_type),
    18: existing,
    19: clean(row.proposed_capacity) ? `${clean(row.proposed_capacity)} kWp` : '',
  }
}

const loadSignatureBytes = async () => {
  try {
    const res = await localApi.get(api.jammuPre.signatureFile, { responseType: 'arraybuffer' })
    const bytes = res?.data
    if (!bytes || !bytes.byteLength) return null
    const type = String(res?.headers?.['content-type'] || '')
    if (type.includes('application/json')) return null
    return new Uint8Array(bytes)
  } catch {
    return null
  }
}

const embedSignature = async (pdf, bytes) => {
  if (!bytes?.length) return null
  try {
    if (bytes[0] === 0x89 && bytes[1] === 0x50) return await pdf.embedPng(bytes)
    return await pdf.embedJpg(bytes)
  } catch {
    return null
  }
}

export const buildJammuPreFormPdf = async (row) => {
  const template = await fetch(TEMPLATE_URL)
  if (!template.ok) throw new Error('Could not load the survey form.')
  const pdf = await PDFDocument.load(await template.arrayBuffer())
  const page = pdf.getPages()[0]
  const font = await pdf.embedFont(StandardFonts.Helvetica)
  const values = formValues(row)
  Object.entries(values).forEach(([rowNo, text]) => drawInRow(page, font, Number(rowNo), text))

  drawCoord(page, font, row.latitude, LAT_X, LAT_MAX)
  drawCoord(page, font, row.longitude, LONG_X, LONG_MAX)

  const signatureBytes = await loadSignatureBytes()
  const signature = await embedSignature(pdf, signatureBytes)
  if (signature) {
    const maxWidth = 120
    const maxHeight = 32
    const scale = Math.min(maxWidth / signature.width, maxHeight / signature.height, 1)
    const width = signature.width * scale
    const height = signature.height * scale
    page.drawImage(signature, {
      x: 456 + (120 - width) / 2,
      y: 50,
      width,
      height,
    })
  }

  return pdf.save()
}

export const downloadJammuPreFormPdf = async (row) => {
  const bytes = await buildJammuPreFormPdf(row)
  const safeName = clean(row.building_name || row.id)
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 80)
  const blob = new Blob([bytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${safeName || 'pre-survey'}-survey-form.pdf`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
