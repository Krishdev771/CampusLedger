import { useState } from 'react';
import { Badge } from '../../components/Attendance.jsx';
import DataTable from '../../components/DataTable.jsx';
import { Loaded } from '../../components/Feedback.jsx';
import Icon from '../../components/Icon.jsx';
import { Card, PageHeader, Tabs } from '../../components/Layout.jsx';
import { ConfirmModal, FormModal } from '../../components/Modal.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';
import { formatDate } from '../../utils/format.js';

// Everything that differs between the four record types.
const buildResources = (courses, semesters) => {
  const course = { name: 'courseId', label: 'Course', type: 'select', options: courses.map((item) => [item.id, `${item.code} ${item.name}`]) };
  return {
    courses: {
      singular: 'course', title: (row) => row.code,
      fields: [{ name: 'code', label: 'Code', maxLength: 20 }, { name: 'name', label: 'Name', maxLength: 150 }],
      columns: [{ label: 'Code', render: (row) => <strong>{row.code}</strong> }, { label: 'Name', render: (row) => row.name }],
    },
    semesters: {
      singular: 'semester', title: (row) => row.name,
      fields: [
        { name: 'name', label: 'Name', maxLength: 60 }, { name: 'startDate', label: 'Start date', type: 'date' },
        { name: 'endDate', label: 'End date', type: 'date' }, { name: 'isCurrent', label: 'This is the current semester', type: 'checkbox' },
      ],
      columns: [
        { label: 'Name', render: (row) => <strong>{row.name}</strong> },
        { label: 'Dates', render: (row) => `${formatDate(row.startDate)} to ${formatDate(row.endDate)}` },
        { label: 'State', render: (row) => (row.isCurrent ? <Badge tone="info">Current</Badge> : '') },
      ],
      prepare: (values) => ({ ...values, isCurrent: Boolean(values.isCurrent) }),
    },
    sections: {
      singular: 'section', title: (row) => `${row.courseCode} Year ${row.studyYear} ${row.name}`,
      fields: [
        course, { name: 'semesterId', label: 'Semester', type: 'select', options: semesters.map((item) => [item.id, item.name]) },
        { name: 'studyYear', label: 'Year of study', type: 'number', min: 1, max: 6 }, { name: 'name', label: 'Section name', maxLength: 20 },
      ],
      columns: [
        { label: 'Section', render: (row) => <strong>{row.name}</strong> }, { label: 'Course', render: (row) => row.courseCode },
        { label: 'Year', render: (row) => row.studyYear }, { label: 'Semester', render: (row) => row.semesterName },
        { label: 'Students', align: 'end', render: (row) => row.students },
      ],
    },
    subjects: {
      singular: 'subject', title: (row) => row.code,
      fields: [course, { name: 'code', label: 'Code', maxLength: 20 }, { name: 'name', label: 'Name', maxLength: 150 }, { name: 'credits', label: 'Credits', type: 'number', min: 0, max: 30 }],
      columns: [
        { label: 'Code', render: (row) => <strong>{row.code}</strong> }, { label: 'Name', render: (row) => row.name },
        { label: 'Course', render: (row) => row.courseCode }, { label: 'Credits', align: 'end', render: (row) => row.credits },
      ],
    },
  };
};

export default function Academics() {
  const [resource, setResource] = useState('courses');
  const [dialog, setDialog] = useState(null); // { type, row }
  const lookups = useApi(async () => {
    const [courses, semesters] = await Promise.all([adminApi.list('courses'), adminApi.list('semesters')]);
    return { courses, semesters };
  }, []);
  const records = useApi(() => adminApi.list(resource), [resource]);
  const config = buildResources(lookups.data?.courses ?? [], lookups.data?.semesters ?? [])[resource];
  const refresh = () => Promise.all([records.reload(), lookups.reload()]);
  const close = () => setDialog(null);

  const columns = [...config.columns, {
    label: 'Actions', align: 'end',
    render: (row) => (
      <span className="actions">
        <button type="button" className="button small" onClick={() => setDialog({ type: 'edit', row })}>Edit</button>
        <button type="button" className="button small" onClick={() => setDialog({ type: 'delete', row })}>Delete</button>
      </span>
    ),
  }];
  return (
    <>
      <PageHeader title="Academic structure" description="A section is a group of students on a course during one semester.">
        <button type="button" className="button primary" onClick={() => setDialog({ type: 'edit', row: null })}><Icon name="plus" size={18} />Add {config.singular}</button>
      </PageHeader>
      <Card flush>
        <Tabs items={[['courses', 'Courses'], ['semesters', 'Semesters'], ['sections', 'Sections'], ['subjects', 'Subjects']]} value={resource}
          onChange={(next) => { records.setData(null); setResource(next); }} />
        <Loaded state={records}>{(rows) => <DataTable caption={resource} columns={columns} rows={rows} />}</Loaded>
      </Card>
      {dialog?.type === 'edit' && (
        <FormModal title={dialog.row ? `Edit ${config.title(dialog.row)}` : `Add ${config.singular}`} fields={config.fields} initial={dialog.row ?? {}} success="Saved" onClose={close}
          onSubmit={async (values) => {
            await adminApi.save(resource, config.prepare?.(values) ?? values, dialog.row?.id);
            await refresh();
          }} />
      )}
      {dialog?.type === 'delete' && (
        <ConfirmModal title={`Delete ${config.title(dialog.row)}`} confirmLabel="Delete" success="Deleted" danger onClose={close}
          onConfirm={async () => { await adminApi.remove(resource, dialog.row.id); await refresh(); }}>
          <p>This is possible only while nothing else uses this {config.singular}.</p>
        </ConfirmModal>
      )}
    </>
  );
}
