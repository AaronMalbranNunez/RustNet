import {createRoot} from 'react-dom/client';
import {installTauriBridge} from './utils/tauriBridge';
import App from './App.tsx';
import './index.css';

// Install Tauri v2 native desktop bridge before mounting React tree
installTauriBridge();

createRoot(document.getElementById('root')!).render(<App />);
