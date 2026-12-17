import './app.css';
import './lib/m3-vendor.css';
import '@material/web/labs/gb/styles/m3.css';
import '@material/web/labs/gb/components/switch/md-gb-switch.js';
import '@material/web/labs/gb/components/checkbox/md-gb-checkbox.js';
import '@material/web/labs/gb/components/button/md-gb-button.js';
import '@material/web/labs/gb/components/iconbutton/md-gb-icon-button.js';
import '@material/web/slider/slider.js';
import '@material/web/dialog/dialog.js';
import '@material/web/divider/divider.js';
import '@material/web/progress/linear-progress.js';
import '@material/web/labs/segmentedbutton/outlined-segmented-button.js';
import '@material/web/labs/segmentedbuttonset/outlined-segmented-button-set.js';
import '@material/web/textfield/outlined-text-field.js';
import '@material/web/chips/assist-chip.js';
import '@material/web/select/outlined-select.js';
import '@material/web/select/select-option.js';
import '@material/web/labs/gb/components/menu/md-gb-menu.js';
import '@material/web/labs/gb/components/menu/md-gb-menu-item.js';
import '@material/web/labs/gb/components/card/md-gb-card.js';
import '@material/web/labs/gb/components/badge/md-gb-badge.js';
import '@material/web/labs/gb/components/fab/md-gb-fab.js';
import App from './App.svelte';
import { OpenAPI } from './api';
import { startConfigEvents, followConfig } from './lib/config';
import { themes } from './lib/themes';

// Derive API base from current origin unless explicitly overridden
OpenAPI.BASE = (import.meta.env?.VITE_API_BASE as string | undefined) || `${window.location.origin}/api`;

// Apply saved theme early so initial render uses it
let savedTheme: string | null = null;
try {
	savedTheme = localStorage.getItem('fc_theme');
} catch {}
themes.initialize(savedTheme);

startConfigEvents();
followConfig({
	select: (c) => c.ui?.theme,
	apply: (theme) => {
		const preference = themes.apply(theme);
		if (theme !== preference) return;
		try {
			localStorage.setItem('fc_theme', preference);
		} catch {}
	},
});

const app = new App({ target: document.getElementById('app')! });
export default app;
