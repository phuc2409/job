import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App.jsx';

export const render = (boot) =>
  renderToString(
    <StrictMode>
      <App boot={boot} />
    </StrictMode>,
  );
