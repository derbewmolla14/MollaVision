# MollaVision - Online Learning Platform

A modern educational platform for learning programming, web development, and technology skills. Built with React, Vite, Tailwind CSS, Express, and MongoDB.

## Features

- **Course overview** - The root route lists all available courses; the marketing home is at `/home`
- **Courses Page** - Browse and filter courses by category and level
- **Dynamic full catalog** - Published backend courses are combined with the saved catalog, including PostgreSQL, without selecting a default course
- **Course Details** - View detailed course information and lesson outline
- **Role-separated dashboards** - Students see their courses and lesson progress; administrators get management tools
- **Public/private course access** - Public courses are open; private courses unlock individually after matching a user's FX receipt reference against the admin-confirmed code
- **Course certificates** - Eligibility checks course access, every published lesson, configured course/module study time, and a final exam score of at least 60%
- **Full-Stack certificate** - Requires eligible HTML, CSS, JavaScript, React, Node.js, and at least one of MongoDB or PostgreSQL
- **Automatic final exams** - Admin-configured multiple-choice and true/false exams allow unlimited attempts; the best exact percentage counts
- **Active study-time tracking** - Visible lesson time is recorded by backend heartbeats; long idle gaps are not counted
- **Responsive Design** - Works seamlessly on desktop, tablet, and mobile
- **Modern UI** - Clean, professional design with Tailwind CSS
- **Interactive Components** - Reusable components for buttons, cards, badges, etc.
- **Authentication foundation** - Registration, login, logout, persistent HTTP-only JWT sessions, and role-aware routes
- **Persistent content foundation** - Mongoose models and protected course, lesson, progress, and admin statistics APIs

## Project Structure

```
src/
├── components/
│   ├── common/          # Reusable UI components
│   │   ├── Button.jsx
│   │   ├── Card.jsx
│   │   └── Badge.jsx
│   ├── layout/          # Layout components
│   │   ├── Navbar.jsx
│   │   └── Footer.jsx
│   └── course/          # Course-related components
│       └── CourseCard.jsx
├── pages/               # Page components
│   ├── Home.jsx
│   ├── Courses.jsx
│   ├── CourseDetails.jsx
│   ├── Practice.jsx
│   ├── Projects.jsx
│   ├── Dashboard.jsx
│   ├── Certificates.jsx
│   ├── Login.jsx
│   └── NotFound.jsx
├── data/                # Data files
│   └── courses.js
├── App.jsx              # Main app component with routing
├── main.jsx             # Entry point
└── index.css            # Global styles

server/
├── config/              # Database configuration
├── controllers/         # API behavior
├── middleware/          # Authentication and authorization
├── models/              # Mongoose models
├── routes/              # REST endpoints
└── scripts/             # Safe data migration scripts

```

## Tech Stack

- **React 18** - UI library
- **Vite** - Build tool and dev server
- **React Router DOM** - Client-side routing
- **Tailwind CSS** - Utility-first CSS framework
- **React Icons** - Icon library
- **JavaScript (ES6+)** - Programming language
- **Express and Mongoose** - Backend API and MongoDB persistence
- **JWT and bcryptjs** - Authentication and password hashing

## Installation

1. Clone the repository:
```bash
cd MollaVision
```

2. Install dependencies:
```bash
npm install
```

3. Copy `.env.example` to `.env` and set `MONGODB_URI` and a long random `JWT_SECRET`. Never commit `.env`.

4. Start the frontend:
```bash
npm run dev
```

5. In a second terminal, start the API:
```bash
npm run server:dev
```

The frontend runs at `http://localhost:3000`; the API runs at `http://localhost:5000`.

## Environment variables

The backend reads `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET` (optional; falls back to `JWT_SECRET`), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_INVITATION_CODE`, `PORT`, `CORS_ORIGIN`, `CLIENT_URL`, `CLIENT_URLS` (optional comma-separated list), and `NODE_ENV`. `CORS_ORIGIN`, `CLIENT_URL`, and `CLIENT_URLS` can be used to configure allowed browser origins; `http://localhost:3000`, `http://localhost:3001`, and `http://localhost:5173` are allowed for local development. Local MongoDB URIs are rejected unless `ALLOW_LOCAL_MONGODB=true` is explicitly set in development.

The frontend reads `VITE_API_URL` for local development; production always uses the same-origin `/api` path. Vite proxies `/api` to `http://localhost:5000` in development when the variable is unset, and Vercel proxies it to `https://mollavision.onrender.com/api` in production. This keeps the browser API and authentication cookies on the Vercel origin, even if an old `VITE_API_URL` remains in Vercel settings. No authentication provider key is needed in the frontend.

Authentication uses short-lived access JWTs and rotating refresh JWTs in HTTP-only cookies. Production cookies are Secure and SameSite=Lax; the Vercel API rewrite keeps browser requests same-origin. Credentialed API requests restore the session through `/api/auth/me`. Keep all JWT secrets, administrator credentials, invitation codes, and `MONGODB_URI` exclusively in the backend environment, never in Vercel frontend variables.

