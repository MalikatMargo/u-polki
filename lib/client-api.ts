export function request(path: string, init: RequestInit = {}) {
  return fetch(path, { cache: 'no-store', signal: AbortSignal.timeout(8000), ...init });
}

export function post(path: string, data?: object) {
  return request(path, {
    method: 'POST',
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
}

export const pollDelay = 2500;
