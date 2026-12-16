# Projects page

The `/` page lists the projects from `GET /api/projects`. Each shows its name, its
path (muted, truncated, full path on hover), its run count and when it last ran
("3 hours ago", exact time on hover). A project with an `error` shows the message
instead of the counts. Clicking a project opens `/p/:id`.

While loading, show skeleton rows. With no projects, say which folders were scanned
and how to start jig-board with other folders.
