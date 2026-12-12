import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// After a new deploy, a phone holding the old cached page can fail to load
// lazy route chunks (old hashed files are gone) and show a blank page.
// Reload once to fetch the fresh page; sessionStorage guard prevents loops.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  if (!sessionStorage.getItem('chunk-reload')) {
    sessionStorage.setItem('chunk-reload', '1');
    window.location.reload();
  }
});

createRoot(document.getElementById('root')!).render(<App />);
