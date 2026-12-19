import { useEffect, useState } from 'react'
import localApi from '../../../api/localApi'
import { api } from '../../../api/routes'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userCanUploadJammuPreSignature } from '../../../utils/userRoles'

const JammuPreSignatureCard = () => {
  const canUpload = userCanUploadJammuPreSignature()
  const [preview, setPreview] = useState('')
  const [file, setFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!canUpload) return undefined
    let cancelled = false
    localApi
      .get(api.jammuPre.signature)
      .then((res) => {
        if (!cancelled) setPreview(res?.data?.data?.signature_url || '')
      })
      .catch((err) => {
        if (!cancelled) setError(getApiErrorMessage(err, 'Could not load the firm signature.'))
      })
    return () => {
      cancelled = true
    }
  }, [canUpload])

  const save = async () => {
    if (!canUpload || !file || busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const fd = new FormData()
      fd.append('signature_image', file)
      const res = await localApi.post(api.jammuPre.signature, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setPreview(res?.data?.data?.signature_url || '')
      setFile(null)
      setMessage('Firm signature saved. It will appear on the survey form PDF.')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save the firm signature.'))
    } finally {
      setBusy(false)
    }
  }

  if (!canUpload) return null

  return (
    <div className="pre-signature-card">
      <div>
        <h6 className="mb-1">Firm signature</h6>
        <p className="text-muted fs-12 mb-0">
          Upload the signature used on the survey form PDF. If none is uploaded, the signature area stays blank.
        </p>
      </div>
      {preview ? <img src={preview} alt="Firm signature" className="pre-signature-preview" /> : <div className="pre-signature-empty">No signature uploaded</div>}
      <div className="pre-signature-actions">
        <input
          type="file"
          accept="image/png,image/jpeg"
          className="form-control"
          onChange={(event) => {
            setFile(event.target.files?.[0] || null)
            setMessage('')
            setError('')
          }}
        />
        <button type="button" className="btn btn-primary" disabled={!file || busy} onClick={save}>
          {busy ? 'Saving…' : preview ? 'Replace signature' : 'Upload signature'}
        </button>
      </div>
      {error ? <div className="text-danger fs-13">{error}</div> : null}
      {message ? <div className="text-success fs-13">{message}</div> : null}
    </div>
  )
}

export default JammuPreSignatureCard
