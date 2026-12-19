# Tip Split

Tip pool calculator for bar staff. Open it from a link, add it to your Home Screen, works offline.

Files: index.html (the page), app.css and app.js (its look and logic, kept in files so the page's security policy can block any injected script), manifest.webmanifest + icons (Home Screen app), sw.js (offline copy).

To update: edit index.html, app.css or app.js, raise the version number in sw.js (`tipsplit-v4` to `tipsplit-v5` and so on), and upload the changed files.
Phones pick up the new version the next time the app is opened twice.
