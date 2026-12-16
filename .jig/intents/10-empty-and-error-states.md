# Empty and error states everywhere

Make each of these clear and useful instead of blank or broken:
- the server started with no folders to scan (it should start anyway),
- folders that contain no jig projects,
- a project with no runs yet,
- a database that cannot be opened,
- an unknown project or run in the URL,
- the API not responding.

Each state says what happened and what to do next. None shows a blank page, a raw
error object or a stack trace.
