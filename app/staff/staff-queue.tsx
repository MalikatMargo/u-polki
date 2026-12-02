'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import { post } from '@/lib/client-api';
import { isOpenCall, meetingPlace, type HelpCall } from '@/lib/demo';
import { StorePlan } from '../shop/location-map';

const dateTime = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium', timeStyle: 'short' });
const time = new Intl.DateTimeFormat('ru-RU', { timeStyle: 'short' });
const callFeedback = {
  pending: { label: 'Новый', text: 'Ожидает ответа', tone: 'pending' },
  accepted: { label: 'В работе', text: 'Вызов принят', tone: 'accepted' },
  completed: { label: 'Завершён', text: 'Вызов завершён', tone: 'neutral' },
  cancelled: { label: 'Отменён', text: 'Вызов отменён покупателем', tone: 'neutral' },
} as const;

export function StaffQueue({ calls, selected, onSelect, onUpdate, onSessionEnd }: {
  calls: HelpCall[];
  selected: HelpCall;
  onSelect: (id: string) => void;
  onUpdate: (call: HelpCall) => void;
  onSessionEnd: () => void;
}) {
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const focusDetails = useRef(false);

  useEffect(() => {
    if (focusDetails.current) {
      detailHeading.current?.focus();
      focusDetails.current = false;
    }
  }, [selected.id]);

  function selectCall(call: HelpCall) {
    onSelect(call.id);
    if (call.id === selected.id) detailHeading.current?.focus();
    else focusDetails.current = true;
  }

  return (
    <div className="staff-queue-layout">
      <section className="staff-queue-list" aria-labelledby="staff-queue-list-title">
        <h2 id="staff-queue-list-title">Все заявки</h2>
        <ul className="call-list" role="list">
          {calls.map((call) => {
            const { label, tone } = callFeedback[call.status];
            return (
              <li key={call.id}>
                <button type="button" className="staff-ticket" data-call-id={call.id} aria-pressed={call.id === selected.id}
                  aria-controls="staff-call-details" onClick={() => selectCall(call)}>
                  <span className="staff-ticket__meta">
                    <time className="staff-ticket__time" dateTime={call.createdAt} title={dateTime.format(new Date(call.createdAt))}>
                      {time.format(new Date(call.createdAt))}
                    </time>
                    <span className="staff-call-badge" data-tone={tone}>{label}</span>
                  </span>
                  <strong>{call.reason}</strong>
                  <span className="staff-ticket__place"><span className="map-pin" aria-hidden="true" />{meetingPlace(call)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
      <CallDetails key={selected.id} call={selected} headingRef={detailHeading} onActionStart={() => onSelect(selected.id)}
        onUpdate={onUpdate} onSessionEnd={onSessionEnd} />
    </div>
  );
}

function CallDetails({ call, headingRef, onActionStart, onUpdate, onSessionEnd }: {
  call: HelpCall;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onActionStart: () => void;
  onUpdate: (call: HelpCall) => void;
  onSessionEnd: () => void;
}) {
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const action = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const restoreFocus = useRef(false);
  const inFlight = useRef(false);
  const pending = call.status === 'pending';
  const canAct = isOpenCall(call.status);
  const { text, tone } = callFeedback[call.status];

  useEffect(() => {
    if (restoreFocus.current) {
      status.current?.focus();
      restoreFocus.current = false;
    }
  }, [call.status]);

  async function applyAction() {
    if (inFlight.current || !canAct) return;
    inFlight.current = true;
    onActionStart();
    setIsSending(true);
    setError('');
    try {
      const method = pending ? 'accept' : 'complete';
      const response = await post(`/api/staff/calls/${encodeURIComponent(call.id)}/${method}`);
      if (response.status === 401) return onSessionEnd();
      if (!response.ok && response.status !== 409) throw new Error('Call action failed');
      const data: { call: HelpCall } = await response.json();
      restoreFocus.current = data.call.status !== call.status && document.activeElement === action.current;
      onUpdate(data.call);
    } catch {
      setError(pending ? 'Не удалось принять вызов. Попробуйте ещё раз.' : 'Не удалось завершить вызов. Попробуйте ещё раз.');
    } finally {
      inFlight.current = false;
      setIsSending(false);
    }
  }

  return (
    <article id="staff-call-details" className="card call-card" aria-labelledby={`call-${call.id}`}>
      <div className="call-card__details">
        <div className="call-card__meta">
          <p className="call-card__time">Вызов от <time dateTime={call.createdAt}>{dateTime.format(new Date(call.createdAt))}</time></p>
          <p className="staff-call-badge" data-tone={tone} aria-live="polite" ref={status} tabIndex={-1}>{text}</p>
        </div>
        <h2 id={`call-${call.id}`} ref={headingRef} tabIndex={-1}>{call.reason}</h2>
        {call.product && <p className="call-card__product">{call.product}</p>}
        <p className="call-card__zone"><span className="map-pin" aria-hidden="true" />{meetingPlace(call)}</p>
        {call.closedAt && <p className="call-card__time">Закрыт <time dateTime={call.closedAt}>{dateTime.format(new Date(call.closedAt))}</time></p>}
      </div>
      {canAct && (
        <div className="call-card__action">
          <button type="button" className={`button ${pending ? 'button--help' : 'button--secondary'}`} onClick={applyAction}
            aria-disabled={isSending} ref={action}>{pending ? 'Принять' : 'Завершить'}</button>
          <p className="status" data-tone={error ? 'error' : ''} role="status">
            {isSending ? (pending ? 'Принимаем вызов' : 'Завершаем вызов') : error}
          </p>
        </div>
      )}
      <StorePlan zoneId={call.zoneId} target={call.zone} mode="meeting" storeId={call.storeId} />
    </article>
  );
}
