# Filter the runs table

Filter the runs on `/p/:id` by builder profile and by outcome (several of each can
be selected) and by text in the title. Filters live in the URL
(`?profile=a,b&outcome=published&q=text`), so a filtered view can be bookmarked and
back/forward works. A clear control resets them.

The summary, signals and chart stay unfiltered; only the table changes. Show how
many runs match out of the total.
