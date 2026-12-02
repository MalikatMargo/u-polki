'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type FormEvent, type SyntheticEvent } from 'react';
import type { IScannerControls } from '@zxing/browser';
import { demo, findBarcode, productPath, type Store } from '@/lib/demo';
import { ScanFailure } from './scan-failure';
import { scanOpenedFromHome } from './scan-link';

type CameraError = { message: string; hint?: string; canRetry?: boolean };
type ScanState = { kind: 'starting' | 'paused' | 'opening-product' }
  | { kind: 'scanning'; showHint?: boolean }
  | ({ kind: 'error' } & CameraError)
  | { kind: 'failed'; message: string };

const scanMessages = {
  starting: 'Открываем камеру…',
  scanning: 'Поместите штрихкод в рамку.',
  paused: 'Камера на паузе.',
  'opening-product': 'Открываем карточку товара…',
};
const scanHintDelay = 7_000;
const cameraOptions: MediaStreamConstraints = {
  audio: false,
  video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
};

function cameraError(error: unknown): CameraError {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
      return { message: 'Доступ к камере не разрешён.', hint: 'Разрешите доступ в настройках сайта и повторите попытку.', canRetry: true };
    }
    if (error.name === 'NotFoundError') return { message: 'Камера не найдена.' };
    if (error.name === 'NotReadableError') {
      return { message: 'Не удалось включить камеру.', hint: 'Закройте другие приложения, которые могут её использовать.', canRetry: true };
    }
  }
  return { message: 'Не удалось включить камеру.', canRetry: true };
}

