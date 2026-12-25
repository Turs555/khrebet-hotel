import { hydrate } from 'preact';
import { App } from './App.tsx';
import './styles.css';

const root = document.getElementById('root');
if (root) {
  hydrate(<App />, root);
}

if (
  'serviceWorker' in navigator &&
  (location.protocol === 'https:' || location.hostname === 'localhost')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore offline/private mode registration failures
    });
  });
}
