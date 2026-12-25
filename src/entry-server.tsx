import { renderToString } from 'preact-render-to-string';
import { App } from './App.tsx';

export function renderApp(): string {
  return renderToString(<App />);
}
