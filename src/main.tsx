import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import './fonts.css';
import './index.css';
import './game.css';
import './interface.css';

const rootElement = document.getElementById('root');
if (rootElement) {
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <ErrorBoundary>
        <App offlineEnabled={import.meta.env.PROD} />
      </ErrorBoundary>
    </React.StrictMode>
  );
}
