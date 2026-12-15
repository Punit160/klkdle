import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import Pagination from '@/components/shared/Pagination'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { PORTAL_JAMMU_SRT_ADD } from '../../../constants/portalPermissions'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userHasPortalPermission } from '../../../utils/portalAccess'
import { getSessionUser, userCanManageAllWork } from '../../../utils/userRoles'
import '../../../styles/jammu-srt.css'

const PER_PAGE = 20

const stateLabel = (value) => {
  const key = String(value || '').toLowerCase()
  if (key === 'jammu') return 'Jammu'
  if (key === 'kashmir') return 'Kashmir'
  return value || '—'
}

const JammuSrtAssigned = () => {
  const canManage = userCanManageAllWork()
  const canSurvey = userHasPortalPermission(getSessionUser(), PORTAL_JAMMU_SRT_ADD)
  const [rows, setRows] = useState([])
  const [assignedOnly, setAssignedOnly] = useState(true)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [dleFilter, setDleFilter] = useState('')
  const [page, setPage] = useState(1)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    localApi
      .get(api.jammuSrt.assignments)
      .then((res) => {
        if (cancelled) return
        setRows(Array.isArray(res?.data?.data) ? res.data.data : [])
        setAssignedOnly(Boolean(res?.data?.assigned_only))
      })
      .catch((err) => {
        if (cancelled) return
        setError(getApiErrorMessage(err, 'Could not load assigned sites.'))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const dleOptions = useMemo(() => {
    const map = new Map()
    rows.forEach((row) => {
      if (row.user_id) map.set(String(row.user_id), row.user_name || 'DLE')
    })
    return [...map.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [rows])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return rows.filter((row) => {
      if (stateFilter && String(row.state || '').toLowerCase() !== stateFilter) return false
      if (dleFilter && String(row.user_id) !== dleFilter) return false
      if (!needle) return true
      return [row.site_code, row.site_name, row.district, row.user_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [rows, query, stateFilter, dleFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE))
  const safePage = Math.min(page, totalPages)
  const pageRows = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE)

  return (
    <>
      <PageHeader />
      <div className="main-content">
        <div className="card">
          <div className="card-body">
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
              <div>
                <h4 className="mb-1">{assignedOnly ? 'Sites assigned to you' : 'Assigned J&K SRT sites'}</h4>
                <p className="text-muted mb-3">
                  {assignedOnly
                    ? 'These are the only installed sites you can open in Do survey.'
                    : 'Each site is assigned to one DLE. That DLE sees only these sites when they survey.'}
                </p>
              </div>
              {canManage ? (
                <Link to={pages.jammu.srtAssign} className="btn btn-primary btn-sm">Assign sites</Link>
              ) : null}
            </div>

            {error ? <div className="alert alert-warning">{error}</div> : null}

            <div className="srt-assign-filters">
              <div className="srt-assign-pills" role="group" aria-label="Site state">
                {[
                  ['', 'All'],
                  ['jammu', 'Jammu'],
                  ['kashmir', 'Kashmir'],
                ].map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    className={stateFilter === value ? 'active' : ''}
                    onClick={() => {
                      setStateFilter(value)
                      setPage(1)
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {!assignedOnly ? (
                <select
                  className="form-select"
                  style={{ maxWidth: 240 }}
                  value={dleFilter}
                  aria-label="Filter by DLE"
                  onChange={(event) => {
                    setDleFilter(event.target.value)
                    setPage(1)
                  }}
                >
                  <option value="">All DLEs</option>
                  {dleOptions.map(([id, name]) => (
                    <option key={id} value={id}>{name}</option>
                  ))}
                </select>
              ) : null}
              <input
                className="form-control srt-assign-search"
                value={query}
                placeholder="Search site code, name, district"
                onChange={(event) => {
                  setQuery(event.target.value)
                  setPage(1)
                }}
              />
            </div>

            {loading ? <p className="text-muted">Loading assigned sites…</p> : null}
            {!loading ? (
              <div className="table-responsive">
                <table className="table align-middle mb-0">
                  <thead>
                    <tr>
                      <th>Site</th>
                      <th>State</th>
                      <th>District</th>
                      {assignedOnly ? null : <th>DLE</th>}
                      {canSurvey ? <th /> : null}
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td colSpan={assignedOnly ? (canSurvey ? 4 : 3) : (canSurvey ? 5 : 4)} className="text-center text-muted py-4">
                          {assignedOnly
                            ? 'No sites are assigned to you yet.'
                            : 'No sites have been assigned yet.'}
                        </td>
                      </tr>
                    ) : pageRows.map((row) => {
                      const stateKey = String(row.state || '').toLowerCase()
                      return (
                        <tr key={`${row.user_id}-${row.external_site_id}`}>
                          <td>
                            <div className="fw-semibold">{row.site_name || 'Installed site'}</div>
                            <div className="text-muted fs-12">{row.site_code || row.external_site_id}</div>
                          </td>
                          <td>
                            <span className={`srt-state-badge ${stateKey === 'kashmir' ? 'kashmir' : ''}`}>
                              {stateLabel(row.state)}
                            </span>
                          </td>
                          <td>{row.district || '—'}</td>
                          {assignedOnly ? null : (
                            <td><span className="srt-assignee-pill">{row.user_name || 'DLE'}</span></td>
                          )}
                          {canSurvey ? (
                            <td className="text-end">
                              <Link
                                className="btn btn-sm btn-outline-primary"
                                to={`${pages.jammu.srtForm}?site=${encodeURIComponent(row.external_site_id)}`}
                              >
                                Survey
                              </Link>
                            </td>
                          ) : null}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
              <span className="text-muted fs-13">{filtered.length} assigned site{filtered.length === 1 ? '' : 's'}</span>
              {totalPages > 1 ? (
                <Pagination currentPage={safePage} totalPages={totalPages} onPageChange={setPage} />
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

export default JammuSrtAssigned
