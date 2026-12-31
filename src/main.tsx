import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {initAntiTamper} from './utils/antiTamper';
import {initAutoDomTranslator} from './utils/autoTranslateDom';

initAntiTamper();
initAutoDomTranslator();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
