import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import fs from 'node:fs';
import path from 'node:path';

// @material/web's M3 Expressive (labs/gb) components import plain CSS files with
// `with { type: 'css' }`, which Vite does not turn into CSSStyleSheet objects.
// The package also ships generated `*.cssresult.js` modules whose default export
// is exactly that stylesheet, so resolve the CSS imports to those instead.
function materialGbCssResult() {
	return {
		name: 'material-gb-cssresult',
		enforce: 'pre' as const,
		resolveId(source: string, importer?: string) {
			if (!importer?.includes('@material/web/labs/gb')) return null;
			if (!source.endsWith('.css')) return null;
			const resolved = path
				.resolve(path.dirname(importer), source)
				.replace(/\.css$/, '.cssresult.js');
			return fs.existsSync(resolved) ? resolved : null;
		},
	};
}

export default defineConfig(() => {
	const explicitBase = process.env.VITE_BASE;
	const isGitHubPages = process.env.GITHUB_PAGES === 'true';
	const repoName = process.env.GITHUB_REPOSITORY?.split('/')?.[1];
	const isCI = process.env.CI === 'true' || !!process.env.GITHUB_ACTIONS;
	const inferredPagesBase = repoName ? `/${repoName}/` : '/';
	const base = explicitBase || (isGitHubPages ? '/framework-control/' : isCI ? inferredPagesBase : '/');
	return {
		base,
		plugins: [materialGbCssResult(), svelte()],
		server: {
			port: 5174,
			// Lets VITE_ANNOUNCEMENT_URL point at the repo-root ANNOUNCEMENT.md via /@fs/.
			fs: { allow: ['.', '../ANNOUNCEMENT.md'] },
		},
	};
});
