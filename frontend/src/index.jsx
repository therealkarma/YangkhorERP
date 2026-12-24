import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './theme.css';
// Renews the 60-minute login token automatically (stops the 401 errors after an hour)
import { showSessionExpiredNotice } from './authSession';
import { checkSessionOnOpen } from './sessionGuard';

// Ends an old login (browser was closed without "Remember me", or idle too long) before the app is drawn
checkSessionOnOpen();

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
showSessionExpiredNotice();