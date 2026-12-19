import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// After a new deploy, a phone holding the old cached page can fail to load
// lazy route chunks (old hashed files are gone) and show a blank page.
// Reload once to fetch the fresh page; sessionStorage guard prevents loops.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  const last = Number(sessionStorage.getItem('chunk-reload') || 0);
  if (Date.now() - last > 60000) {
    sessionStorage.setItem('chunk-reload', String(Date.now()));
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(<App />);
