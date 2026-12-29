const TITLES = /^(dr|prof|mr|mrs|ms)\.?$/i;

/** Initials in a circle. The name is always written beside it. */
export default function Avatar({ name }) {
  const words = name.replace(/\s*\(.*\)$/, '').split(/\s+/).filter((word) => word && !TITLES.test(word));
  const initials = [words[0], words.length > 1 && words.at(-1)].filter(Boolean).map((word) => word[0]).join('');
  return <span className="avatar" aria-hidden="true">{initials.toUpperCase()}</span>;
}

export function Person({ name, detail }) {
  return (
    <span className="person">
      <Avatar name={name} />
      <span><strong>{name}</strong>{detail && <small>{detail}</small>}</span>
    </span>
  );
}
