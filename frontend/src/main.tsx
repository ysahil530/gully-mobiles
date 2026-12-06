import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './styles.css';

// Warm only the initial route chunk before painting the shell. Otherwise the
// temporary Suspense page moves the footer when its real layout arrives.
const path = window.location.pathname;
const initialRoute = path === '/' ? import('./pages/Home')
  : path.startsWith('/product/') ? import('./pages/Product')
    : path === '/shop' || path === '/search' ? import('./pages/Listing') : Promise.resolve();

void initialRoute.then(() => ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
));
