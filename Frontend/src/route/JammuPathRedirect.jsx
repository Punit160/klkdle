import { Navigate, useLocation } from 'react-router-dom'

const JammuPathRedirect = () => {
  const location = useLocation()
  const next = `${location.pathname.replace(/^\/jammu(?=\/|$)/, '/jk')}${location.search}`
  return <Navigate to={next} replace />
}

export default JammuPathRedirect
