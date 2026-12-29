import { useState } from 'react';
import { Badge } from '../../components/Attendance.jsx';
import { Person } from '../../components/Avatar.jsx';
import DataTable, { Pagination } from '../../components/DataTable.jsx';
import { Loaded } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import Icon from '../../components/Icon.jsx';
import { Card, PageHeader, Tabs } from '../../components/Layout.jsx';
import { ConfirmModal, FormModal } from '../../components/Modal.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';
import { formatDate, sectionLabel } from '../../utils/format.js';
import FaceEnrolment from './FaceEnrolment.jsx';

const ROLES = { student: 'student', faculty: 'faculty member', admin: 'administrator' };

function faceState(row) {
  if (row.faceSamples >= 3) return <Badge tone="present">Enrolled</Badge>;
  return row.hasConsent ? <Badge tone="warning">Ready to enrol</Badge> : <Badge>No consent</Badge>;
}

function userFields(role, isNew, sectionOptions) {
  const roleFields = {
    student: [
      { name: 'rollNumber', label: 'Roll number', maxLength: 30 },
      { name: 'sectionId', label: 'Section', type: 'select', options: sectionOptions, hint: 'The student is enrolled in every class of the section.' },
      { name: 'admissionYear', label: 'Admission year', type: 'number', min: 2000, max: 2100 },
    ],
    faculty: [
      { name: 'employeeCode', label: 'Employee code', maxLength: 30 },
      { name: 'department', label: 'Department', maxLength: 120 },
      { name: 'designation', label: 'Designation', maxLength: 80 },
    ],
    admin: [],
  };
  return [
    { name: 'fullName', label: 'Full name', maxLength: 120 },
    { name: 'email', label: 'Email', type: 'email', maxLength: 190 },
    ...roleFields[role],
    {
      name: 'password', label: isNew ? 'Initial password' : 'New password (optional)', type: 'password', required: isNew, minLength: 8, autoComplete: 'new-password',
      hint: isNew ? 'At least 8 characters, with a letter and a number.' : 'Leave empty to keep the current one.',
    },
  ];
}

export default function People() {
  const { user } = useAuth();
  const [role, setRole] = useState('student');
  const [filters, setFilters] = useState({});
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState(null); // { type, row }
  const sections = useApi(() => adminApi.list('sections'), []);
  const people = useApi(() => adminApi.users({ ...filters, role, page }), [filters, role, page]);
  const sectionOptions = (sections.data ?? []).map((item) => [item.id, `${sectionLabel(item)}, ${item.semesterName}`]);
  const close = () => setDialog(null);

  const extraColumns = {
    student: [
      { label: 'Roll number', render: (row) => <>{row.rollNumber}<small>{sectionLabel(row)}, {row.semesterName}</small></> },
      { label: 'Face', align: 'nowrap', render: faceState },
    ],
    faculty: [{ label: 'Code', render: (row) => row.employeeCode }, { label: 'Department', render: (row) => <>{row.designation}<small>{row.department}</small></> }],
    admin: [],
  };
  const columns = [
    { label: 'Name', render: (row) => <Person name={row.fullName} detail={row.email} /> },
    ...extraColumns[role],
    { label: 'Account', render: (row) => <><Badge tone={row.isActive ? 'present' : 'neutral'}>{row.isActive ? 'Active' : 'Deactivated'}</Badge><small>{row.lastLoginAt ? `Signed in ${formatDate(row.lastLoginAt)}` : 'Never signed in'}</small></> },
    {
      label: 'Actions', align: 'end',
      render: (row) => (
        <span className="actions">
          {role === 'student' && <button type="button" className="button small" disabled={!row.isActive} onClick={() => setDialog({ type: 'face', row })}>Face</button>}
          <button type="button" className="button small" onClick={() => setDialog({ type: 'edit', row })}>Edit</button>
          {row.id !== user.id && <button type="button" className="button small" onClick={() => setDialog({ type: 'active', row })}>{row.isActive ? 'Deactivate' : 'Activate'}</button>}
        </span>
      ),
    },
  ];
  const filterFields = [
    { name: 'search', label: 'Search', type: 'search', placeholder: 'Name, email or number' },
    { name: 'isActive', label: 'Account', type: 'select', options: [['true', 'Active'], ['false', 'Deactivated']] },
  ];
  if (role === 'student') filterFields.splice(1, 0, { name: 'sectionId', label: 'Section', type: 'select', options: sectionOptions });

  return (
    <>
      <PageHeader title="People" description="Accounts are deactivated rather than deleted, so attendance history stays complete.">
        <button type="button" className="button primary" onClick={() => setDialog({ type: 'edit', row: null })}><Icon name="plus" size={18} />Add {ROLES[role]}</button>
      </PageHeader>
      <Filters fields={filterFields} values={filters} onChange={(next) => { setFilters(next); setPage(1); }} />
      <Card flush>
        <Tabs items={[['student', 'Students'], ['faculty', 'Faculty'], ['admin', 'Administrators']]} value={role}
          onChange={(next) => { setRole(next); setFilters({}); setPage(1); people.setData(null); }} />
        <Loaded state={people}>
          {(data) => (
            <>
              <DataTable caption="People" columns={columns} rows={data.items} empty="No accounts match these filters." />
              <Pagination {...data} onChange={setPage} />
            </>
          )}
        </Loaded>
      </Card>
      {dialog?.type === 'edit' && (
        <FormModal
          title={dialog.row ? `Edit ${dialog.row.fullName}` : `Add ${ROLES[role]}`} fields={userFields(role, !dialog.row, sectionOptions)}
          initial={dialog.row ?? {}} success={dialog.row ? 'Changes saved' : 'Account created'} onClose={close}
          onSubmit={async (values) => { await adminApi.saveUser({ ...values, role }, dialog.row?.id); await people.reload(); }}
        />
      )}
      {dialog?.type === 'active' && (
        <ConfirmModal title={`${dialog.row.isActive ? 'Deactivate' : 'Activate'} ${dialog.row.fullName}`} confirmLabel={dialog.row.isActive ? 'Deactivate' : 'Activate'}
          success={dialog.row.isActive ? 'Account deactivated' : 'Account activated'} danger={Boolean(dialog.row.isActive)} onClose={close}
          onConfirm={async () => { await adminApi.setActive(dialog.row.id, !dialog.row.isActive); await people.reload(); }}>
          <p>{dialog.row.isActive ? 'They are signed out immediately and cannot sign in again. Their records are kept.' : 'They can sign in again with their existing password.'}</p>
        </ConfirmModal>
      )}
      {dialog?.type === 'face' && <FaceEnrolment student={dialog.row} onClose={() => { close(); people.reload(); }} />}
    </>
  );
}
