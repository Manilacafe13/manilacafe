import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import './polishedTheme.css'
import { BrowserRouter} from 'react-router-dom'
import StoreContextProvider from './context/StoreContext.jsx'

// Remove private bearer code before any React component or consent-based analytics runs.
const initialTrackingCode=window.location.pathname==='/sparning'?window.location.hash.slice(1):''
const initialMobileCheckoutKey=window.location.pathname==='/mobilkassa'?window.location.hash.slice(1):''
if(initialTrackingCode||initialMobileCheckoutKey)window.history.replaceState(window.history.state,'',window.location.pathname+window.location.search)

createRoot(document.getElementById('root')).render(
   <BrowserRouter>
   <StoreContextProvider>
    <App initialTrackingCode={initialTrackingCode} initialMobileCheckoutKey={initialMobileCheckoutKey} />
   </StoreContextProvider>
  </BrowserRouter>
)
