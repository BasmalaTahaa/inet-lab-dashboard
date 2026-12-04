# INet Lab activity dashboard

A static website (HTML, CSS, JavaScript). No build step and no server code.

- `index.html` page layout
- `styles.css` design
- `app.js` reads the data and draws every chart
- `data/*.csv` all the data. This is the only part you edit each month.

## Views
- **Overview** (`#overview`): all months, upload rate, lab growth, research pipeline, attendance, and a sortable table of every member.
- **One month** (for example `#2026-10`): click a month tab, a month card or a bar on the Overview. Each month has its own link you can send, for example `https://<user>.github.io/<repo>/#2026-10`.

## Deploy on GitHub Pages
1. Create a repository on GitHub and upload everything in this folder (keep the `data` folder and the `.nojekyll` file).
2. Repository **Settings > Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
3. After a minute the site is live at `https://<your-username>.github.io/<repo-name>/`.

Note: on a free GitHub account a Pages site is public, so anyone with the link can see the names and statuses.

## Updating the data (you are the admin)
Edit the CSV files in `data/` (in Excel, or directly on GitHub with the pencil icon) and commit. The site updates within a minute or two.

| file | one row is | columns |
|---|---|---|
| members.csv | one person | person, role, track, start_month (first month a report is due, e.g. 2026-08), note |
| people.csv | one person in one month | month, track, person, report, meeting, note |
| tracks.csv | one track in one month | month, track, title, activity, paper, paper_note, stage |
| highlights.csv | one line in one month | month, kind (Highlight or Upcoming), text |
| papers.csv | one paper | title, track, venue, status (Accepted or In preparation), month |

Allowed values
- report: `Uploaded`, `Not uploaded`, `Excused`
- meeting: `Attended`, `Attended (by proxy)`, `Slot booked`, `Did not attend`, `Not tracked`
- paper: `Yes`, `No`, `Not yet`, `Planned`
- stage: `Published / accepted`, `Written, awaiting submission`, `In implementation`, `Proposal / literature / planned`

**Add a new month:** add rows to `people.csv` and `tracks.csv` (and optionally `highlights.csv`) with the new month, e.g. `2026-12`. A new tab appears by itself.
**Add a new member:** add a row to `members.csv`, and rows to `people.csv` from their start month only. Each month counts only members who had started.

If you save from Excel, choose *CSV UTF-8*.

## Try it on your computer
Opening `index.html` by double-click will not load the data (browsers block it). In this folder run `python -m http.server` and open http://localhost:8000
