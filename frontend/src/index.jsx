import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './theme.css';
// Renews the 60-minute login token automatically (stops the 401 errors after an hour)
import { showSessionExpiredNotice } from './authSession';

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
showSessionExpiredNotice();