import localApi from '../api/localApi'

export const downloadApiZip = async (url, filename, params) => {
  const res = await localApi.get(url, {
    params,
    responseType: 'blob',
    timeout: 180000,
  })
  const type = String(res?.headers?.['content-type'] || res?.data?.type || '')
  if (type.includes('application/json')) {
    throw new Error('Could not download the files.')
  }
  const safeName = String(filename || 'files.zip')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .slice(0, 90)
  const objectUrl = URL.createObjectURL(res.data)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = safeName.endsWith('.zip') ? safeName : `${safeName}.zip`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(objectUrl)
}
