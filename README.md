# Brightpaths volunteer portal

A portal for Brightpaths staff, volunteers, and interns. It covers applications, interests, shifts, hours, alerts, and messages inside the portal.

This is separate from the Brightpaths website.

## Run it locally

Requires Node.js 22.13 or newer.

Create `.env.local` in this folder. It is not stored in GitHub.

```
DATABASE_URL=postgresql://...
SESSION_SECRET=a-long-random-string
```

`DATABASE_URL` is the Supabase pooler connection string (`pooler.supabase.com`). The direct database host does not connect from a host like Vercel. `SESSION_SECRET` signs the sign-in cookie. The site will not start sign-in without it. Use a long random string, and keep that same value if you move the site.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Forgot password sends through Supabase. The local site needs `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`. Supabase's built-in mail only delivers to the people on the Supabase project until a custom mail service is added.

Staff announcements always show in the portal. To also email volunteers and interns, add:

```
RESEND_API_KEY=re_...
EMAIL_FROM="Brightpaths <csears@pcaathens.org>"
EMAIL_REPLY_TO=csears@pcaathens.org
```

`EMAIL_FROM` has to be an address Resend is allowed to send from. Addresses ending in `.test` are practice data and are not emailed.

Records are in Supabase. They are not in a file in this folder.

The sign-in page does not list practice accounts. A fresh empty database still creates practice people for local development, and those addresses end in `.test`. Remove them in Supabase before real volunteers use the site. The portal has no delete button. Marking someone Inactive only hides them.
