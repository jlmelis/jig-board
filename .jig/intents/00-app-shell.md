# App shell and theme switcher

Replace the scaffold page with the app shell: a header with the product name
"jig-board" and a theme switcher offering System, Light and Dark.

- System follows `prefers-color-scheme` and updates live when the OS setting changes.
- The choice persists across reloads in `localStorage.theme` (`system`, `light` or
  `dark`) and agrees with the no-flash script in `index.html`.
- The current choice is visible and the switcher works by keyboard.

Below the header, `/` shows a placeholder "Projects" page and any other path shows
a not-found page with a link home. The layout works from 360px wide up.
