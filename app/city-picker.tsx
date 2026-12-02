'use client';

import { usePathname } from 'next/navigation';
import { useId, useRef, useState, useSyncExternalStore } from 'react';
import { findCities, suggestedCity } from '@/lib/cities';

const storageKey = 'u-polki-city';
const choiceEvent = 'u-polki:city-changed';
const dismissed = '__dismissed';
let memoryChoice = '';

function getChoice() {
  try { return window.localStorage.getItem(storageKey) ?? memoryChoice; }
  catch { return memoryChoice; }
}

function subscribe(listener: () => void) {
  window.addEventListener(choiceEvent, listener);
  window.addEventListener('storage', listener);
  return () => {
    window.removeEventListener(choiceEvent, listener);
    window.removeEventListener('storage', listener);
  };
}

function rememberCity(city: string) {
  memoryChoice = city;
  try { window.localStorage.setItem(storageKey, city); } catch { /* Storage may be disabled. */ }
  window.dispatchEvent(new Event(choiceEvent));
}

export function CityPicker() {
  const path = usePathname();
  const choice = useSyncExternalStore(subscribe, getChoice, () => undefined);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [query, setQuery] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const fieldId = useId();
  const selected = choice && choice !== dismissed ? choice : '';
  const cityLabel = selected || 'Выбрать город';
  const showPrompt = path === '/' && choice === '' && !dialogOpen;
  const typedCity = query.trim().replace(/\s+/g, ' ');
  const results = findCities(typedCity);
  const canSaveTypedCity = typedCity.length > 1 && /\p{L}/u.test(typedCity);

  function openPicker() {
    if (!dialog.current || dialog.current.open) return;
    setQuery('');
    setDialogOpen(true);
    dialog.current.showModal();
    search.current?.focus({ preventScroll: true });
  }

  function selectCity(city: string) {
    rememberCity(city);
    if (dialog.current?.open) dialog.current.close();
    else trigger.current?.focus({ preventScroll: true });
  }

  function onDialogClose() {
    setDialogOpen(false);
    if (getChoice() === '') rememberCity(dismissed);
    trigger.current?.focus({ preventScroll: true });
  }

  if (path === '/scan') return null;
  if (path !== '/' && path !== '/catalog') {
    return <span className="site-header__caption" aria-hidden="true">Конкурсный прототип</span>;
  }

  return (
    <>
      <button ref={trigger} type="button" className="button button--secondary city-trigger" aria-haspopup="dialog"
        aria-label={selected ? `Город ${selected}. Изменить город` : cityLabel} onClick={openPicker}>
        <span className="map-pin" aria-hidden="true" />
        <span className="city-trigger__label">{cityLabel}</span>
      </button>
      {showPrompt && (
        <section className="city-confirmation">
          <h2>Ваш город — {suggestedCity}?</h2>
          <div className="city-confirmation__actions">
            <button type="button" className="button" onClick={() => selectCity(suggestedCity)}>Да, {suggestedCity}</button>
            <button type="button" className="button button--secondary" onClick={openPicker}>Другой город</button>
          </div>
          <button type="button" className="city-close" aria-label="Пропустить подтверждение города"
            onClick={() => { rememberCity(dismissed); trigger.current?.focus({ preventScroll: true }); }}>×</button>
        </section>
      )}
      <dialog ref={dialog} className="call-dialog city-dialog" aria-labelledby={titleId} onClose={onDialogClose}>
        <div className="city-dialog__body">
          <header className="city-dialog__header">
            <h2 id={titleId}>Ваш город</h2>
            <button type="button" className="city-close" aria-label="Закрыть выбор города" onClick={() => dialog.current?.close()}>×</button>
          </header>
          <label className="visually-hidden" htmlFor={fieldId}>Найти город</label>
          <div className="catalog-search__field">
            <span className="catalog-search__icon" aria-hidden="true" />
            <input ref={search} id={fieldId} type="search" className="catalog-search-input" value={query}
              placeholder="Найти город" autoComplete="off" maxLength={70} onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
                if (results.length === 1) selectCity(results[0].name);
                else if (!results.length && canSaveTypedCity) selectCity(typedCity);
              }} />
          </div>
          <p role="status" className="city-status">{typedCity && !results.length ? 'Город не найден в списке.' : ''}</p>
          {results.length > 0 && (
            <>
              <h3>{typedCity ? 'Результаты поиска' : 'Популярные города'}</h3>
              <ul className="city-list" role="list">
                {results.map(({ name }) => (
                  <li key={name}>
                    <button type="button" className="button button--secondary" aria-pressed={selected === name}
                      onClick={() => selectCity(name)}>{name}</button>
                  </li>
                ))}
              </ul>
            </>
          )}
          {!results.length && canSaveTypedCity && (
            <button type="button" className="button" onClick={() => selectCity(typedCity)}>Выбрать «{typedCity}»</button>
          )}
        </div>
      </dialog>
    </>
  );
}
