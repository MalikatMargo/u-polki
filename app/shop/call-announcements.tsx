'use client';

import { useSyncExternalStore } from 'react';
import { pollDelay, request } from '@/lib/client-api';
import { isOpenCall, meetingWaitInstruction, type HelpCall } from '@/lib/demo';

let watchedCall: HelpCall | undefined;
let timer: number | undefined;
let announcement = '';
const localPolls = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function setAnnouncement(message: string) {
  if (message === announcement) return;
  announcement = message;
  listeners.forEach((listener) => listener());
}

function scheduleRefresh() {
  window.clearTimeout(timer);
  if (watchedCall && !localPolls.has(watchedCall.id)) {
    timer = window.setTimeout(refresh, pollDelay);
  }
}

export function watchCall(call: HelpCall) {
  if (watchedCall?.id !== call.id) {
    if (!isOpenCall(call.status)) return;
    setAnnouncement('');
  } else if (watchedCall.status === call.status) {
    return;
  }
  watchedCall = isOpenCall(call.status) ? call : undefined;
  scheduleRefresh();
}

export function registerLocalCallPoll(id: string) {
  localPolls.add(id);
  scheduleRefresh();
  return () => {
    localPolls.delete(id);
    scheduleRefresh();
  };
}

async function refresh() {
  const current = watchedCall;
  if (!current) return;

  try {
    const response = await request(`/api/shop/calls?id=${encodeURIComponent(current.id)}`);
    if (watchedCall !== current || localPolls.has(current.id)) return;
    if (response.status === 401) {
      watchedCall = undefined;
      return;
    }
    if (response.ok) {
      const { call } = await response.json() as { call: HelpCall | null };
      if (watchedCall !== current || localPolls.has(current.id)) return;
      if (!call) {
        watchedCall = undefined;
        return;
      }
      if (call.status !== current.status) {
        watchCall(call);
        if (call.status === 'accepted') setAnnouncement(`Сотрудник принял запрос. ${meetingWaitInstruction(call)}`);
        if (call.status === 'completed') setAnnouncement('Сотрудник завершил вызов.');
        if (call.status === 'cancelled') setAnnouncement('Запрос отменён.');
        return;
      }
    }
  } catch { /* Retry temporary network failures. */ }

  if (watchedCall === current) scheduleRefresh();
}

export function CallAnnouncements() {
  const message = useSyncExternalStore(subscribe, () => announcement, () => '');
  return <p className="visually-hidden" aria-live="polite" aria-atomic="true">{message}</p>;
}
