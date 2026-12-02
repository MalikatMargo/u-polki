'use client';

export function PrintButton() {
  return <button type="button" className="button" onClick={() => window.print()}>Распечатать этикетки</button>;
}
