'use client';

import Image from 'next/image';
import { useCallback, useEffect, useRef, useState, type FormEvent, type Ref } from 'react';
import { pollDelay, post, request } from '@/lib/client-api';
import { findStore, meetingPlace, russianQuantity, type HelpCall } from '@/lib/demo';
import { racksForZone } from '@/lib/store-plan';
import { StorePlan } from '../shop/location-map';
import { SiteBrand } from '../site-brand';
import { StaffQueue } from './staff-queue';

const stage = { pending: 0, accepted: 1, completed: 2, cancelled: 2 } as const;

function orderCalls(calls: HelpCall[]) {
  return calls.toSorted((a, b) => stage[a.status] - stage[b.status] || b.createdAt.localeCompare(a.createdAt));
}

export function StaffScreen({ initialStoreId }: { initialStoreId?: string }) {
  const [view, setView] = useState<'checking' | 'login' | 'queue'>(initialStoreId ? 'checking' : 'login');
  const [section, setSection] = useState<'calls' | 'plan'>('calls');
  const [storeId, setStoreId] = useState(initialStoreId);
  const [calls, setCalls] = useState<HelpCall[]>([]);
  const [selectedCallId, setSelectedCallId] = useState<string>();
  const [noticeIds, setNoticeIds] = useState<Set<string>>(() => new Set());
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [logoutError, setLogoutError] = useState('');
  const queueHeading = useRef<HTMLHeadingElement>(null);
  const planHeading = useRef<HTMLHeadingElement>(null);
  const loginField = useRef<HTMLInputElement>(null);
  const focusLogin = useRef(false);
  const focusSection = useRef(false);
  const knownCallIds = useRef<Set<string> | null>(null);
  const checkQueue = view !== 'login';

  const endSession = useCallback(() => {
    focusLogin.current = true;
    knownCallIds.current = null;
    setCalls([]);
    setSelectedCallId(undefined);
    setNoticeIds(new Set());
    setStoreId(undefined);
    setSection('calls');
    setView('login');
  }, []);

  useEffect(() => {
    if (!checkQueue) return;

    let active = true;
    let timer: number;

    async function refresh() {
      try {
        const response = await request('/api/staff/calls');
        if (!active) return;
        if (response.status === 401) {
          endSession();
          return;
        }
        if (!response.ok) throw new Error('Queue request failed');

        const data: { storeId: string; calls: HelpCall[] } = await response.json();
        if (!active) return;
        const known = knownCallIds.current;
        if (known) {
          const pending = data.calls.filter(({ status }) => status === 'pending');
          setNoticeIds((previous) => previous.size || pending.some(({ id }) => !known.has(id))
            ? new Set(pending.filter(({ id }) => !known.has(id) || previous.has(id)).map(({ id }) => id))
            : previous);
        }
        knownCallIds.current = new Set(data.calls.map(({ id }) => id));
        setStoreId(data.storeId);
        setCalls((previous) => {
          const localCalls = new Map(previous.map((call) => [call.id, call]));
          return orderCalls(data.calls.map((call) => {
            const local = localCalls.get(call.id);
            return local && stage[local.status] > stage[call.status] ? local : call;
          }));
        });
        setRefreshFailed(false);
        setView('queue');
      } catch {
        if (active) setRefreshFailed(true);
      }
      if (active) timer = window.setTimeout(refresh, pollDelay);
    }

    void refresh();
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [checkQueue, endSession]);

  useEffect(() => {
    if (view === 'queue' && focusSection.current) {
      (section === 'calls' ? queueHeading : planHeading).current?.focus();
      focusSection.current = false;
    }
    if (view === 'login' && focusLogin.current) {
      loginField.current?.focus();
      focusLogin.current = false;
    }
  }, [view, section]);

  function openSection(next: 'calls' | 'plan') {
    if (next === section) return;
    focusSection.current = true;
    setSection(next);
  }

  function updateCall(call: HelpCall) {
    setCalls((previous) => orderCalls(previous.map((item) => (
      item.id === call.id && stage[call.status] >= stage[item.status] ? call : item
    ))));
  }

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    setLogoutError('');
    try {
      const response = await request('/api/staff/session', { method: 'DELETE' });
      if (!response.ok) throw new Error('Sign out failed');
      endSession();
    } catch {
      setLogoutError('Не удалось выйти. Попробуйте ещё раз.');
    } finally {
      setSigningOut(false);
    }
  }

  const waitingCount = calls.filter((call) => call.status === 'pending').length;
  const activeCount = calls.filter((call) => call.status === 'accepted').length;
  const newCalls = calls.filter(({ id, status }) => status === 'pending' && noticeIds.has(id));
  const latest = newCalls[0];
  const selectedCall = calls.find(({ id }) => id === selectedCallId) ?? calls[0];
  const noticeTitle = newCalls.length > 1
    ? russianQuantity(newCalls.length, ['новый вызов', 'новых вызова', 'новых вызовов'])
    : 'Новый вызов покупателя';
  const noticePlace = latest && `${newCalls.length > 1 ? 'Последний вызов · ' : ''}${meetingPlace(latest)}`;
  const store = findStore(storeId);

  if (view === 'login') {
    return <StaffLogin inputRef={loginField} onLogin={() => {
      focusSection.current = true;
      setRefreshFailed(false);
      setView('checking');
    }} />;
  }

  return (
    <div className="staff-workspace">
      <div className="staff-workspace__layout">
        <aside className="staff-sidebar" aria-label="Управление магазином">
          <div className="staff-sidebar__inner">
            <div className="staff-sidebar__brand">
              <SiteBrand />
              <p>{store?.name ?? 'Магазин'}</p>
            </div>
            {view === 'queue' && (
              <nav className="staff-sections" aria-label="Разделы панели">
                <button type="button" aria-pressed={section === 'calls'} onClick={() => openSection('calls')}>
                  <StaffIcon name="bell" /><span>Вызовы</span>
                  {waitingCount > 0 && <span className="staff-sections__count" aria-hidden="true">{waitingCount}</span>}
                </button>
                <button type="button" aria-pressed={section === 'plan'} onClick={() => openSection('plan')}>
                  <StaffIcon name="map" /><span>Схема зала</span>
                </button>
              </nav>
            )}
            {view === 'queue' && (
              <div className="staff-sidebar__session">
                <button type="button" className="button button--secondary staff-logout" onClick={signOut} aria-disabled={signingOut}>
                  <StaffIcon name="logout" />Выйти
                </button>
                <p className="status" data-tone={logoutError ? 'error' : ''} role="status">{logoutError}</p>
              </div>
            )}
          </div>
        </aside>
        <div className="staff-content">
          <p className="visually-hidden" aria-live="polite" aria-atomic="true" id="staff-call-announcement" data-testid="staff-call-announcement">
            {latest && `${noticeTitle}. ${noticePlace}.`}
          </p>
          {latest && (
            <aside className="staff-notice" aria-label="Уведомление о вызове">
              <span className="staff-notice__marker"><StaffIcon name="bell" /></span>
              <div aria-hidden="true"><strong>{noticeTitle}</strong><p>{noticePlace}</p></div>
              {section === 'plan' && <button type="button" className="button button--secondary"
                aria-describedby="staff-call-announcement" onClick={() => {
                setSelectedCallId(latest.id);
                openSection('calls');
              }}>К заявкам</button>}
            </aside>
          )}
          <p className="status staff-refresh-status" data-tone={refreshFailed ? 'error' : ''} role="status">
            {refreshFailed ? 'Пока не удалось обновить список вызовов. Проверим ещё раз.' : view === 'checking' ? 'Загружаем вызовы' : ''}
          </p>
          <section className="queue" aria-labelledby="queue-title" hidden={section !== 'calls'}>
            <header className="staff-queue-heading">
              <h1 className="staff-title" id="queue-title" tabIndex={-1} ref={queueHeading}>Вызовы покупателей</h1>
              {view === 'queue' && <dl className="queue-counts">
                <div className="staff-call-badge" data-tone="pending"><dt>Новые</dt><dd>{waitingCount}</dd></div>
                <div className="staff-call-badge" data-tone="accepted"><dt>В работе</dt><dd>{activeCount}</dd></div>
              </dl>}
            </header>
            {view === 'queue' && (
              selectedCall ? <StaffQueue calls={calls} selected={selectedCall} onSelect={setSelectedCallId}
                onUpdate={updateCall} onSessionEnd={endSession} /> : (
                <div className="card empty-queue">
                  <span className="empty-queue__mark"><StaffIcon name="bell" /></span>
                  <strong>Новых вызовов нет</strong><p aria-hidden="true">Заявки покупателей появятся здесь автоматически.</p>
                </div>
              )
            )}
          </section>
          {section === 'plan' && store && (
            <section aria-labelledby="staff-plan-title">
              <h1 className="staff-title staff-plan-title" id="staff-plan-title" tabIndex={-1} ref={planHeading}>Схема зала</h1>
              <div className="staff-plan-layout">
                <StorePlan mode="overview" />
                <section className="card staff-plan-departments" aria-labelledby="staff-departments-title">
                  <h2 id="staff-departments-title">Отделы и стеллажи</h2>
                  <dl>
                    {store.zones.map(({ id, name }) => {
                      const racks = racksForZone(id);
                      return <div key={id}>
                        <dt>{name}</dt>
                        <dd>{racks.length === 1 ? 'Стеллаж' : 'Стеллажи'} {racks.join(', ')}</dd>
                      </div>;
                    })}
                  </dl>
                </section>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}

function StaffIcon({ name }: { name: 'bell' | 'map' | 'logout' }) {
  const paths = {
    bell: 'M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4',
    map: 'm3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zm6-3v15m6-12v15',
    logout: 'M10 4H5v16h5m-1-8h11m-4-4 4 4-4 4',
  };
  return <svg className="staff-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7"
    strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>;
}

function StaffLogin({ onLogin, inputRef }: { onLogin: () => void; inputRef: Ref<HTMLInputElement> }) {
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    setIsSending(true);
    setError('');

    const code = new FormData(event.currentTarget).get('code');
    try {
      const response = await post('/api/staff/session', { code });
      if (response.ok) {
        onLogin();
        return;
      }
      const data: { error?: string } = await response.json();
      setError(data.error ?? 'Не удалось войти. Попробуйте ещё раз.');
    } catch {
      setError('Не удалось войти. Попробуйте ещё раз.');
    } finally {
      inFlight.current = false;
      setIsSending(false);
    }
  }

  return (
    <div className="staff-sign-in">
      <div className="staff-sign-in__card">
        <div className="staff-sign-in__content">
          <SiteBrand />
          <div className="staff-sign-in__intro">
            <h1 id="staff-login-title">Вход для сотрудников</h1>
            <p aria-hidden="true">Введите код вашего магазина.</p>
          </div>
          <form className="staff-login" aria-labelledby="staff-login-title" onSubmit={signIn}>
            <label htmlFor="staff-code">Код доступа</label>
            <input id="staff-code" className="text-field" name="code" type="password" autoComplete="current-password" autoCapitalize="none"
              spellCheck={false} required ref={inputRef} aria-invalid={Boolean(error)} aria-describedby="staff-login-status" />
            <button type="submit" className="button" aria-disabled={isSending}>Войти</button>
            <p id="staff-login-status" className="status" data-tone={error ? 'error' : ''} role="status">
              {isSending ? 'Проверяем код' : error}
            </p>
          </form>
        </div>
        <div className="staff-sign-in__art" aria-hidden="true">
          <div className="staff-shelves">
            <div className="staff-shelves__row staff-shelves__row--top">
              <Image src="/header-shelf/milk.webp" width={108} height={144} alt="" unoptimized />
              <Image src="/header-shelf/apple.webp" width={122} height={144} alt="" unoptimized />
            </div>
            <div className="staff-shelves__row staff-shelves__row--bottom">
              <Image src="/header-shelf/pear.webp" width={106} height={144} alt="" unoptimized />
              <Image src="/header-shelf/croissant.webp" width={232} height={144} alt="" unoptimized />
              <Image src="/header-shelf/jam.webp" width={137} height={144} alt="" unoptimized />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
