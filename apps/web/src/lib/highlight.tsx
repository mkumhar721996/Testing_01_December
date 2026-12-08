import type { ReactNode } from 'react';

/** Wraps the first case-insensitive occurrence of `term` in <mark>, keeping original casing. */
export function highlight(text: string, term: string): ReactNode {
  const needle = term.trim().toLowerCase();
  const index = needle ? text.toLowerCase().indexOf(needle) : -1;
  if (index < 0) return text;
  return (
    <>
      {text.slice(0, index)}
      <mark>{text.slice(index, index + needle.length)}</mark>
      {text.slice(index + needle.length)}
    </>
  );
}
