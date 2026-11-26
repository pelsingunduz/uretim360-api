import { renderToString } from 'react-dom/server';
import LandingPage from './pages/LandingPage';

// Derleme sırasında tanıtım sayfasını düz HTML'e çevirir (scripts/prerender.mjs kullanır).
// Arama motorları ve paylaşım önizlemeleri içeriği JavaScript çalıştırmadan görür;
// tarayıcıda uygulama yüklenince React bu içeriğin yerine geçer.
export function render(): string {
  return renderToString(<LandingPage />);
}
