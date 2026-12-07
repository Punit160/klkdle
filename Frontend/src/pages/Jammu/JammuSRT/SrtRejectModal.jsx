const SrtRejectModal = ({
  target,
  remarks,
  error,
  busy,
  onChange,
  onClose,
  onSubmit,
}) => {
  if (!target) return null
  return (
    <>
      <div className="modal-backdrop fade show" style={{ zIndex: 100000 }} />
      <div
        className="modal fade show d-block"
        style={{ zIndex: 100001 }}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="srt-reject-title"
      >
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content">
            <div className="modal-header">
              <h5 className="modal-title" id="srt-reject-title">Reject SRT survey</h5>
              <button type="button" className="btn-close" aria-label="Close" onClick={onClose} disabled={busy} />
            </div>
            <div className="modal-body">
              <p className="fs-13 text-muted mb-3">
                {target.site_code ? `${target.site_code} — ` : ''}
                {target.site_name}
              </p>
              <p className="fs-13 mb-3">
                After rejection, this site can be surveyed again.
              </p>
              <label className="form-label" htmlFor="srt-reject-remarks">
                Remarks <span className="text-danger">*</span>
              </label>
              <textarea
                id="srt-reject-remarks"
                className={`form-control${error ? ' is-invalid' : ''}`}
                rows={4}
                value={remarks}
                placeholder="Write the reason for rejection"
                onChange={(event) => onChange(event.target.value)}
                autoFocus
              />
              {error ? <div className="invalid-feedback d-block">{error}</div> : null}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-light" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="btn btn-warning" onClick={onSubmit} disabled={busy}>
                {busy ? 'Rejecting…' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default SrtRejectModal
