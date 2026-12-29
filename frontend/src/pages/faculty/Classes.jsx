import { Link } from 'react-router-dom';
import DataTable from '../../components/DataTable.jsx';
import { Loaded } from '../../components/Feedback.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import { useApi } from '../../hooks/useApi.js';
import { facultyApi } from '../../services/faculty.service.js';
import { sectionLabel } from '../../utils/format.js';

export default function Classes() {
  const classes = useApi(facultyApi.classes, []);
  return (
    <>
      <PageHeader title="My classes" description="Subjects assigned to you, with average attendance." />
      <Card flush>
        <Loaded state={classes}>
          {(rows) => (
            <DataTable caption="Assigned classes" rows={rows} empty="No classes are assigned to you." columns={[
              { label: 'Subject', render: (row) => <><strong>{row.subjectCode}</strong> {row.subjectName}</> },
              { label: 'Section', render: (row) => sectionLabel(row) },
              { label: 'Semester', render: (row) => row.semesterName },
              { label: 'Students', align: 'end', render: (row) => row.students },
              { label: 'Sessions', align: 'end', render: (row) => row.sessions },
              { label: 'Average', align: 'end', render: (row) => (row.percentage == null ? '–' : `${row.percentage}%`) },
              { label: 'Details', align: 'end', render: (row) => <Link to={`/faculty/classes/${row.id}`}>Statistics</Link> },
            ]} />
          )}
        </Loaded>
      </Card>
    </>
  );
}
