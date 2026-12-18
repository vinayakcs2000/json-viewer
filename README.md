# Universal JSON Explorer

A browser-based React + Vite tool for exploring arbitrary valid JSON. It includes:
- JSON paste/editor and `.json` upload
- Validation with parse errors
- JSON structure statistics
- Recursive tree explorer with JSON-path copy
- Automatic discovery of arrays containing objects (including common wrapped-record shapes such as `features[].attributes`)
- Search across detected table fields
- Field filters (contains, equals, not equals, numeric comparisons, empty/non-empty)
- Sorting, pagination, JSON export and CSV export of filtered rows
- Cards and raw JSON views
- Dark/light theme
- Local processing: JSON is parsed in the browser and is not uploaded to a server

## Requirements
- Node.js 20+ (Node.js 22 recommended)
- npm

## Run locally
```bash
npm install
npm run dev
```
Open the local URL printed by Vite.

## Create a production build
```bash
npm run build
npm run preview
```

## Deploy to GitHub Pages

This project includes `.github/workflows/deploy.yml`.

1. Create a new GitHub repository (for example, `universal-json-explorer`).
2. Extract this ZIP.
3. Open the extracted project folder in a terminal.
4. Initialize Git and push the project to the repository's `main` branch:

```bash
git init
git add .
git commit -m "Initial Universal JSON Explorer"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Replace `YOUR-USERNAME` and `YOUR-REPOSITORY` with your GitHub details.

5. In GitHub, open **Settings → Pages**.
6. Under **Build and deployment → Source**, choose **GitHub Actions**.
7. Open the **Actions** tab and wait for **Deploy to GitHub Pages** to finish.
8. Your site will be available at:

`https://YOUR-USERNAME.github.io/YOUR-REPOSITORY/`

The workflow automatically uses the repository name as Vite's base path, so project-site asset paths work on GitHub Pages.

## Notes and current limitations
- If multiple object arrays exist, the table dropdown lets you choose the detected collection. The first detected collection is selected by default.
- The analyzer is schema-agnostic, but table mode can only represent rows from arrays of objects. Other JSON types remain available in Tree and Raw JSON modes.
- Charts, multi-rule AND/OR filter builder, advanced date filtering, duplicate-key detection, and very-large-file virtualization are not implemented in this starter version.
- This is a client-side tool. Very large files may use substantial browser memory.
