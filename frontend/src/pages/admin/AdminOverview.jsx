import { useState } from 'react';
import { PercentBar } from '../../components/Attendance.jsx';
import { Person } from '../../components/Avatar.jsx';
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
                { label: 'Overall attendance', value: formatPercent(overall.percentage), note: `${overall.sessions} sessions`, icon: 'chart', tone: 'present' },
                { label: 'Active students', value: counts.students, note: `${counts.faceEnrolled} with face enrolled`, icon: 'users' },
                { label: 'Active faculty', value: counts.faculty, note: `${counts.classes} classes`, icon: 'book' },
                { label: 'Open sessions', value: counts.activeSessions, note: 'right now', icon: 'clock', tone: 'warning' },
                { label: 'Verified by face', value: overall.byFace, note: `${overall.byManual} manual entries`, icon: 'shield' },
              ]} />
              <div className="columns">
                <Card title="Attendance by day"><TrendChart points={daily} minimum={minimumPercentage} label={`Share of students present, last ${daily.length} teaching days`} /></Card>
                <Card title={`Lowest attendance, below ${minimumPercentage}%`} flush>
                  <DataTable caption="Students with low attendance" rows={lowAttendance} rowKey={(row) => row.studentId} empty="No students are below the minimum." columns={[
                    { label: 'Student', render: (row) => <Person name={row.fullName} detail={row.rollNumber} /> },
                    { label: 'Attended', align: 'end', render: (row) => `${row.present} of ${row.total}` },
                    { label: 'Rate', align: 'end', render: (row) => <strong>{row.percentage}%</strong> },
                  ]} />
                </Card>
              </div>
              <div className="columns even">
              <Card title="By subject" flush>
                <DataTable caption="Attendance by subject" rows={subjects} empty="No closed sessions yet." columns={[
                  { label: 'Subject', render: (row) => <><strong>{row.name}</strong><small>{row.code}</small></> }, attendance]} />
              </Card>
              <Card title="By section" flush>
                <DataTable caption="Attendance by section" rows={sections} empty="No closed sessions yet." columns={[
                  { label: 'Section', render: (row) => <strong>{sectionLabel(row)}</strong> }, attendance]} />
              </Card>
              </div>
            </div>
          );
        }}
      </Loaded>
    </>
  );
}
