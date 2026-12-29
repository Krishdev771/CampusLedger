import { useState } from 'react';
import DataTable from '../../components/DataTable.jsx';
import { Loaded } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import Icon from '../../components/Icon.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { ConfirmModal, FormModal } from '../../components/Modal.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';
import { sectionLabel } from '../../utils/format.js';
import ClassStudents from './ClassStudents.jsx';

const loadLookups = async () => {
  const [faculty, subjects, sections, semesters] = await Promise.all([
    adminApi.users({ role: 'faculty', isActive: true, limit: 100 }), adminApi.list('subjects'), adminApi.list('sections'), adminApi.list('semesters'),
  ]);
  return { faculty: faculty.items, subjects, sections, semesters };
};

export default function TeachingClasses() {
  const [filters, setFilters] = useState({});
  const [dialog, setDialog] = useState(null); // { type, row }
  const lookups = useApi(loadLookups, []);
  const classes = useApi(() => adminApi.assignments(filters.semesterId), [filters.semesterId]);
  const close = () => setDialog(null);
  const open = (type, row) => () => setDialog({ type, row });
  const facultyField = { name: 'facultyId', label: 'Faculty member', type: 'select', options: (lookups.data?.faculty ?? []).map((item) => [item.id, `${item.fullName} (${item.employeeCode})`]) };
  return (
    <>
      <PageHeader title="Classes and faculty" description="A class is one subject taught to one section by a faculty member.">
        <button type="button" className="button primary" disabled={!lookups.data} onClick={open('create')}><Icon name="plus" size={18} />Add class</button>
      </PageHeader>
      <Filters values={filters} onChange={setFilters}
        fields={[{ name: 'semesterId', label: 'Semester', type: 'select', options: (lookups.data?.semesters ?? []).map((item) => [item.id, item.name]) }]} />
      <Card flush>
        <Loaded state={classes}>
          {(rows) => (
            <DataTable caption="Classes" rows={rows} empty="No classes have been created." columns={[
              { label: 'Subject', render: (row) => <><strong>{row.subjectName}</strong><small>{row.subjectCode}</small></> },
              { label: 'Section', align: 'nowrap', render: (row) => <>{sectionLabel(row)}<small>{row.semesterName}</small></> },
              { label: 'Faculty', render: (row) => row.facultyName },
              { label: 'Students', align: 'end', render: (row) => row.students },
              { label: 'Weekly slots', align: 'end', render: (row) => row.slots },
              {
                label: 'Actions', align: 'end',
                render: (row) => (
                  <span className="actions">
                    <button type="button" className="button small" onClick={open('students', row)}>Students</button>
                    <button type="button" className="button small" disabled={!lookups.data} onClick={open('faculty', row)}>Reassign</button>
                    <button type="button" className="button small" onClick={open('delete', row)}>Delete</button>
                  </span>
                ),
              },
            ]} />
          )}
        </Loaded>
      </Card>
      {dialog?.type === 'create' && (
        <FormModal title="Add class" submitLabel="Add class" success="Class added" onClose={close}
          fields={[
            { name: 'sectionId', label: 'Section', type: 'select', options: lookups.data.sections.map((item) => [item.id, `${sectionLabel(item)}, ${item.semesterName}`]), hint: 'All active students of the section are enrolled.' },
            { name: 'subjectId', label: 'Subject', type: 'select', options: lookups.data.subjects.map((item) => [item.id, `${item.code} ${item.name}`]) },
            facultyField,
          ]}
          onSubmit={async (values) => { await adminApi.createAssignment(values); await classes.reload(); }} />
      )}
      {dialog?.type === 'faculty' && (
        <FormModal title={`Reassign ${dialog.row.subjectCode}, ${sectionLabel(dialog.row)}`} fields={[facultyField]} initial={dialog.row} success="Faculty reassigned" onClose={close}
          onSubmit={async (values) => { await adminApi.reassignFaculty(dialog.row.id, values.facultyId); await classes.reload(); }}>
          <p>The new faculty member also takes over the existing attendance records of this class.</p>
        </FormModal>
      )}
      {dialog?.type === 'delete' && (
        <ConfirmModal title={`Delete ${dialog.row.subjectCode}, ${sectionLabel(dialog.row)}`} confirmLabel="Delete class" success="Class deleted" danger onClose={close}
          onConfirm={async () => { await adminApi.remove('assignments', dialog.row.id); await classes.reload(); }}>
          <p>Its timetable slots and enrolments are deleted too. A class with attendance history cannot be deleted.</p>
        </ConfirmModal>
      )}
      {dialog?.type === 'students' && <ClassStudents assignment={dialog.row} onClose={() => { close(); classes.reload(); }} />}
    </>
  );
}
