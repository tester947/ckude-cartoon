import './style.css';
import { home } from './home.ts';
import { root } from './ui.ts';

home().catch(() => { root.textContent = 'ToonMaker could not open its storage on this device.'; });
