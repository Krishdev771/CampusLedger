import { useState } from 'react';
import { Loaded } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import Icon from '../../components/Icon.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { ConfirmModal, FormModal } from '../../components/Modal.jsx';
import Timetable from '../../components/Timetable.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';
import { formatTime, sectionLabel, WEEKDAYS } from '../../utils/format.js';

export default function ManageTimetable() {
  const sections = useApi(() => adminApi.list('sections'), []);
  const semesters = useApi(() => adminApi.list('semesters'), []);
  const classes = useApi(() => adminApi.assignments(), []);
  const [chosen, setChosen] = useState(null);
  const [dialog, setDialog] = useState(null); // { type, slot }

  // One section at a time stays readable; start with one of the current semester.
  const current = semesters.data?.find((item) => item.isCurrent)?.id;
  const sectionId = chosen ?? String((sections.data?.find((item) => item.semesterId === current) ?? sections.data?.[0])?.id ?? '');
  const schedules = useApi(() => adminApi.schedules(), []);
  const slots = (schedules.data ?? []).filter((slot) => !sectionId || String(slot.sectionId) === sectionId);
  const sectionClasses = (classes.data ?? []).filter((item) => !sectionId || String(item.sectionId) === sectionId);
  const close = () => setDialog(null);
  const { slot } = dialog ?? {};
  return (
    <>
      <PageHeader title="Timetable" description="Select a slot to change it. Clashes of section, faculty and room are rejected.">
        <button type="button" className="button primary" disabled={!classes.data} onClick={() => setDialog({ type: 'edit' })}><Icon name="plus" size={18} />Add slot</button>
      </PageHeader>
      <Filters values={{ sectionId }} onChange={(next) => setChosen(next.sectionId ?? '')}
        fields={[{ name: 'sectionId', label: 'Section', type: 'select', options: (sections.data ?? []).map((item) => [item.id, `${sectionLabel(item)}, ${item.semesterName}`]) }]} />
      <Card><Loaded state={schedules}>{() => <Timetable slots={slots} showFaculty onSelect={(item) => setDialog({ type: 'edit', slot: item })} />}</Loaded></Card>
      {dialog?.type === 'edit' && (
        <FormModal title={slot ? 'Edit slot' : 'Add slot'} success="Timetable updated" onClose={close}
          initial={slot ? { ...slot, startTime: formatTime(slot.startTime), endTime: formatTime(slot.endTime) } : {}}
          fields={[
            { name: 'assignmentId', label: 'Class', type: 'select', disabled: Boolean(slot), options: sectionClasses.map((item) => [item.id, `${item.subjectCode} ${item.subjectName}, ${sectionLabel(item)}`]) },
            { name: 'dayOfWeek', label: 'Day', type: 'select', options: WEEKDAYS.map((name, day) => [day, name]) },
            { name: 'startTime', label: 'Start time', type: 'time' }, { name: 'endTime', label: 'End time', type: 'time' },
            { name: 'room', label: 'Room', maxLength: 40 },
          ]}
          onSubmit={async (values) => { await adminApi.saveSchedule(values, slot?.id); await Promise.all([schedules.reload(), classes.reload()]); }}>
          {slot && <button type="button" className="link" onClick={() => setDialog({ type: 'delete', slot })}>Delete this slot</button>}
        </FormModal>
      )}
      {dialog?.type === 'delete' && (
        <ConfirmModal title="Delete slot" confirmLabel="Delete slot" success="Slot deleted" danger onClose={close}
          onConfirm={async () => { await adminApi.remove('schedules', slot.id); await schedules.reload(); }}>
          <p>{slot.subjectCode}, {WEEKDAYS[slot.dayOfWeek]} at {formatTime(slot.startTime)}. Attendance already recorded for it is kept.</p>
        </ConfirmModal>
      )}
    </>
  );
}
