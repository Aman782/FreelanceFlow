import { CalendarClock, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { followUpsApi } from '../api/endpoints.js';
import FollowUpForm from '../components/followUps/FollowUpForm.jsx';
import FollowUpList from '../components/followUps/FollowUpList.jsx';
import Button from '../components/ui/Button.jsx';
import ConfirmDialog from '../components/ui/ConfirmDialog.jsx';
import { Card, FilterTabs, PageHeader } from '../components/ui/Display.jsx';
import { EmptyState, ErrorAlert, PageLoader } from '../components/ui/Feedback.jsx';
import { Pagination } from '../components/ui/ListControls.jsx';
import Modal from '../components/ui/Modal.jsx';
import { useToast } from '../context/ToastContext.jsx';
import { useApi } from '../hooks/useApi.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { useOpenFromQuery, useQueryParams } from '../hooks/useQueryParams.js';
import { todayISO } from '../utils/dates.js';

/** Each tab maps to API filters. "today" is the browser's date, so overdue matches the user's calendar. */
const VIEWS = {
  upcoming: { label: 'Upcoming', query: { range: 'upcoming' }, empty: 'Nothing scheduled. Add a follow-up to stay on top of clients.' },
  overdue: { label: 'Overdue', query: { range: 'overdue' }, empty: 'Nothing overdue. Nice work!' },
  done: { label: 'Done', query: { status: 'done' }, empty: 'Completed follow-ups will appear here.' },
  all: { label: 'All', query: {}, empty: 'No follow-ups yet.' },
};
const TABS = Object.entries(VIEWS).map(([value, view]) => ({ value, label: view.label }));
const LIMIT = 20;

export default function FollowUpsPage() {
  useDocumentTitle('Follow-ups');
  const toast = useToast();
  const { get, update } = useQueryParams();
  const view = VIEWS[get('view')] ? get('view') : 'upcoming';
  const page = Number(get('page', '1')) || 1;

  const { data: followUps, meta, loading, error, reload } = useApi(
    (signal) => followUpsApi.list({ ...VIEWS[view].query, today: todayISO(), page, limit: LIMIT }, signal),
    [view, page],
  );

  const [formTarget, setFormTarget] = useState(null); // null · {} new · follow-up
  const [deleteTarget, setDeleteTarget] = useState(null);
  const editing = Boolean(formTarget?.id);
  useOpenFromQuery(() => setFormTarget({}));

  useEffect(() => {
    if (!loading && followUps?.length === 0 && page > 1) update({ page: page - 1 });
  }, [loading, followUps, page, update]);

  function handleSaved() {
    toast.success(editing ? 'Follow-up updated' : 'Follow-up added');
    setFormTarget(null);
    reload();
  }

  async function handleToggle(followUp) {
    const done = followUp.status !== 'done';
    try {
      await followUpsApi.update(followUp.id, { status: done ? 'done' : 'pending' });
      toast.success(done ? 'Marked as done' : 'Moved back to pending');
      reload();
    } catch (failure) {
      toast.error(failure.message);
    }
  }

  async function handleDelete() {
    await followUpsApi.remove(deleteTarget.id);
    toast.success('Follow-up deleted');
    setDeleteTarget(null);
    reload();
  }

  let content;
  if (loading && !followUps) content = <PageLoader label="Loading follow-ups…" />;
  else if (error) content = <div className="p-4"><ErrorAlert title="Couldn't load follow-ups" message={error.message} onRetry={reload} /></div>;
  else if (followUps.length === 0) content = <EmptyState icon={CalendarClock} title={`No ${VIEWS[view].label.toLowerCase()} follow-ups`} description={VIEWS[view].empty} />;
  else content = <FollowUpList followUps={followUps} onToggle={handleToggle} onEdit={setFormTarget} onDelete={setDeleteTarget} />;

  return (
    <>
      <PageHeader
        title="Follow-ups"
        description="Reminders to check in with clients, chase payments or send updates."
        actions={<Button icon={Plus} onClick={() => setFormTarget({})}>Add follow-up</Button>}
      />

      <div className="mb-4">
        <FilterTabs label="Show follow-ups" options={TABS} value={view} onChange={(value) => update({ view: value === 'upcoming' ? null : value })} />
      </div>

      <Card>
        {content}
        <Pagination meta={meta} onPageChange={(next) => update({ page: next })} itemLabel="follow-ups" />
      </Card>

      <Modal open={formTarget !== null} onClose={() => setFormTarget(null)} title={editing ? 'Edit follow-up' : 'Add follow-up'}>
        <FollowUpForm followUp={editing ? formTarget : undefined} onSaved={handleSaved} onCancel={() => setFormTarget(null)} />
      </Modal>

      <ConfirmDialog
        open={deleteTarget !== null}
        title="Delete follow-up?"
        message="This reminder will be permanently deleted."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </>
  );
}
