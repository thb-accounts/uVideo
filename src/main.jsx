import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/archivo/index.css'
import '@fontsource-variable/newsreader/index.css'
import './index.css'
import App from './App'
localStorage.removeItem('mplace-offline-items-v2')
localStorage.removeItem('mplace-offline-auto')
if ('serviceWorker' in navigator)
  navigator.serviceWorker
    .getRegistration()
    .then((r) => r?.update())
    .catch(() => {})
createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />
  </BrowserRouter>,
)
