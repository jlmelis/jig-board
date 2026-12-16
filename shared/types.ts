// API contract shared by server/ and src/. Add each endpoint's response type here.

export type Health = { ok: true; roots: string[] }
