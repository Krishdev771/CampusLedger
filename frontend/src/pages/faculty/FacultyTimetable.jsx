import { Loaded } from '../../components/Feedback.jsx';
import { Card, PageHeader } from '../../components/Layout.jsx';
import Timetable from '../../components/Timetable.jsx';
import { useApi } from '../../hooks/useApi.js';
import { facultyApi } from '../../services/faculty.service.js';

export default function FacultyTimetable() {
  const schedule = useApi(facultyApi.schedule, []);
  return (
    <>
      <PageHeader title="Timetable" description="Your weekly teaching schedule." />
      <Card><Loaded state={schedule}>{({ week }) => <Timetable slots={week} />}</Loaded></Card>
    </>
  );
}
