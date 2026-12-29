import { useNavigate } from 'react-router-dom';
import { FormModal } from '../../components/Modal.jsx';
import { facultyApi } from '../../services/faculty.service.js';
import { sectionLabel } from '../../utils/format.js';

/** Starts attendance for a timetable slot, or for any class when none is given. */
export default function StartSession({ slot, classes = [], onClose }) {
  const navigate = useNavigate();
  const fields = [{ name: 'topic', label: 'Lecture topic (optional)', required: false, maxLength: 200 }];
  if (!slot) {
    fields.unshift({
      name: 'assignmentId', label: 'Class', type: 'select',
      options: classes.filter((item) => item.isRunning).map((item) => [item.id, `${item.subjectCode} ${item.subjectName}, ${sectionLabel(item)}`]),
    });
  }
  return (
    <FormModal
      title={slot ? `${slot.subjectCode} ${slot.subjectName}` : 'Start an unscheduled session'}
      submitLabel="Start attendance" fields={fields} onClose={onClose}
      onSubmit={async (values) => {
        const { session } = await facultyApi.startSession({ assignmentId: slot?.assignmentId ?? values.assignmentId, scheduleId: slot?.id, topic: values.topic });
        navigate(`/faculty/sessions/${session.id}`);
      }}
    >
      <p>{slot ? sectionLabel(slot) : 'Use this for extra or rescheduled lectures.'}</p>
    </FormModal>
  );
}
