import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Badge, PercentBar, StatusBadge } from '../../components/Attendance.jsx';
import DataTable from '../../components/DataTable.jsx';
import { Loaded } from '../../components/Feedback.jsx';
import { Card, Figures, PageHeader } from '../../components/Layout.jsx';
import { Modal } from '../../components/Modal.jsx';
import TrendChart from '../../components/TrendChart.jsx';
import { useApi } from '../../hooks/useApi.js';
import { facultyApi } from '../../services/faculty.service.js';
import { formatDate, METHOD_LABELS, sectionLabel } from '../../utils/format.js';

function StudentRecords({ classId, student, onClose }) {
  const records = useApi(() => facultyApi.studentInClass(classId, student.studentId), [classId, student.studentId]);
  return (
    <Modal title={`${student.rollNumber} ${student.fullName}`} onClose={onClose} wide>
      <Loaded state={records}>
        {(rows) => (
          <DataTable caption="Attendance of this student" rows={rows} rowKey={(row) => row.sessionId} columns={[
            { label: 'Date', align: 'nowrap', render: (row) => formatDate(row.sessionDate) },
            { label: 'Status', render: (row) => <StatusBadge status={row.status} /> },
            { label: 'Recorded', render: (row) => METHOD_LABELS[row.method] },
            { label: 'Register', align: 'end', render: (row) => <Link to={`/faculty/sessions/${row.sessionId}`}>View</Link> },
          ]} />
        )}
      </Loaded>
    </Modal>
  );
}

export default function ClassDetail() {
  const { id } = useParams();
  const classes = useApi(facultyApi.classes, []);
  const statistics = useApi(() => facultyApi.classStatistics(id), [id]);
  const [student, setStudent] = useState(null);
  const current = classes.data?.find((item) => String(item.id) === id);
  return (
    <>
      <PageHeader title={current ? `${current.subjectCode} ${current.subjectName}` : 'Class'} description={current && `${sectionLabel(current)}, ${current.semesterName}`}>
        <Link className="button" to="/faculty/classes">All classes</Link>
      </PageHeader>
      <Loaded state={statistics}>
        {({ minimumPercentage, students, trend }) => {
          const below = students.filter((row) => row.percentage != null && row.percentage < minimumPercentage).length;
          const enrolledFaces = students.filter((row) => row.faceSamples >= 3).length;
          return (
            <div className="stack">
              <Figures items={[
                { label: 'Students', value: students.length, icon: 'users' },
                { label: `Below ${minimumPercentage}%`, value: below, icon: 'alert', tone: 'absent' },
                { label: 'Faces enrolled', value: enrolledFaces, note: 'can check in themselves', icon: 'shield', tone: 'present' },
              ]} />
              <Card title="Attendance by session"><TrendChart points={trend} minimum={minimumPercentage} label={`Share of students present, last ${trend.length} sessions`} /></Card>
              <Card title="Students" flush>
                <DataTable caption="Students" rows={students} rowKey={(row) => row.studentId} empty="No students are enrolled." columns={[
                  { label: 'Roll number', render: (row) => row.rollNumber },
                  { label: 'Name', render: (row) => <button type="button" className="link" onClick={() => setStudent(row)}>{row.fullName}</button> },
                  { label: 'Attended', align: 'end nowrap', render: (row) => `${row.present} of ${row.total}` },
                  { label: 'Attendance', render: (row) => <PercentBar value={row.percentage} minimum={minimumPercentage} /> },
                  { label: 'Face', render: (row) => <Badge tone={row.faceSamples >= 3 ? 'present' : 'neutral'}>{row.faceSamples >= 3 ? 'Enrolled' : 'Not enrolled'}</Badge> },
                ]} />
              </Card>
            </div>
          );
        }}
      </Loaded>
      {student && <StudentRecords classId={id} student={student} onClose={() => setStudent(null)} />}
    </>
  );
}
