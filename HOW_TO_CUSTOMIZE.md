# How to customize this site

This is a Jekyll site. The menu is Projects, Research, Experience, About and Resume. A project or lab with `section: experience` in its front matter is listed under Experience instead of Projects or Research. Education, News, Work experience, Honors, Skills, Teaching and Travel are all sections of the About page.

## Preview locally

```bash
bundle install
bundle exec jekyll serve
```

Open `http://localhost:4000`. Restart the server after editing `_config.yml`. Everything else updates on its own.

## Edit the About page

Everything is in `_pages/about.md`. To add a news item, put two lines and a blank line at the top of the News section:

```markdown
Jan 2027
: What happened.
```

Work experience uses the same two-line format. Education, Honors and Skills are bulleted lists. Keep the blank lines around each block. The section headings are also link targets (`/about/#news`), so old links break if you rename one.

The teaching text comes from `_teaching/2026-fall-cornell-ta.md`. Travel places and photos are in `_data/travel.yml` and `images/travel/`. The headshot is `images/headshot.jpg`. Email, GitHub, LinkedIn and the resume path are in the `author:` block of `_config.yml`. To update the resume, replace `files/thomas_istvan_resume.pdf`.

## Edit the text around a demo

`_data/demos.yml` has one entry per demo: its name, one-line summary, hint, note, image description and GitHub repo. The name and summary are also used on the project tiles. The longer write-up, dates, role and photos are in the project's own file in `_portfolio/` or `_research/`.

The text on the home page opening scene is in `_pages/home.html`.

## Add a project

1. Copy a file in `_portfolio/`, for example `portfolio-8.md`, and give it a new number.
2. Change the title, excerpt, role, dates, tech, date and gallery. Photos go in `images/portfolio/`. `teaser` is the tile photo.
3. Projects are sorted by `date`, newest first. Add `top: 1`, `top: 2` and so on to pin a project ahead of the rest. On the Projects and Research pages the heading comes from `role: "Role · Organization"`, and the line below it from the organization, an optional `school:` and `dates:`. No other file needs a change.

A project without a `demo:` line shows its teaser photo instead of a demo. It is listed under Projects but not on the home page.

To add a demo:

1. Write `assets/js/interactive/demos/<key>.js`. Copy a short existing one to start. It exports one function that receives the demo box.
2. Add a `<key>:` entry to `_data/demos.yml`.
3. Add `demo: <key>` to the project file.
4. Save a picture of it as `images/stills/<key>.jpg`. It shows on the tile until the video loads, and when the demo cannot run. A short video in `images/clips/<key>.mp4` plays on the tile (1600x1008, with a 960x604 copy for phones in `images/clips/small/`), and hovering shows the teaser photo. Without it the teaser photo is used on the tile.


## Replace a 3D model

Each robot has its own file in `assets/js/interactive/models/`, such as `vessel.js` or `climber.js`. Shared finishes (metal, rubber, 3D print) are in `assets/js/interactive/looks.js`. To use your own mesh, replace what the function adds to its group and keep the function's name and the parts it exposes, such as `g.wheels` or `g.pose`, because the demos move them. Model files go in `assets/models/`. The same models appear in the home page scene.

## Where things live

| What | File |
|---|---|
| Menu links | `_data/navigation.yml` |
| Home page text | `_pages/home.html` |
| Home page 3D scene and camera stops | `assets/js/interactive/home.js` |
| Colors, type and layout | `assets/css/interactive.css` |
| Page frame and footer | `_layouts/studio.html` |
| Project page | `_layouts/project.html` |
| Project tile | `_includes/tile.html` |
| Menu, filters and photo viewer | `assets/js/interactive/site.js` |
| Demo helpers (3D stage, sliders, buttons) | `assets/js/interactive/stage.js` |
