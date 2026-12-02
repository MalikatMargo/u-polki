import Image from 'next/image';

const taskImages = {
  find: '/icons/action-find.webp',
  scan: '/icons/action-scan.webp',
  help: '/icons/action-help.webp',
} as const;

export function TaskIcon({ task }: { task: keyof typeof taskImages }) {
  return (
    <span className={`task-icon task-icon--${task}`} aria-hidden="true">
      <Image src={taskImages[task]} width={46} height={46} alt="" unoptimized />
    </span>
  );
}
