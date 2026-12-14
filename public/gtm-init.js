// Loads Google Tag Manager, which sends the game's usage events (src/analytics.ts) to Google Analytics.
// Only on the live site: development, previews and the netlify.app address send nothing.
window.dataLayer = window.dataLayer || [];
if (location.hostname === 'whiskertrap.jaycackowski.com') {
	// Before the container starts: Analytics' own automatic page view is turned off and the default address is the
	// site root. The game sends a page view for each screen itself. Pushed the way Google's gtag snippet does, as an
	// `arguments` object.
	var gtag = function () {
		window.dataLayer.push(arguments);
	};
	gtag('set', { page_location: location.origin + '/', send_page_view: false });
	window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
	var gtm = document.createElement('script');
	gtm.async = true;
	gtm.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-K47MT6NM';
	document.head.appendChild(gtm);
}
