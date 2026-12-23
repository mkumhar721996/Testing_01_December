import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import '../design/tokens.css';
import '../design/prototype-utils.css';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
