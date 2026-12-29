import CameraCapture from '../../components/CameraCapture.jsx';
import { ErrorNotice, Loaded, Notice } from '../../components/Feedback.jsx';
import { Modal } from '../../components/Modal.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useApi } from '../../hooks/useApi.js';
import { adminApi } from '../../services/admin.service.js';

const POSES = ['Look straight at the camera.', 'Turn the head slightly to the left.', 'Turn the head slightly to the right.'];

/** An administrator enrols a student who is physically present. */
export default function FaceEnrolment({ student, onClose }) {
  const state = useApi(() => adminApi.faceStatus(student.id), [student.id]);
  const { run, busy, error } = useAction();
  return (
    <Modal title={`Face enrolment: ${student.rollNumber} ${student.fullName}`} onClose={onClose} wide>
      <Loaded state={state}>
        {(face) => (
          <>
            {!face.consented && <Notice>This student has not given consent. They can do so from the Profile page of their own account.</Notice>}
            {face.enrolled && <Notice tone="success">Enrolled with {face.samples} samples.</Notice>}
            {face.consented && !face.enrolled && (
              <>
                <p>Check the student's identity card first. <strong>Sample {face.samples + 1} of {face.requiredSamples}:</strong> {POSES[face.samples]}</p>
                <CameraCapture busy={busy} captureLabel="Capture sample"
                  onCapture={(blob) => run(async () => state.setData(await adminApi.addFaceSample(student.id, blob)))} />
              </>
            )}
            <ErrorNotice error={error} />
            {face.samples > 0 && (
              <button type="button" className="button" disabled={busy} onClick={() => run(async () => state.setData(await adminApi.clearFaceSamples(student.id)))}>
                Delete samples and start again
              </button>
            )}
          </>
        )}
      </Loaded>
    </Modal>
  );
}