Public account registration defaults to User. Selecting Admin requires the backend-only `ADMIN_INVITATION_CODE`. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and `JWT_SECRET` (plus a separate `JWT_REFRESH_SECRET` recommended) in the Render environment. Bootstrap the initial administrator once using `npm run seed:admin` in a backend shell; the script hashes a new password and never changes an existing administrator's password. If the email already belongs to a user account, that account is promoted only when its existing password matches `ADMIN_PASSWORD`. The script does not run on server restarts.

Accounts migrated from the former hosted sign-in flow that do not yet have a password should use **Forgot password** to set one; the backend email settings must be configured for password-reset messages.

For local development, Vite proxies `/api` requests to `http://localhost:5000`.

Set the `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, and `S3_PUBLIC_BASE_URL` backend variables to enable profile image uploads to an S3-compatible bucket. Configure the bucket or CDN to serve the avatar objects at the public base URL. These credentials must remain backend-only.

Students can manage course upgrade requests and account settings at `/settings`; admins compare each user's submitted payment reference with the reference received externally in `/admin/settings`. Only the matching course is granted premium enrollment. Reference values are hashed before storage.

Administrators set course and per-module minimum study times in `/admin/courses`, and create a course's final exam in `/admin/practices`. Final exams are automatically graded and only the best attempt is considered; 60% exactly is a passing score. Students see specific missing requirements at `/certificates`. Downloads remain locked until all rules pass. Admins can review eligibility and revoke or restore a certificate download in Admin Settings; restoring does not bypass unmet system requirements.

## Migrating the existing catalog

## Managing courses and YouTube lessons

Administrators can manage courses and lessons at `/admin/courses`. Course and lesson
changes are stored in MongoDB; no React source changes are required. Lesson URLs must
be standard YouTube watch, `youtu.be`, or embed URLs. The server stores the extracted
video ID and the frontend embeds it using the official YouTube embed URL.
Administrators can also add, update, or remove a lesson's YouTube URL in Admin
Settings; the link is stored on that lesson and displayed on its course slide.

To seed the supplied HTML course and its 17 lessons:

```bash
npm run seed:html-course
```

The seed is rerunnable and preserves the two supplied records that use the same
YouTube video ID. Playlist index 7 was not supplied, so no lesson is created for it.

The current static catalog is not deleted or replaced. After configuring MongoDB, run:

```bash
npm run migrate:courses
```

The migration upserts courses by their existing stable ids and lessons by course/order. It can be rerun safely and must complete successfully before switching any page from static fallback data to API data.

## Deployment

- **Vercel (frontend):**
  - Build command: `npm run build`
  - Output directory: `dist`
  - Environment variables:
    - No `VITE_API_URL` is required with the `/api` Vercel rewrite. If explicitly set, use `/api`, not a cross-origin Render URL.
    - Apply the variables to **Production** and redeploy after changing them. Vite embeds
      `VITE_*` values at build time.
  - `vercel.json` includes an SPA rewrite to `index.html` so React Router routes work on refresh/direct access.
- **Render (backend):** start with `npm run server`; set `MONGODB_URI`, `JWT_SECRET`, `JWT_REFRESH_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_INVITATION_CODE`, `PORT`, and `NODE_ENV=production`. Set `CLIENT_URL=https://molla-vision.vercel.app` (or include that exact origin in `CLIENT_URLS`) for allowed browser origins.
- **MongoDB Atlas:** create a database user with the minimum required permissions and add the Atlas connection string only to the backend environment.
- **Storage:** configure the selected video/object-storage provider only on the backend. Private resource URLs must be issued by authorized API routes, never by frontend environment variables.

## Building for Production

```bash
npm run build
```

This creates an optimized production build in the `dist` folder.

## Available Pages

- `/` - Full course overview
- `/home` - Marketing home page
- `/courses` - All courses listing
- `/courses/:courseId` - Course details
- `/practice` - Practice problems
- `/projects` - Projects gallery
- `/dashboard` - Student dashboard
- `/settings` - Student upgrade, theme, profile image, email, and password settings
- `/admin/settings` - Admin lesson-video settings and upgrade verification
- `/admin/courses` - Course access mode and required study-time configuration
- `/admin/practices` - Practice and final-exam configuration
- `/certificates` - Individual and Full-Stack certificate eligibility
- `/certificates/:certificateId` - An eligible certificate, or its remaining requirements
- `/login` - Sign in using the backend JWT authentication API
- `/signup` - Create an account using the backend JWT authentication API

## Remaining work

- Cloud PDF/PPT/PPTX/video upload adapters and authorized download routes
- Further API-backed migration of remaining static learning content

## Contributing

This project is currently in development. New features and improvements are being added regularly.

## License

All rights reserved - MollaVision © 2024
