// Where the Django backend lives.
//
// By default it is "the same machine that served this page, port 8000", so the
// app works from localhost and from other devices on the network (for example
// a phone that scans an attendance QR code and opens http://<pc-ip>:3000).
// Set VITE_API_BASE_URL in frontend/.env to point somewhere else.
const fromEnv = import.meta.env.VITE_API_BASE_URL;

const sameHost = () => {
  const { protocol, hostname } = window.location;
  return `${protocol === 'https:' ? 'https:' : 'http:'}//${hostname || '127.0.0.1'}:8000`;
};

export const API_ORIGIN = (fromEnv || sameHost()).replace(/\/+$/, '');

// WebSocket origin for Team Chat (ws:// or wss:// to match the API).
export const WS_ORIGIN = API_ORIGIN.replace(/^http/, 'ws');
