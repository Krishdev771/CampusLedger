import { formatTime } from '../utils/format.js';
import DataTable from './DataTable.jsx';
import { Card } from './Layout.jsx';

export const OUTCOME_LABELS = {
  matched: 'Verified', duplicate: 'Already present', no_match: 'No match', ambiguous: 'Too close to call',
  no_face: 'No face found', multiple_faces: 'More than one face', low_quality: 'Face unclear',
};
const REVIEW_LABELS = { pending: 'Waiting for review', approved: 'Approved by faculty', dismissed: 'Dismissed' };

/** Every camera attempt of a session, including the failed ones. */
export default function CaptureLog({ captures, imageBase }) {
  return (
    <Card title={`Camera log (${captures.length})`} flush>
      <DataTable caption="Camera log" rows={captures} empty="No face has been checked in this session." columns={[
        { label: 'Time', render: (row) => formatTime(row.capturedAt) },
        { label: 'Taken by', render: (row) => (row.isSelf ? 'Student' : 'Faculty') },
        { label: 'Result', render: (row) => OUTCOME_LABELS[row.outcome] },
        { label: 'Student', render: (row) => row.studentName ?? (row.claimedStudentName ? `${row.isSelf ? 'Account of' : 'Presented as'} ${row.claimedStudentName}` : '–') },
        { label: 'Distance', align: 'end', render: (row) => row.distance?.toFixed(2) ?? '–' },
        { label: 'Review', render: (row) => REVIEW_LABELS[row.reviewStatus] ?? '–' },
        { label: 'Image', align: 'end', render: (row) => (row.hasImage ? <a href={`${imageBase}/${row.id}/image`} target="_blank" rel="noreferrer">View</a> : '–') },
      ]} />
    </Card>
  );
}
