// User ki limits admin badha/ghata sakta hai. Khali box = plan ka default.
import { useEffect, useState } from 'react';

const APPLY_ROWS = [
  ['dailyApplyLimit', 'Applies per day', 'Paid and launch plans'],
  ['totalApplies', 'Total applies', 'Free plan'],
  ['dailyLeadLimit', 'Leads per day', 'Paid and launch plans'],
  ['totalLeads', 'Total leads', 'Free plan'],
  ['resumeLimit', 'Resumes', 'All plans'],
  ['aiCallsPerDay', 'AI calls per day', 'Plans that use our Gemini key'],
];
const MAIL_ROWS = [
  ['emails', 'Emails generated per day'],
  ['chat', 'Chat messages per day'],
  ['resumes', 'Resume uploads per day'],
  ['sends', 'Emails sent per day'],
];

const toInput = (v) => (v == null ? '' : String(v));

export default function UserLimits({ data, busy, onSave, onResetToday }) {
  const { quota, leadQuota, limits, jobmail, resumes } = data;
  const isFree = quota.plan === 'free';
  const unlimited = quota.type === 'unlimited';

  const initial = () => ({
    ...Object.fromEntries(APPLY_ROWS.map(([k]) => [k, toInput(limits?.overrides?.[k])])),
    ...Object.fromEntries(MAIL_ROWS.map(([k]) => [`jm.${k}`, toInput(jobmail?.overrides?.[k])])),
  });
  const [form, setForm] = useState(initial);
  useEffect(() => setForm(initial()), [data]); // eslint-disable-line react-hooks/exhaustive-deps

  const used = {
    dailyApplyLimit: quota.type === 'daily' ? quota.used : null,
    totalApplies: quota.type === 'total' ? quota.used : null,
    dailyLeadLimit: leadQuota?.type === 'daily' ? leadQuota.used : null,
    totalLeads: leadQuota?.type === 'total' ? leadQuota.used : null,
    resumeLimit: resumes.filter((r) => !r.deletedAt).length,
    aiCallsPerDay: limits?.aiCallsUsedToday ?? null,
  };
  const inPlan = { dailyApplyLimit: !isFree, totalApplies: isFree, dailyLeadLimit: !isFree, totalLeads: isFree, resumeLimit: true, aiCallsPerDay: quota.aiKey === 'owner' };

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const step = (k, def, d) => {
    const cur = form[k] === '' ? Number(def) || 0 : Number(form[k]);
    set(k, String(Math.max(0, cur + d)));
  };

  const body = () => {
    const out = {};
    const jm = {};
    const norm = (v) => (v === '' ? null : Number(v));
    for (const [k] of APPLY_ROWS) if (norm(form[k]) !== (limits?.overrides?.[k] ?? null)) out[k] = norm(form[k]);
    for (const [k] of MAIL_ROWS) if (norm(form[`jm.${k}`]) !== (jobmail?.overrides?.[k] ?? null)) jm[k] = norm(form[`jm.${k}`]);
    if (Object.keys(jm).length) out.jobmail = jm;
    return out;
  };
  const changes = body();
  const dirty = Object.keys(changes).length > 0;
  const invalid = Object.entries(form).some(([, v]) => v !== '' && !(Number.isInteger(Number(v)) && Number(v) >= 0));
  const hasOverrides = Object.keys(limits?.overrides || {}).length + Object.keys(jobmail?.overrides || {}).length > 0;

  const resetAll = () => {
    if (!confirm('Set all limits for this user back to their plan defaults?')) return;
    onSave({
      ...Object.fromEntries(APPLY_ROWS.map(([k]) => [k, null])),
      jobmail: Object.fromEntries(MAIL_ROWS.map(([k]) => [k, null])),
    });
  };

  const row = ({ k, label, hint, def, usedVal, active }) => (
    <tr key={k} style={active === false ? { opacity: 0.55 } : undefined}>
      <td data-label="Limit"><div className="strong">{label}</div>{hint && <div className="muted small">{hint}</div>}</td>
      <td data-label="Used">{usedVal ?? '–'}</td>
      <td data-label="Plan default">{def ?? '–'}</td>
      <td data-label="This user">
        <div className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
          <button type="button" className="btn btn-sm" aria-label={`Decrease ${label}`} onClick={() => step(k, def, -1)}>−</button>
          <input className="input" style={{ width: 90 }} type="number" min="0" value={form[k]} placeholder={def != null ? String(def) : 'default'}
            onChange={(e) => set(k, e.target.value)} aria-label={label} />
          <button type="button" className="btn btn-sm" aria-label={`Increase ${label}`} onClick={() => step(k, def, 1)}>+</button>
        </div>
      </td>
    </tr>
  );

  return (
    <section className="card mt">
      <div className="row">
        <h2 className="card-title spacer">Limits</h2>
        <button className="btn btn-sm" disabled={busy} onClick={() => confirm("Reset today's usage (applies, leads, AI calls and JobMail) to 0?") && onResetToday()}>Reset today's usage</button>
        {hasOverrides && <button className="btn btn-sm" disabled={busy} onClick={resetAll}>Use plan defaults</button>}
      </div>
      <p className="card-sub">
        {unlimited
          ? 'This user is an admin, so no limits apply.'
          : <>Change any limit for this user only. Leave a box empty to use the plan default. Current plan: <b>{quota.plan}</b>. Faded rows are not used on this plan.</>}
      </p>

      <h3 className="small strong">Job Apply AI</h3>
      <div className="table-wrap">
        <table className="table">
          <thead><tr><th>Limit</th><th>Used</th><th>Plan default</th><th>This user</th></tr></thead>
          <tbody>
            {APPLY_ROWS.map(([k, label, hint]) => (
              row({ k, label, hint, def: limits?.defaults?.[k], usedVal: used[k], active: inPlan[k] })
            ))}
          </tbody>
        </table>
      </div>

      <h3 className="small strong mt">JobMail AI</h3>
      {jobmail ? (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Limit</th><th>Used today</th><th>Default</th><th>This user</th></tr></thead>
            <tbody>
              {MAIL_ROWS.map(([k, label]) => (
                row({ k: `jm.${k}`, label, hint: null, def: jobmail.defaults?.[k], usedVal: jobmail.used?.[k] })
              ))}
            </tbody>
          </table>
          <p className="muted small">Default depends on whether the user added their own Gemini key ({jobmail.ownKey ? 'added' : 'not added'}).{jobmail.trial ? ' No key = free trial: emails, chat and resumes are counted for the whole account (not daily). Raise a limit here to extend the trial.' : ''}</p>
        </div>
      ) : <p className="muted small">JobMail data is not available.</p>}

      <div className="row row-end mt">
        <span className="spacer muted small">{invalid ? 'Use whole numbers, 0 or more.' : dirty ? 'You have unsaved changes.' : ''}</span>
        <button className="btn" disabled={busy || !dirty} onClick={() => setForm(initial())}>Undo</button>
        <button className="btn btn-primary" disabled={busy || !dirty || invalid} onClick={() => onSave(changes)}>{busy ? 'Saving…' : 'Save limits'}</button>
      </div>
    </section>
  );
}
