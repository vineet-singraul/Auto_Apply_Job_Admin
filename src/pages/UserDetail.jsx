import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, get } from '../api';
import { DataTable, ErrorBox, Loader, Note, Page, Status, day, dt, inr } from '../ui';
import UserLimits from './UserLimits';

const hasLocation = (location) => Number.isFinite(location?.lat) && Number.isFinite(location?.lng);

export default function UserDetail() {
  const { id } = useParams();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['user', id], queryFn: () => get(`/admin/users/${id}`) });
  const [free, setFree] = useState('');
  const [freeLeads, setFreeLeads] = useState('');
  const [showMap, setShowMap] = useState(false);
  const act = useMutation({
    mutationFn: ([method, path, body]) => api(method, path, body),
    onSuccess: () => { setFree(''); setFreeLeads(''); qc.invalidateQueries({ queryKey: ['user', id] }); qc.invalidateQueries({ queryKey: ['/admin/users'] }); },
  });
  const run = (msg, ...args) => { if (confirm(msg)) act.mutate(args); };

  if (q.isLoading) return <Loader />;
  if (q.error) return <ErrorBox error={q.error} />;
  const { user: u, device, quota, leadQuota, subscriptions, payments, resumes, applications, appliedCount } = q.data;
  const blocked = u.status === 'blocked';
  const hasUserLocation = hasLocation(u.location);
  const mapUrl = hasUserLocation
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${Math.max(-180, u.location.lng - 0.015)},${Math.max(-85.0511, u.location.lat - 0.015)},${Math.min(180, u.location.lng + 0.015)},${Math.min(85.0511, u.location.lat + 0.015)}&layer=mapnik&marker=${u.location.lat},${u.location.lng}`
    : '';

  return (
    <Page title={u.name || u.email} subtitle={u.email} actions={<><Status v={u.status} /><Status v={u.role} /></>}>
      {act.error && <ErrorBox error={act.error} />}
      <div className="grid grid-2">
        <section className="card">
          <h2 className="card-title">Profile</h2>
          <p className="card-sub">Account and device</p>
          <dl className="kv">
            <dt>Login</dt><dd>{u.googleId ? 'Google' : 'Email + password'}</dd>
            <dt>Account ID</dt><dd className="mono">{u._id}</dd>
            <dt>Joined</dt><dd>{dt(u.createdAt)}</dd>
            <dt>Updated</dt><dd>{dt(u.updatedAt)}</dd>
            <dt>Account consent</dt><dd>{dt(u.consentAt)}</dd>
            <dt>Location</dt><dd>{hasUserLocation
              ? <><a href={`https://maps.google.com/?q=${u.location.lat},${u.location.lng}`} target="_blank" rel="noopener noreferrer">{u.location.lat.toFixed(6)}, {u.location.lng.toFixed(6)}</a><div className="muted small">Shared {dt(u.location.at)}</div></>
              : 'Not shared'}</dd>
            <dt>Notifications</dt><dd>{u.notificationsEnabled ? 'On' : 'Off'}</dd>
            <dt>Device ID</dt><dd className="mono">{device?.deviceId || 'None'}</dd>
            <dt>Browser</dt><dd>{device?.userAgent || '–'}</dd>
            <dt>Last login</dt><dd>{dt(device?.lastLoginAt)}</dd>
          </dl>
        </section>

        <section className="card">
          <h2 className="card-title">Plan & usage</h2>
          <p className="card-sub">Current plan and controls</p>
          <dl className="kv">
            <dt>Plan</dt><dd><Status v={quota.plan === 'free' ? 'pending' : 'admin'} label={quota.plan} /></dd>
            <dt>Expires</dt><dd>{day(quota.expiresAt)}</dd>
            <dt>Applies</dt><dd>{quota.type === 'unlimited' ? 'Unlimited' : <>{quota.used} used / {quota.limit} {quota.type === 'daily' ? 'today' : 'total'}</>}</dd>
            <dt>Leads</dt><dd>{!leadQuota || leadQuota.type === 'unlimited' ? 'Unlimited' : <>{leadQuota.used} used / {leadQuota.limit} {leadQuota.type === 'daily' ? 'today' : 'total'}</>}</dd>
            <dt>Total applied</dt><dd className="strong">{appliedCount}</dd>
          </dl>
          <div className="row mt">
            {u.role !== 'admin' && (
              <button className={`btn btn-sm ${blocked ? 'btn-success' : 'btn-danger'}`} onClick={() => run(`${blocked ? 'Unblock' : 'Block'} ${u.email}?`, 'POST', `/admin/users/${id}/block`, { blocked: !blocked })}>
                {blocked ? 'Unblock user' : 'Block user'}
              </button>
            )}
            <button className="btn btn-sm" onClick={() => run('Reset device? The user will be logged out and can log in on a new device.', 'POST', `/admin/users/${id}/reset-device`)}>Reset device</button>
          </div>
          <div className="row row-end mt">
            <label className="field">
              <span>Free applies used (now {u.freeAppliesUsed})</span>
              <input className="input" type="number" min="0" value={free} onChange={(e) => setFree(e.target.value)} placeholder="e.g. 0 to reset" />
            </label>
            <button className="btn btn-primary" disabled={free === ''} onClick={() => run(`Set free applies used to ${free}?`, 'PATCH', `/admin/users/${id}/free-quota`, { freeAppliesUsed: Number(free) })}>Save</button>
          </div>
          <div className="row row-end mt">
            <label className="field">
              <span>Free leads used (now {u.freeLeadsUsed || 0})</span>
              <input className="input" type="number" min="0" value={freeLeads} onChange={(e) => setFreeLeads(e.target.value)} placeholder="e.g. 0 to reset" />
            </label>
            <button className="btn btn-primary" disabled={freeLeads === ''} onClick={() => run(`Set free leads used to ${freeLeads}?`, 'PATCH', `/admin/users/${id}/free-quota`, { freeLeadsUsed: Number(freeLeads) })}>Save</button>
          </div>
        </section>
      </div>

      <UserLimits
        data={q.data}
        busy={act.isPending}
        onSave={(body) => act.mutate(['PATCH', `/admin/users/${id}/limits`, body])}
        onResetToday={() => act.mutate(['POST', `/admin/users/${id}/reset-today`])}
      />

      {hasUserLocation && (
        <section className="card mt">
          <div className="row">
            <h2 className="card-title spacer">User location map</h2>
            <button className="btn btn-sm" onClick={() => setShowMap((visible) => !visible)}>
              {showMap ? 'Hide map' : 'Load map'}
            </button>
          </div>
          <p className="card-sub">Location coordinates are sent to OpenStreetMap only after you click. The selected user’s details are shown on the map.</p>
          {showMap && (
            <div style={{ position: 'relative' }}>
              <iframe
                title={`Location map for ${u.name || u.email}`}
                src={mapUrl}
                loading="lazy"
                referrerPolicy="no-referrer"
                style={{ display: 'block', width: '100%', height: 380, border: 0, borderRadius: 12 }}
              />
              <div style={{ position: 'absolute', top: 12, left: 12, maxWidth: 'calc(100% - 24px)', padding: 12, borderRadius: 10, background: 'rgba(11, 11, 30, 0.92)', color: '#eceefe' }}>
                <div className="strong">{u.name || 'User'}</div>
                <div className="small">{u.email}</div>
                <div className="mono">{u.location.lat.toFixed(6)}, {u.location.lng.toFixed(6)}</div>
                <div className="small muted">Shared {dt(u.location.at)}</div>
              </div>
            </div>
          )}
        </section>
      )}

      <h2 className="section-title">Resumes</h2>
      <DataTable rows={resumes} columns={[
        ['File', (r) => <span className="strong">{r.fileName}</span>],
        ['Name in resume', (r) => r.parsedProfile?.name || '–'],
        ['Experience', (r) => (r.parsedProfile?.totalExperienceYears != null ? `${r.parsedProfile.totalExperienceYears} yrs` : '–')],
        ['Skills', (r) => <div className="skills">{(r.parsedProfile?.skills || []).slice(0, 6).map((s) => <span key={s} className="skill">{s}</span>)}</div>],
        ['Uploaded', (r) => day(r.uploadedAt)],
        ['Status', (r) => (r.deletedAt ? <Status v="deleted" /> : <Status v="active" />)],
      ]} empty={<div className="empty"><b>No resume uploaded</b></div>} />

      <h2 className="section-title">Subscriptions</h2>
      <DataTable rows={subscriptions} columns={[
        ['Plan', (s) => <Status v="admin" label={s.planId?.name} />], ['Start', (s) => day(s.startAt)], ['Expires', (s) => day(s.expiresAt)],
        ['Ref', (s) => <span className="mono">{s.paymentRef}</span>], ['Status', (s) => <Status v={s.status} />],
      ]} empty={<div className="empty"><b>No paid plan yet</b></div>} />

      <h2 className="section-title">Payments</h2>
      <DataTable rows={payments} columns={[
        ['Date', (p) => dt(p.createdAt)], ['Invoice', (p) => <span className="mono">{p.invoiceNo}</span>], ['Plan', (p) => p.planName],
        ['Amount', (p) => <b>{inr(p.amount)}</b>], ['UTR', (p) => <span className="mono">{p.utr || '–'}</span>], ['Status', (p) => <Status v={p.status} />],
      ]} empty={<div className="empty"><b>No payments</b></div>} />

      <h2 className="section-title">Recent applications</h2>
      <DataTable rows={applications} columns={[
        ['Date', (a) => <span className="muted">{dt(a.appliedAt)}</span>],
        ['Job', (a) => (a.jobUrl ? <a href={a.jobUrl} target="_blank" rel="noopener noreferrer" className="strong">{a.jobTitle || a.jobId}</a> : a.jobTitle)],
        ['Company', (a) => a.company || '–'], ['Site', (a) => a.platform],
        ['Score', (a) => (a.matchScore != null ? <b>{a.matchScore}%</b> : '–')],
        ['Status', (a) => <div><Status v={a.status} /><Note>{a.note}</Note></div>],
      ]} empty={<div className="empty"><b>No applications yet</b></div>} />
    </Page>
  );
}
