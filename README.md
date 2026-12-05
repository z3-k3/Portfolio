# zeke.locker

My portfolio site. Live at [zeke.locker](https://zeke.locker).

Plain HTML/CSS/JS, Three.js from a CDN. The `public/` folder is the site.

```bash
npx serve public
```

There’s a tiny Python API in `api/` for the locker open counter and GitHub star count. Optional. Run it with:

```bash
python api/locker_api.py
```

If you want private-repo stars included, set `LOCKER_GITHUB_TOKEN`. Other knobs: `LOCKER_API_PORT`, `LOCKER_API_DATA`, `LOCKER_GITHUB_USER`.

**Editing stuff**
- bio → `public/bio.js`
- projects → `public/projects.js`
- tool logos → `public/tool-floaters.js`
- folders → `public/filing.js`

Cursors are Oxy Chrome (GPL). Sound and model licenses are next to those assets.
