# Rabbit Adventure — Game Hub release

The original Construct export is preserved in `game.html`. Open `index.html` or the site root for the responsive player. The player automatically rotates the embedded landscape game when the viewport is portrait, and expands the original Construct viewport to fill the available screen without stretching sprites. The camera centers levels that are smaller than the viewport, and decorative backgrounds cover newly visible space. Android status and navigation bars are controlled by the host app.

## Hybrid Android integration

- Load the site root inside a hardware-accelerated Android WebView with JavaScript and DOM storage enabled. Native landscape orientation and immersive mode are recommended for the best experience; the player also handles portrait-locked WebViews.
- Append `?rotate=off` when the hub wants a normal, non-rotated compact portrait preview.
- To handle the in-game Exit button, optionally expose `window.GameHub.onGameExit(gameId)` in the hosting WebView. When the player is itself embedded in a hub iframe, it sends the parent a `{type:"gamehub:exit",game:"rabbit-adventure"}` message; the hub should validate both the expected origin and iframe source.
- Existing saved progress stays on the same origin. The first visit requires internet; offline support starts after the complete release is cached.

## Advertising

Ad initialization, test IDs, banner and interstitial events are disabled. No ad SDK is initialized by this game. The compiled plugin definitions remain to preserve Construct's internal reference indexes. Add legitimate ads centrally in the game hub if needed; do not enable frequent interruptive ads inside this game.

## Release checks

Run `node tests/verify-release.cjs`. This verifies fit geometry, original layout count, touch-control bounds, ad event removal, offline assets and JavaScript syntax. Rendering, touch interaction and audio still need a real WebGL-capable Android device or browser.
