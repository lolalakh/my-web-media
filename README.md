# កូនទន្សាយតូច Gallery

A split-source static gallery for GitHub Pages or any static web host.

## Folder structure

- `index.html` — page structure
- `css/styles.css` — styles
- `js/app.js` — gallery, search, sorting, viewer, access-code and PIN logic
- `data/access.json` — access-code hash and version
- `data/videos/media.json` — video manifest
- `data/pictures/media.json` — picture manifest
- `data/videos/` — put video files here
- `data/pictures/` — put picture files here

## Add media

Upload media into the matching folder, then add entries to its `media.json`.

Example `data/videos/media.json`:

```json
{
  "items": [
    {
      "src": "data/videos/video-2026-12-12.mp4",
      "title": "A special moment",
      "date": "2026-12-12"
    }
  ]
}
```

Example `data/pictures/media.json`:

```json
{
  "items": [
    {
      "src": "data/pictures/photo-2026-12-12.jpg",
      "title": "A lovely photo",
      "date": "2026-12-12"
    }
  ]
}
```

Supported picture formats depend on the browser (JPG, PNG, WebP, GIF). Browser-playable video formats are recommended (MP4/H.264 is widely supported). Use ISO dates such as `2026-12-12` or `2026-12-12T18:30:00+07:00`. Items are sorted newest-first by default. Missing dates appear last in newest-first order.

**Important:** Browsers cannot automatically list files inside a static-hosting folder. The JSON manifest is required; uploading a file alone will not make it appear in the gallery.

## Change the website access code

The starter access code is **1313**. To change it, calculate a SHA-256 hash of your new code and update `data/access.json`:

```json
{
  "version": 2,
  "code_sha256": "PUT_SHA256_HASH_HERE",
  "message": "Enter the access code to continue."
}
```

Increase `version` every time you change the code. Returning browsers compare this version and must enter the new code again. Generate a hash locally with Python:

```bash
python -c "import hashlib; print(hashlib.sha256('YOUR_NEW_CODE'.encode()).hexdigest())"
```

Then commit/push the changed `data/access.json`. Do not put your real secret code in a public file or commit history.

## Security limitation — read this

This is a **client-side access gate**, not strong website security. Since this is a static site, `data/access.json`, the HTML, JavaScript, and media URLs can be inspected or downloaded by visitors. A hash is better than storing the plain code, but it cannot make public static files private. The PIN is also a convenience lock stored in the current browser only.

For real privacy, host the media in private storage and use a server/backend (or an access-control service such as Cloudflare Access) to authenticate users before serving the files. Do not upload sensitive/private media to a public GitHub repository.

## Deploy on GitHub Pages

1. Upload the **contents** of this project folder to the repository root (so `index.html` is at the root).
2. Keep all folder names and paths exactly as shown.
3. In GitHub: **Settings → Pages**, choose the deployment branch and `/ (root)`, then Save.
4. Open `https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`.
5. Use HTTPS. Web Crypto SHA-256 requires a secure context (HTTPS or localhost).

If you use a repository named `YOUR-USERNAME.github.io`, the site URL is `https://YOUR-USERNAME.github.io/`.

## Included features

- Separate HTML, CSS, and JavaScript files
- Picture and video folders with JSON manifests
- Newest-first, oldest-first, and name sorting
- Search by title, path, and date
- All / Videos / Pictures filters
- Responsive gallery, lazy-loaded picture thumbnails
- Full-screen picture/video viewer, previous/next, keyboard navigation
- Download link for the selected media
- Dark/light theme preference
- Access-code gate with version invalidation after admin updates
- Optional 4–12 digit device PIN lock
- Reload media manifests without refreshing the whole page
