import { useState } from 'react';
import { PercentBar } from '../../components/Attendance.jsx';
import DataTable from '../../components/DataTable.jsx';
import { Loaded } from '../../components/Feedback.jsx';
import Filters from '../../components/Filters.jsx';
import { Card, Figures, PageHeader } from '../../components/Layout.jsx';
import TrendChart from '../../components/TrendChart.jsx';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';
import { formatPercent, sectionLabel } from '../../utils/format.js';

export default function AdminOverview() {
  const [filters, setFilters] = useState({});
  const semesters = useApi(() => adminApi.list('semesters'), []);
  const overview = useApi(() => adminApi.overview(filters.semesterId), [filters.semesterId]);
  return (
    <>
      <PageHeader title="Platform overview" description="Attendance across all courses, from closed sessions." />
      <Filters values={filters} onChange={setFilters}
        fields={[{ name: 'semesterId', label: 'Semester', type: 'select', options: (semesters.data ?? []).map((item) => [item.id, item.name]) }]} />
      <Loaded state={overview}>
        {({ counts, overall, daily, subjects, sections, lowAttendance, minimumPercentage }) => {
          const attendance = { label: 'Attendance', render: (row) => <PercentBar value={row.percentage} minimum={minimumPercentage} /> };
          return (
            <div className="stack">
              <Figures items={[
                ['Overall attendance', formatPercent(overall.percentage), `${overall.sessions} sessions`],
                ['Active students', counts.students, `${counts.faceEnrolled} with face enrolled`],
                ['Active faculty', counts.faculty, `${counts.classes} classes`],
                ['Open sessions', counts.activeSessions, 'right now'],
                ['Verified by face', overall.byFace, `${overall.byManual} manual entries`],
              ]} />
              <div className="columns">
                <Card title="Attendance by day"><TrendChart points={daily} label={`Share of students present, last ${daily.length} teaching days`} /></Card>
                <Card title={`Lowest attendance, below ${minimumPercentage}%`} flush>
                  <DataTable caption="Students with low attendance" rows={lowAttendance} rowKey={(row) => row.studentId} empty="No students are below the minimum." columns={[
                    { label: 'Student', render: (row) => <>{row.fullName}<br /><span className="muted">{row.rollNumber}</span></> },
                    { label: 'Attended', align: 'end', render: (row) => `${row.present} of ${row.total}` },
                    { label: 'Rate', align: 'end', render: (row) => `${row.percentage}%` },
                  ]} />
                </Card>
              </div>
              <Card title="By subject" flush>
                <DataTable caption="Attendance by subject" rows={subjects} empty="No closed sessions yet." columns={[
                  { label: 'Subject', render: (row) => <><strong>{row.code}</strong> {row.name}</> }, attendance]} />
              </Card>
              <Card title="By section" flush>
                <DataTable caption="Attendance by section" rows={sections} empty="No closed sessions yet." columns={[
                  { label: 'Section', render: (row) => sectionLabel(row) }, attendance]} />
              </Card>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
