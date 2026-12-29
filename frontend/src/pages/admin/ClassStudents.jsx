import { useState } from 'react';
import { Person } from '../../components/Avatar.jsx';
import DataTable from '../../components/DataTable.jsx';
import { ErrorNotice, Loaded } from '../../components/Feedback.jsx';
import { Field, Modal } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';

/** Enrols or removes single students, for electives and repeat students. */
export default function ClassStudents({ assignment, onClose }) {
  const students = useApi(() => adminApi.classStudents(assignment.id), [assignment.id]);
  const [rollNumber, setRollNumber] = useState('');
  const { run, busy, error } = useAction();
  const add = (event) => {
    event.preventDefault();
    run(async () => {
      await adminApi.enrolStudent(assignment.id, rollNumber);
      setRollNumber('');
      await students.reload();
    });
  };
  return (
    <Modal title={`${assignment.subjectCode} students`} onClose={onClose} wide>
      <form className="filters" onSubmit={add}>
        <Field label="Enrol by roll number" value={rollNumber} onChange={setRollNumber} maxLength={30} />
        <button className="button primary" disabled={busy}>Enrol student</button>
      </form>
      <ErrorNotice error={error} />
      <Loaded state={students}>
        {(rows) => (
          <DataTable caption="Enrolled students" rows={rows} rowKey={(row) => row.studentId} empty="No students are enrolled." columns={[
            { label: 'Student', render: (row) => <Person name={`${row.fullName}${row.isActive ? '' : ' (deactivated)'}`} detail={row.rollNumber} /> },
            {
              label: 'Action', align: 'end',
              render: (row) => (
                <button type="button" className="button small" disabled={busy} aria-label={`Remove ${row.fullName}`}
                  onClick={() => run(async () => { await adminApi.removeStudent(assignment.id, row.studentId); await students.reload(); })}>Remove</button>
              ),
            },
          ]} />
        )}
      </Loaded>
    </Modal>
  );
}
