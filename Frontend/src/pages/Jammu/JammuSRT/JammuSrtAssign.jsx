import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import PageHeader from '@/components/shared/pageHeader/PageHeader'
import Pagination from '@/components/shared/Pagination'
import localApi from '../../../api/localApi'
import { api, pages } from '../../../api/routes'
import { getApiErrorMessage } from '../../../utils/apiError'
import { userCanManageAllWork } from '../../../utils/userRoles'
import '../../../styles/jammu-srt.css'

const PER_PAGE = 20

const stateLabel = (value) => {
  const key = String(value || '').toLowerCase()
  if (key === 'jammu') return 'Jammu'
  if (key === 'kashmir') return 'Kashmir'
  return value || ''
}

const dleLabel = (dle) => {
  const place = stateLabel(dle.state)
  const phone = String(dle.contact_no || '').trim()
  return [dle.name, place, phone].filter(Boolean).join(' · ')
}

const JammuSrtAssign = () => {
  const [sites, setSites] = useState([])
  const [assignments, setAssignments] = useState([])
  const [dles, setDles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [stateFilter, setStateFilter] = useState('')
  const [assigneeFilter, setAssigneeFilter] = useState('')
  const [query, setQuery] = useState('')
  const [dleId, setDleId] = useState('')
  const [selected, setSelected] = useState({})
  const [page, setPage] = useState(1)
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [siteRes, dleRes] = await Promise.all([
        localApi.get(api.jammuSrt.sites),
        localApi.get(api.jammuSrt.assignees),
      ])
      setSites(Array.isArray(siteRes?.data?.data) ? siteRes.data.data : [])
      setAssignments(Array.isArray(siteRes?.data?.assignments) ? siteRes.data.assignments : [])
      setDles(Array.isArray(dleRes?.data?.data) ? dleRes.data.data : [])
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not load sites.'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const assignmentBySite = useMemo(() => {
    const map = new Map()
    assignments.forEach((row) => map.set(String(row.external_site_id), row))
    return map
  }, [assignments])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return sites.filter((site) => {
      if (stateFilter && String(site.state || '').toLowerCase() !== stateFilter) return false
      const assigned = assignmentBySite.get(String(site.id))
      if (assigneeFilter === 'unassigned' && assigned) return false
      if (assigneeFilter && assigneeFilter !== 'unassigned' && String(assigned?.user_id || '') !== assigneeFilter) {
        return false
      }
      if (!needle) return true
      return [site.site_code, site.site_name, site.department, site.district, assigned?.user_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [sites, stateFilter, assigneeFilter, query, assignmentBySite])

  const counts = useMemo(() => {
    let assigned = 0
    sites.forEach((site) => {
      if (assignmentBySite.has(String(site.id))) assigned += 1
    })
    return {
      total: sites.length,
      assigned,
      open: sites.length - assigned,
      dles: dles.length,
    }
  }, [sites, assignmentBySite, dles.length])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PER_PAGE))
  const safePage = Math.min(page, totalPages)
  const pageRows = filtered.slice((safePage - 1) * PER_PAGE, safePage * PER_PAGE)
  const selectedSites = sites.filter((site) => selected[String(site.id)])
  const pageIds = pageRows.map((site) => String(site.id))
  const pageAllSelected = pageIds.length > 0 && pageIds.every((id) => selected[id])
  const chosenDle = dles.find((dle) => dle.id === dleId)

  const togglePage = () => {
    setSelected((current) => {
      const next = { ...current }
      pageIds.forEach((id) => {
        if (pageAllSelected) delete next[id]
        else next[id] = true
      })
      return next
    })
  }

  const toggleSite = (id) => {
    setSelected((current) => {
      const next = { ...current }
      if (next[id]) delete next[id]
      else next[id] = true
      return next
    })
  }

  const save = async (userId) => {
    if (!selectedSites.length || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const res = await localApi.put(api.jammuSrt.assignments, {
        user_id: userId,
        sites: selectedSites.map((site) => ({
          id: site.id,
          site_code: site.site_code,
          site_name: site.site_name,
          district: site.district,
          state: site.state,
        })),
      })
      setAssignments(Array.isArray(res?.data?.assignments) ? res.data.assignments : [])
      setSelected({})
      setNotice(res?.data?.message || 'Saved.')
    } catch (err) {
      setError(getApiErrorMessage(err, 'Could not save site assignments.'))
    } finally {
      setSaving(false)
    }
  }

  if (!userCanManageAllWork()) {
    return <Navigate to={pages.jammu.srtList} replace />
  }

  return (
    <>
      <PageHeader />
      <div className="main-content">
        <div className="card">
          <div className="card-body">
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2">
              <h4 className="mb-1">Assign J&K SRT sites</h4>
              <Link to={pages.jammu.srtAssigned} className="btn btn-outline-primary btn-sm">
                View assigned sites
              </Link>
            </div>
            <p className="text-muted mb-3">
              Pick installed sites, then give them to one DLE. A DLE can survey only the sites assigned here.
              The list shows approved DLEs registered in Jammu or Kashmir.
            </p>

            <div className="srt-assign-stats">
              <div className="srt-assign-stat"><span>Installed sites</span><strong>{counts.total}</strong></div>
              <div className="srt-assign-stat"><span>Assigned</span><strong>{counts.assigned}</strong></div>
              <div className="srt-assign-stat"><span>Not assigned</span><strong>{counts.open}</strong></div>
              <div className="srt-assign-stat"><span>Jammu / Kashmir DLEs</span><strong>{counts.dles}</strong></div>
            </div>

            {error ? <div className="alert alert-warning">{error}</div> : null}
            {notice ? <div className="alert alert-success">{notice}</div> : null}
            {!loading && dles.length === 0 ? (
              <div className="alert alert-info">
                No approved DLE is registered in Jammu or Kashmir. Add or approve that user first, with State set to Jammu or Kashmir.
              </div>
            ) : null}

            <div className="srt-assign-bar">
              <div style={{ minWidth: 280, flex: '1 1 280px' }}>
                <label className="form-label" htmlFor="srt-assign-dle">Assign selected sites to</label>
                <select
                  id="srt-assign-dle"
                  className="form-select"
                  value={dleId}
                  onChange={(event) => setDleId(event.target.value)}
                >
                  <option value="">Select a Jammu or Kashmir DLE</option>
                  {dles.map((dle) => (
                    <option key={dle.id} value={dle.id}>{dleLabel(dle)}</option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!dleId || !selectedSites.length || saving}
                onClick={() => save(dleId)}
              >
                {saving ? 'Saving…' : `Assign ${selectedSites.length} site${selectedSites.length === 1 ? '' : 's'}`}
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={!selectedSites.length || saving}
                onClick={() => save('')}
              >
                Unassign
              </button>
              <button
                type="button"
                className="btn btn-link text-decoration-none"
                disabled={!selectedSites.length || saving}
                onClick={() => setSelected({})}
              >
                Clear
              </button>
              <div className="text-muted fs-13 pb-2">
                {selectedSites.length
                  ? `${selectedSites.length} selected${chosenDle ? ` for ${chosenDle.name}` : ''}`
                  : 'Select sites in the table'}
              </div>
            </div>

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
              <select
                className="form-select"
                style={{ maxWidth: 240 }}
                value={assigneeFilter}
                aria-label="Filter by assigned DLE"
                onChange={(event) => {
                  setAssigneeFilter(event.target.value)
                  setPage(1)
                }}
              >
                <option value="">All assignments</option>
                <option value="unassigned">Not assigned</option>
                {dles.map((dle) => (
                  <option key={dle.id} value={dle.id}>{dle.name}</option>
                ))}
              </select>
              <input
                className="form-control srt-assign-search"
                value={query}
                placeholder="Search site code, name, department, district"
                onChange={(event) => {
                  setQuery(event.target.value)
                  setPage(1)
                }}
              />
            </div>

            {loading ? <p className="text-muted">Loading sites…</p> : null}
            {!loading ? (
              <div className="table-responsive">
                <table className="table align-middle mb-0 srt-assign-table">
                  <thead>
                    <tr>
                      <th style={{ width: 44 }}>
                        <input type="checkbox" checked={pageAllSelected} onChange={togglePage} aria-label="Select this page" />
                      </th>
                      <th>Site</th>
                      <th>State</th>
                      <th>District</th>
                      <th>Assigned DLE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pageRows.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center text-muted py-4">No sites match this filter.</td>
                      </tr>
                    ) : pageRows.map((site) => {
                      const id = String(site.id)
                      const assigned = assignmentBySite.get(id)
                      const stateKey = String(site.state || '').toLowerCase()
                      return (
                        <tr
                          key={id}
                          className={selected[id] ? 'is-selected' : ''}
                          onClick={() => toggleSite(id)}
                        >
                          <td onClick={(event) => event.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={Boolean(selected[id])}
                              aria-label={`Select ${site.site_name}`}
                              onChange={() => toggleSite(id)}
                            />
                          </td>
                          <td>
                            <div className="fw-semibold">{site.site_name}</div>
                            <div className="text-muted fs-12">
                              {[site.site_code, site.department].filter(Boolean).join(' · ') || '—'}
                            </div>
                          </td>
                          <td>
                            <span className={`srt-state-badge ${stateKey === 'kashmir' ? 'kashmir' : ''}`}>
                              {stateLabel(site.state) || '—'}
                            </span>
                          </td>
                          <td>{site.district || '—'}</td>
                          <td>
                            <span className={`srt-assignee-pill ${assigned ? '' : 'empty'}`}>
                              {assigned?.user_name || 'Not assigned'}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : null}
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mt-3">
              <span className="text-muted fs-13">
                Showing {pageRows.length} of {filtered.length} sites
              </span>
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

export default JammuSrtAssign
