import { FiDownload } from 'react-icons/fi'
import '../../styles/file-zip.css'

const FileZipButton = ({ count = 0, busy = false, onClick, title, label = 'files' }) => {
  const total = Number(count) || 0
  return (
    <button
      type="button"
      className={`file-zip-pill${total > 0 ? ' is-ready' : ''}`}
      disabled={total === 0 || busy}
      onClick={onClick}
      title={total === 0 ? `No ${label} saved yet` : title || `Download ${total} ${label} as ZIP`}
      aria-label={total === 0 ? `No ${label}` : `Download ${total} ${label}`}
    >
      <span>{total}</span>
      {busy ? <span aria-hidden>…</span> : <FiDownload size={13} aria-hidden />}
    </button>
  )
}

export default FileZipButton