export function Scanner({ store }: { store: Store }) {
  const router = useRouter();
  const video = useRef<HTMLVideoElement>(null);
  const stopCurrent = useRef<(() => void) | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const manualDetails = useRef<HTMLDetailsElement>(null);
  const manualInput = useRef<HTMLInputElement>(null);
  const focusCameraHeading = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<ScanState>({ kind: 'starting' });
  const [manualError, setManualError] = useState('');

  const showFailure = useCallback((message: string) => {
    setState({ kind: 'failed', message });
  }, []);

  const acceptBarcode = useCallback((barcode: string) => {
    const location = findBarcode(store, barcode);
    if (location) {
      setState({ kind: 'opening-product' });
      router.replace(`${productPath(location)}?from=scan`);
    } else {
      showFailure('Товар с таким штрихкодом не найден.');
    }
  }, [router, showFailure, store]);

  useEffect(() => {
    let running = true;
    let stream: MediaStream | undefined;
    let controls: IScannerControls | undefined;
    let hintTimer: number | undefined;
    const element = video.current;

    function release() {
      const activeControls = controls;
      controls = undefined;
      // ZXing also attempts to switch off the torch on compatible phones.
      if (activeControls) void Promise.resolve().then(() => activeControls.stop()).catch(() => {});
      stream?.getTracks().forEach((track) => track.stop());
      if (element?.srcObject === stream && element) element.srcObject = null;
    }

    function stop() {
      running = false;
      window.clearTimeout(hintTimer);
      release();
    }

    function fail(error: CameraError) {
      if (!running) return;
      stop();
      setState({ kind: 'error', ...error });
    }

    function pauseWhenHidden() {
      if (!document.hidden || !running) return;
      stop();
      setState({ kind: 'paused' });
    }

    async function start() {
      try {
        if (!window.isSecureContext) {
          fail({ message: 'Для камеры нужен защищённый адрес.', hint: 'Откройте сайт по HTTPS или введите штрихкод вручную.' });
          return;
        }
        if (!navigator.mediaDevices?.getUserMedia) {
          fail({ message: 'Камера недоступна в этом браузере.', hint: 'Откройте сканер в Safari или Chrome.' });
          return;
        }
        const [{ createBarcodeReader }] = await Promise.all([
          import('./barcode-reader'),
          navigator.mediaDevices.getUserMedia(cameraOptions).then((media) => {
            stream = media;
            if (!running) release();
          }),
        ]);
        if (!running || !element || !stream) { release(); return; }
        const reader = createBarcodeReader();
        for (const track of stream.getVideoTracks()) {
          track.addEventListener('ended', () => fail({ message: 'Камера отключилась.', canRetry: true }), { once: true });
        }
        controls = await reader.decodeFromStream(stream, element, (result) => {
          if (!running || !result) return;
          stop();
          acceptBarcode(result.getText());
        });
        if (!running) { release(); return; }
        setState({ kind: 'scanning' });
        hintTimer = window.setTimeout(() => {
          if (running) setState({ kind: 'scanning', showHint: true });
        }, scanHintDelay);
      } catch (error) {
        fail(cameraError(error));
      }
    }

    stopCurrent.current = stop;
    document.addEventListener('visibilitychange', pauseWhenHidden);
    if (document.hidden) pauseWhenHidden();
    else void start();
    return () => {
      document.removeEventListener('visibilitychange', pauseWhenHidden);
      stop();
      if (stopCurrent.current === stop) stopCurrent.current = null;
    };
  }, [acceptBarcode, attempt]);

  useEffect(() => {
    if (state.kind === 'starting' && focusCameraHeading.current) {
      focusCameraHeading.current = false;
      heading.current?.focus();
    }
  }, [state.kind]);

  function restart() {
    if (manualDetails.current) manualDetails.current.open = false;
    focusCameraHeading.current = true;
    setManualError('');
    setState({ kind: 'starting' });
    setAttempt((current) => current + 1);
  }

  function cancelScan() {
    stopCurrent.current?.();
    if (scanOpenedFromHome()) router.back();
    else router.replace(`/?store=${store.id}`);
  }

  function manualLookup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('barcode');
    const barcode = typeof value === 'string' ? value.replace(/\s/g, '') : '';
    if (!/^\d{8,14}$/.test(barcode)) {
      setManualError('Введите от 8 до 14 цифр со штрихкода.');
      manualInput.current?.focus();
      return;
    }
    setManualError('');
    stopCurrent.current?.();
    acceptBarcode(barcode);
  }

  function openManualInput(event: SyntheticEvent<HTMLDetailsElement>) {
    if (!event.currentTarget.open) return;
    if (recording) {
      stopCurrent.current?.();
      setState({ kind: 'paused' });
    }
    manualInput.current?.focus();
  }

  const recording = state.kind === 'starting' || state.kind === 'scanning';
  const message = 'message' in state ? state.message : scanMessages[state.kind];
  const tone = state.kind === 'error' ? 'error' : 'neutral';
  const canRestart = state.kind === 'paused' || (state.kind === 'error' && state.canRetry);

  if (state.kind === 'failed') return <ScanFailure store={store} message={state.message} onRetry={restart} />;
  if (state.kind === 'opening-product') return <p className="status scan-status" role="status">{message}</p>;

  return (
    <>
      <header className="page-heading">
        <h1 ref={heading} tabIndex={-1}>Сканировать штрихкод</h1>
        {store.id !== demo.store.id && <p className="page-heading__context">{store.name}</p>}
      </header>
      <p className="status scan-status" role="status" aria-atomic="true" data-tone={tone}>
        {state.kind === 'scanning' ? <>
          <span aria-hidden="true">{message}</span>
          <span className="visually-hidden">Камера включена.</span>
        </> : message}
      </p>
      {state.kind === 'error' && state.hint && <p className="scan-hint">{state.hint}</p>}
      <div className="scan-camera" hidden={!recording} aria-hidden="true">
        <video key={attempt} ref={video} autoPlay muted playsInline />
        <div className="scan-camera__guide"><span /><span /><span /><span /></div>
      </div>
      <p className="scan-hint scan-hint--live" aria-hidden="true">
        {state.kind === 'scanning' && state.showHint ? 'Если штрихкод размыт, чуть отодвиньте товар.' : null}
      </p>
      <div className="scan-actions">
        {canRestart && (
          <button type="button" className="task-button task-button--scan" onClick={restart}>
            <strong>{state.kind === 'paused' ? 'Продолжить сканирование' : 'Повторить сканирование'}</strong>
          </button>
        )}
        <details ref={manualDetails} className="manual-scan" onToggle={openManualInput}>
          <summary className="task-button task-button--secondary"><strong>Ввести штрихкод вручную</strong></summary>
          <form onSubmit={manualLookup} className="search-form">
            <label htmlFor="barcode-input">Цифры под штрихкодом</label>
            <div className="search-form__row">
              <input ref={manualInput} className="text-field" id="barcode-input" name="barcode" inputMode="numeric" maxLength={24} required
                aria-invalid={Boolean(manualError)} aria-describedby={manualError ? 'barcode-error' : undefined}
                onChange={() => setManualError('')} />
              <button type="submit" className="button button--secondary">Проверить</button>
            </div>
            <p id="barcode-error" className="status" data-tone={manualError ? 'error' : ''} role="status" aria-atomic="true">{manualError}</p>
          </form>
        </details>
      </div>
      <div className="scan-footer">
        <Link href={`/catalog?store=${store.id}`}>Найти товар по названию</Link>
        {recording || state.kind === 'paused'
          ? <button type="button" onClick={cancelScan}>Отменить сканирование</button>
          : <Link href={`/?store=${store.id}`}>На главную</Link>}
      </div>
    </>
  );
}
