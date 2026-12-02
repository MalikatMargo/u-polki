'use client';

import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { TaskIcon } from '../task-icon';

type Task = 'ingredients' | 'location';

const desktopQuery = '(min-width: 768px) and (hover: hover) and (pointer: fine)';

function subscribeToDesktop(change: () => void) {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener('change', change);
  return () => media.removeEventListener('change', change);
}

function isDesktop() {
  return window.matchMedia(desktopQuery).matches;
}

export function ProductDisclosures({ ingredients, location, shelf }: {
  ingredients: ReactNode;
  location: ReactNode;
  shelf: string;
}) {
  const desktop = useSyncExternalStore(subscribeToDesktop, isDesktop, () => false);
  const [choice, setChoice] = useState<Task | null>();
  const open = choice === undefined ? (desktop ? 'ingredients' : null) : choice;

  return (
    <div className="product-lookups">
      <ProductDisclosure task="ingredients" open={open === 'ingredients'} onToggle={setChoice}>
        {ingredients}
      </ProductDisclosure>
      <ProductDisclosure task="location" open={open === 'location'} onToggle={setChoice} hint={shelf}>
        {location}
      </ProductDisclosure>
    </div>
  );
}

function ProductDisclosure({ task, open, onToggle, hint, children }: {
  task: Task;
  open: boolean;
  onToggle: (task: Task | null) => void;
  hint?: string;
  children: ReactNode;
}) {
  const panelId = `product-${task}-panel`;
  const hintId = `product-${task}-hint`;

  return (
    <div className="product-disclosure">
      <button type="button" className={`task-button task-button--secondary product-task--${task}`}
        aria-expanded={open} aria-controls={panelId} aria-describedby={hint ? hintId : undefined}
        onClick={() => onToggle(open ? null : task)}>
        <TaskIcon task={task === 'location' ? 'find' : 'scan'} />
        <span className="task-button__copy">
          <strong>{task === 'location' ? 'Найти на полке' : 'Посмотреть состав'}</strong>
          {hint && <small aria-hidden="true" id={hintId}>{hint}</small>}
        </span>
        <span className="task-button__arrow" aria-hidden="true" />
      </button>
      <div className="product-disclosure__content" id={panelId} hidden={!open}>
        {children}
      </div>
    </div>
  );
}
