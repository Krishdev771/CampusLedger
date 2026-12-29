import { Empty } from './Feedback.jsx';

/** columns: [{ label, render(row), align }], where align is 'end', 'nowrap' or both */
export default function DataTable({ columns, rows, rowKey = (row) => row.id, empty = 'Nothing to show yet.', caption }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="table-scroll" tabIndex={0} role="region" aria-label={caption}>
      <table>
        <thead>
          <tr>{columns.map(({ label, align }) => <th key={label} scope="col" className={align}>{label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map(({ label, render, align }) => <td key={label} className={align}>{render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({ page, limit, total, onChange }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  if (pages === 1) return null;
  return (
    <nav className="pagination" aria-label="Pages">
      <span>Page {page} of {pages} ({total} entries)</span>
      <button type="button" className="button small" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <button type="button" className="button small" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}
