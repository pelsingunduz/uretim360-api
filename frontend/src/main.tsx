import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './legacy-theme.css';
import './styles.css';
// index.html içindeki root alanına React uygulamasını yerleştir.
// ! işareti TypeScript’e "bu elemanın var olduğunu varsayıyorum" der; elemanı oluşturmaz.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
