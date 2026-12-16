# Cost per day chart

On `/p/:id`, show agent cost per day for the last 30 days: the sum of `cost_usd` by
the local date of `started_at`, with 0 for days without runs. Hide the chart when
no run in that period has a cost.

Build it as an SVG bar chart without a chart library. Hovering or focusing a bar
shows its date and amount; axis labels are readable in both themes; animation
respects `prefers-reduced-motion`.
