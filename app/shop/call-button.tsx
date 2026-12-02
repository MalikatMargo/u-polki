'use client';

import { useEffect, useId, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';
import { pollDelay, post, request } from '@/lib/client-api';
import { hallSides, meetingDirections } from '@/lib/store-plan';
import {
  commonMeetingPoints, findMeetingPoint, findStore, isOpenCall, meetingPlace, meetingPoint, meetingWaitInstruction,
  type CallSelection, type CallStatus, type HelpCall,
} from '@/lib/demo';
import { TaskIcon } from '../task-icon';
import { registerLocalCallPoll, watchCall } from './call-announcements';
import { StorePlan } from './location-map';
import './call-dialog.css';

type Phase = CallStatus | 'loading' | 'ready' | 'choosing' | 'sending' | 'send-error' | 'restore-error' | 'poll-error' | 'cancelling' | 'cancel-error';

const feedback = {
  loading: { text: 'Проверяем статус вызова', tone: 'pending' },
  ready: { text: '', tone: '' },
  choosing: { text: '', tone: '' },
  sending: { text: 'Отправляем запрос', tone: 'pending' },
  'send-error': { text: 'Не удалось отправить запрос. Попробуйте ещё раз.', tone: 'error' },
  'restore-error': { text: 'Не удалось загрузить вызов. Попробуйте ещё раз.', tone: 'error' },
  pending: { text: 'Запрос отправлен. Ожидаем сотрудника', tone: 'pending' },
  'poll-error': { text: 'Пока не удалось обновить статус запроса. Проверим ещё раз.', tone: 'error' },
  accepted: { text: 'Сотрудник принял запрос', tone: 'accepted' },
  completed: { text: 'Сотрудник завершил вызов', tone: 'accepted' },
  cancelled: { text: 'Запрос отменён', tone: 'neutral' },
  cancelling: { text: 'Отменяем запрос', tone: 'pending' },
  'cancel-error': { text: 'Не удалось подтвердить отмену. Попробуйте ещё раз.', tone: 'error' },
} satisfies Record<Phase, { text: string; tone: string }>;

const callActions: Partial<Record<Phase, { label: string; hint?: string }>> = {
  sending: { label: 'Зовём сотрудника' },
  pending: { label: 'Ждём сотрудника', hint: 'Посмотреть место встречи' },
  accepted: { label: 'Сотрудник уже идёт', hint: 'Посмотреть место встречи' },
  cancelling: { label: 'Отменяем вызов' },
  'send-error': { label: 'Открыть вызов' },
  'restore-error': { label: 'Открыть вызов' },
  'cancel-error': { label: 'Проверить отмену', hint: 'Открыть окно вызова' },
};

async function fetchCall(response: Response): Promise<HelpCall | null> {
  if (!response.ok) throw new Error('Call request failed');
  const data: { call: HelpCall | null } = await response.json();
  return data.call;
}

let sessionRequest: Promise<HelpCall | null> | undefined;

function restoreCall() {
  sessionRequest ??= post('/api/shop/session').then(fetchCall).finally(() => {
    sessionRequest = undefined;
  });
  return sessionRequest;
}

function matchesSelection(call: HelpCall, selection: CallSelection) {
  if ('kind' in selection) return call.storeId === selection.storeId && !call.productId;
  return call.storeId === selection.storeId && call.productId === selection.productId;
}

function visibleRestoredCall(call: HelpCall | null, selection: CallSelection) {
  if ('kind' in selection && call?.status === 'cancelled') return null;
  return call && (isOpenCall(call.status) || matchesSelection(call, selection)) ? call : null;
}

function requestKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function CallButton({ selection }: { selection: CallSelection }) {
  const general = 'kind' in selection;
  const { storeId } = selection;
  const zoneId = 'zoneId' in selection ? selection.zoneId : '';
  const productId = 'productId' in selection ? selection.productId : '';
  const [phase, setPhase] = useState<Phase>('loading');
  const [call, setCall] = useState<HelpCall | null>(null);
  const [draftZoneId, setDraftZoneId] = useState<string>(meetingPoint.id);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const closeTimer = useRef<number | undefined>(undefined);
  const inFlight = useRef(false);
  const cancelRequested = useRef(false);
  const sendAttempt = useRef<{ requestKey: string; meetingZoneId: string } | undefined>(undefined);
  const dialogHeading = useRef<HTMLHeadingElement>(null);
  const locationField = useRef<HTMLSelectElement>(null);
  const titleId = useId();
  const dialogId = useId();
  const locationId = useId();
  const destinationId = useId();
  const openCall = call && isOpenCall(call.status) ? call : null;
  const openCallId = openCall?.id;
  const pollingId = phase !== 'cancelling' && phase !== 'cancel-error' ? openCallId : null;
  const store = findStore(storeId);
  const meetingPoints = [...commonMeetingPoints, ...(store?.zones ?? [])];
  const draftZone = findMeetingPoint(store, draftZoneId) ?? meetingPoint;

  useEffect(() => {
    let active = true;
    void restoreCall().then(
      (restored) => {
        if (!active) return;
        const visible = visibleRestoredCall(restored, general ? { kind: 'general', storeId } : { storeId, zoneId, productId });
        if (visible) watchCall(visible);
        setCall(visible);
        setPhase(visible?.status ?? 'ready');
      },
      () => { if (active) setPhase('restore-error'); },
    );
    return () => { active = false; };
  }, [general, storeId, zoneId, productId]);

  useEffect(() => () => window.clearTimeout(closeTimer.current), []);

  useEffect(() => {
    if (openCallId) return registerLocalCallPoll(openCallId);
  }, [openCallId]);

  useEffect(() => {
    if (!pollingId) return;

    const statusUrl = `/api/shop/calls?id=${encodeURIComponent(pollingId)}`;
    let active = true;
    let timer = window.setTimeout(refresh, pollDelay);

    async function refresh() {
      try {
        const refreshed = await fetchCall(await request(statusUrl));
        if (!active || cancelRequested.current) return;
        if (!refreshed) throw new Error('Call is missing');
        watchCall(refreshed);
        setCall(refreshed);
        setPhase(refreshed.status);
        if (!isOpenCall(refreshed.status)) return;
      } catch {
        if (active && !cancelRequested.current) setPhase('poll-error');
      }
      if (active && !cancelRequested.current) timer = window.setTimeout(refresh, pollDelay);
    }

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [pollingId]);

  const { tone, text } = feedback[phase];
  const canOpen = phase !== 'loading' && phase !== 'cancelling';
  const actionPhase = phase === 'poll-error' && call ? call.status : phase;
  const finished = actionPhase === 'completed' || actionPhase === 'cancelled';
  const cancelLabel = phase === 'cancel-error' ? 'Повторить отмену' : 'Отменить вызов';
  const action = callActions[actionPhase] ?? {
    label: 'Позвать сотрудника',
    hint: 'Выбрать место встречи',
  };
  const meetingNotice = phase === 'accepted' && call
    ? <span className="visually-hidden">{`. ${meetingWaitInstruction(call)}`}</span>
    : null;
  const choosing = phase === 'choosing';
  const restoring = phase === 'restore-error' || phase === 'loading';
  const dialogStatus = choosing && call?.status === 'completed' ? 'Сотрудник завершил предыдущий вызов' : text;
  const displayedCall = phase === 'sending' || phase === 'send-error' ||
    (!openCall && (phase === 'cancelling' || phase === 'cancel-error')) ? null : call;

  useLayoutEffect(() => {
    const modal = dialog.current;
    if (!detailsOpen || !modal) return;

    const initialFocus = choosing ? locationField.current : dialogHeading.current;
    if (!modal.open) {
      if (choosing && modal.dataset.pointerOpen === 'true') initialFocus?.setAttribute('data-initial-focus', '');
      initialFocus?.setAttribute('autofocus', '');
      modal.showModal();
      initialFocus?.removeAttribute('autofocus');
    } else if (choosing) {
      initialFocus?.focus({ preventScroll: true });
    }
  }, [choosing, detailsOpen]);

  function closeDialog() {
    if (!dialog.current?.open || closeTimer.current !== undefined) return;
    setClosing(true);

    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 180;
    closeTimer.current = window.setTimeout(() => {
      closeTimer.current = undefined;
      dialog.current?.close();
      setClosing(false);
      setDetailsOpen(false);
      setPhase((current) => current === 'choosing' ? call?.status ?? 'ready' : current);
      trigger.current?.focus({ preventScroll: true });
    }, duration);
  }

  async function submitCall() {
    const attempt = sendAttempt.current;
    if (!attempt) throw new Error('Call has no send attempt');
    const submitted = await fetchCall(await post('/api/shop/calls', { ...selection, ...attempt }));
    if (!submitted) throw new Error('Call is missing');
    return submitted;
  }

  async function finishCancellation(knownCall?: HelpCall | null) {
    const current = knownCall ?? await submitCall();
    let updated = current;
    if (isOpenCall(current.status)) {
      const response = await post(`/api/shop/calls/${encodeURIComponent(current.id)}/cancel`);
      if (!response.ok && response.status !== 409) throw new Error('Call cancellation failed');
      ({ call: updated } = await response.json() as { call: HelpCall });
    }
    cancelRequested.current = false;
    sendAttempt.current = undefined;
    watchCall(updated);
    setCall(updated);
    setPhase(updated.status);
    if (updated.status === 'cancelled') closeDialog();
  }

  function openCallDialog(event: MouseEvent<HTMLButtonElement>) {
    if (!canOpen || closing) return;
    if (phase === 'ready' || phase === 'completed' || phase === 'cancelled') {
      setDraftZoneId(meetingPoint.id);
      setPhase('choosing');
    }
    if (dialog.current) dialog.current.dataset.pointerOpen = String(event.detail > 0);
    setDetailsOpen(true);
  }

  async function retryRestore() {
    if (inFlight.current || closing) return;
    inFlight.current = true;
    dialogHeading.current?.focus({ preventScroll: true });
    setPhase('loading');

    try {
      const visible = visibleRestoredCall(await restoreCall(), selection);
      if (visible) watchCall(visible);
      setCall(visible);
      if (dialog.current?.open && closeTimer.current === undefined && (!visible || !isOpenCall(visible.status))) {
        setDraftZoneId(meetingPoint.id);
        setPhase('choosing');
      } else {
        setPhase(visible?.status ?? 'ready');
      }
    } catch {
      setPhase('restore-error');
    } finally {
      inFlight.current = false;
    }
  }

  async function sendCall() {
    if (inFlight.current || closing) return;
    inFlight.current = true;
    cancelRequested.current = false;
    sendAttempt.current ??= { requestKey: requestKey(), meetingZoneId: draftZone.id };
    dialogHeading.current?.focus({ preventScroll: true });
    dialog.current?.querySelector('.call-dialog__content')?.scrollTo(0, 0);
    setPhase('sending');

    try {
      const submitted = await submitCall();
      if (cancelRequested.current) {
        await finishCancellation(submitted);
        return;
      }
      sendAttempt.current = undefined;
      watchCall(submitted);
      setCall(submitted);
      setPhase(submitted.status);
    } catch {
      if (cancelRequested.current) {
        try {
          // A lost send response may have created the call. Resolve the same request key before cancelling.
          await finishCancellation();
        } catch {
          setPhase('cancel-error');
        }
      } else {
        setPhase('send-error');
      }
    } finally {
      inFlight.current = false;
    }
  }

  async function cancelCall() {
    if (phase === 'cancelling' || closing) return;
    cancelRequested.current = true;
    setPhase('cancelling');
    if (inFlight.current) return;

    inFlight.current = true;
    try {
      // Cancel the current request only. A completed request from an earlier call is just history.
      await finishCancellation(call && isOpenCall(call.status) ? call : undefined);
    } catch {
      setPhase('cancel-error');
    } finally {
      inFlight.current = false;
    }
  }

  return (
    <div>
      <button ref={trigger} type="button"
        className="button button--help task-button task-button--help"
        onClick={openCallDialog} aria-disabled={!canOpen} aria-haspopup="dialog"
        aria-controls={dialogId}>
        <TaskIcon task="help" />
        <span className="task-button__copy">
          <strong>{action.label}</strong>
          {action.hint && <small aria-hidden="true">{action.hint}</small>}
        </span>
        <span className="task-button__arrow" aria-hidden="true" />
      </button>
      <p className="visually-hidden" role="status" aria-atomic="true" hidden={detailsOpen}>
        {!detailsOpen && phase !== 'loading' && <>{text}{meetingNotice}</>}
      </p>
      <dialog id={dialogId} ref={dialog} className="call-dialog call-dialog--help" aria-labelledby={titleId} data-closing={closing}
        onCancel={(event) => { event.preventDefault(); closeDialog(); }}>
        <div className="call-dialog__body">
          <header className="call-dialog__heading">
            <h2 id={titleId} ref={dialogHeading} tabIndex={-1}>Вызов сотрудника</h2>
            <button className="button button--secondary call-dialog__dismiss" type="button"
              aria-label="Закрыть окно" aria-disabled={closing} onClick={closeDialog}>×</button>
          </header>
          <form className="call-dialog__panel" onSubmit={(event) => { event.preventDefault(); if (choosing) void sendCall(); }}>
            <div className="call-dialog__content" tabIndex={-1}>
              <div className={dialogStatus ? 'call-dialog__progress' : 'visually-hidden'} data-tone={tone}>
                <p className="call-dialog__status" role="status" aria-atomic="true">{dialogStatus}{meetingNotice}</p>
              </div>
              {detailsOpen && (choosing ? <>
                <div className="call-location-choice__field">
                  <label htmlFor={locationId}>Место встречи</label>
                  <select id={locationId} ref={locationField} className="text-field" value={draftZone.id}
                    onBlur={(event) => event.currentTarget.removeAttribute('data-initial-focus')}
                    onKeyDown={(event) => event.currentTarget.removeAttribute('data-initial-focus')}
                    onChange={(event) => setDraftZoneId(event.target.value)}>
                    {meetingPoints.filter(({ id }) => !meetingDirections[id]?.side)
                      .map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                    {hallSides.map((side) => {
                      const options = Object.entries(meetingDirections)
                        .filter(([, direction]) => direction?.side === side)
                        .map(([id]) => findMeetingPoint(store, id))
                        .filter((point) => point !== undefined);
                      return options.length > 0 && (
                        <optgroup key={side} label={side}>
                          {options.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                        </optgroup>
                      );
                    })}
                  </select>
                </div>
                <StorePlan zoneId={draftZone.id} target={draftZone.name} mode={general ? 'meeting' : 'meeting-floor'}
                  storeId={storeId} onSelect={setDraftZoneId} />
              </> : !restoring && <CallMeeting call={displayedCall} storeId={storeId} zoneId={draftZone.id} general={general} />)}
            </div>
            {detailsOpen && <div className="call-dialog__actions">
              {restoring ? (
                <button type="button" className="button button--help" onClick={retryRestore}
                  disabled={phase === 'loading'}>Повторить проверку</button>
              ) : choosing ? <>
                <button type="submit" className="button button--help" aria-describedby={destinationId}
                  aria-disabled={closing}>Позвать сотрудника</button>
                <span id={destinationId} hidden>Место встречи — {meetingPlace({ zoneId: draftZone.id, zone: draftZone.name })}.</span>
                <button type="button" className="button call-dialog__cancel" aria-disabled={closing} onClick={closeDialog}>Отменить</button>
              </> : <>
                {phase === 'send-error' && <button type="button" className="button button--help" onClick={sendCall}>Повторить</button>}
                {!finished && <button type="button" className="button call-dialog__cancel"
                  aria-disabled={phase === 'cancelling' || closing} onClick={cancelCall}>{cancelLabel}</button>}
                {(actionPhase === 'accepted' || finished) && <button type="button" className="button button--help"
                  aria-disabled={closing} onClick={closeDialog}>Закрыть</button>}
              </>}
            </div>}
          </form>
        </div>
      </dialog>
    </div>
  );
}

function CallMeeting({ call, storeId, zoneId, general }: {
  call: HelpCall | null;
  storeId: string;
  zoneId: string;
  general: boolean;
}) {
  const targetStore = call?.storeId ?? storeId;
  const targetZone = call?.zoneId ?? zoneId;
  const store = findStore(targetStore);
  const target = call?.zone ?? findMeetingPoint(store, targetZone)?.name;
  const previousStore = targetStore === storeId ? undefined : store?.name ?? call?.store;

  return (
    <div className="call-meeting">
      <div className="call-meeting__address">
        <h3>Место встречи</h3>
        <p><strong>{target ? meetingPlace({ zoneId: targetZone, zone: target }) : 'В магазине'}</strong></p>
        {previousStore && <p>{previousStore}</p>}
      </div>
      {target && <StorePlan zoneId={targetZone} target={target} mode={general ? 'meeting' : 'meeting-floor'} storeId={targetStore} />}
    </div>
  );
}
