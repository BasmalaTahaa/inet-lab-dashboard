# INet Lab Pulse

A static website (HTML, CSS, JavaScript). No build step and no server code.

- `index.html` page layout
- `styles.css` design
- `app.js` reads the data and draws the network, every chart and every view
- `data/*.csv` all the data. This is the only part you edit each month.

## Views
- **All months** (`#overview`): the whole lab as a live network, lab growth, upload rate, where each track stands, papers, and every member month by month.
- **One month** (for example `#2026-10`): click a month in the rail, a month card or a chart. The network changes to that month and its full report opens. Each month has its own link, for example `https://<user>.github.io/<repo>/#2026-10`.
- The left and right arrow keys move between months. "Play the lab's growth" replays the network month by month.

## Reading the network
- Centre = the INet core. One hub per track. One node per member, coloured by track.
- In a month: filled node = report uploaded, dashed amber = excused, hollow red = not uploaded, pulsing ring = joined that month. Moving dots are uploaded reports reaching the core.
- In "All months": the white ring around a node is the share of reports that member uploaded.

## Deploy on GitHub Pages
1. Create a repository on GitHub and upload everything in this folder (keep the `data` folder and the `.nojekyll` file).
2. Repository **Settings > Pages**. Under *Build and deployment* choose **Deploy from a branch**, branch `main`, folder `/ (root)`, then **Save**.
3. After a minute the site is live at `https://<your-username>.github.io/<repo-name>/`.

Note: on a free GitHub account a Pages site is public, so anyone with the link can see the names and statuses.

## Updating the data
Edit the CSV files in `data/` (in Excel, or directly on GitHub with the pencil icon) and commit. The site updates within a minute or two.

| file | one row is | columns |
|---|---|---|
| members.csv | one person | person, role, track, start_month (first month a report is due, e.g. 2026-08), note |
| people.csv | one person in one month | month, track, person, report, meeting, note |
| tracks.csv | one track in one month | month, track, title, activity, paper, paper_note, stage |
| highlights.csv | one line in one month | month, kind (Highlight or Upcoming), text |
| papers.csv | one paper | title, track, venue, status (Accepted or In preparation), month |
| weekly.csv | one person in one month | month, track, person, w1, w2, w3, w4, note |

Allowed values
- report: `Uploaded`, `Not uploaded`, `Excused`
- meeting: `Attended`, `Attended (by proxy)`, `Slot booked`, `Did not attend`, `Not tracked`
- paper: `Yes`, `No`, `Not yet`, `Planned`
- stage: `Published / accepted`, `Written, awaiting submission`, `In implementation`, `Proposal / literature / planned`

**Weekly reports:** in `weekly.csv` each person has one row per month, and `w1` to `w4` are the weeks. Write `Uploaded`, `Not uploaded` or `Excused` in a week's cell, or leave it empty while the report is not in yet. To have a fifth week, add a `w5` column. A month that only has weekly rows (no monthly report yet) still appears in the rail, marked "monthly report not due yet". For a new month, copy the previous month's rows, change the month and clear the week cells.

**Add a new month:** add rows to `people.csv` and `tracks.csv` (and optionally `highlights.csv`) with the new month, e.g. `2026-12`. It appears in the rail by itself.
**Add a new member:** add a row to `members.csv`, and rows to `people.csv` from their start month only. A new track gets its own hub and colour automatically.

If you save from Excel, choose *CSV UTF-8*.

## Try it on your computer
Opening `index.html` by double-click will not load the data (browsers block it). In this folder run `python -m http.server` and open http://localhost:8000
