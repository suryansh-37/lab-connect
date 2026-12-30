# LabConnect — Project Context

> Living reference for developers and AI assistants working on this repo.
> **Keep this file updated whenever architecture, routes, models, scripts, or key flows change.**

- **Last updated:** 2026-12-30
- **Last verified commit:** `b71123b` + current changes (smooth slide animation for sidebar open/close with overlay-style subtle scrollbar and no layout gap, per-section entrance transitions across both dashboards; top-bar hamburger toggles the desktop portal sidebar open/closed with persisted visibility, keeps the existing mobile drawer behavior, and is visible at all breakpoints; full-bleed immersive AI Assistant for teacher/student; resizable portal navigation sidebar with persisted width and 72px icon-only minimum; full-bleed student Communications) (build + lint passing; teacher/student E2E verified)
- **Related doc:** `PROJECT_QA_PROMPT.txt` (interview/Q&A prompt derived from an earlier snapshot; prefer this file if they differ)

---

## 1. Overview

LabConnect is a Google Classroom–style web app for teachers and students. Teachers create classes with a 6-character join code; students join and use role-specific dashboards for classes, assignments, announcements, attendance, resources, chat/meetings, and an AI study assistant.

Core features:
- Separate Student and Teacher dashboards
- Class creation/join via join code, class stream page
- Assignments: teacher creates, edits, and deletes; student submits/resubmits (Base64 file in request); teacher grades inline with score + written feedback; students see grades/feedback in the assignment card and a dedicated Gradebook view
- Attendance tracking and computed class/student stats
- Resource library (server-side search, class-group filter, pagination), announcements
- Global search across classes, assignments, resources, announcements, and messages from the portal top bar
- Group chat with polling, paginated history ("load older"), file attachments, presence/typing, temp sessions with OTP
- Quick Join for guests (no account)
- AI Study Assistant via Google Gemini 2.5 Flash (called directly from browser)
- Built-in video conferencing via embedded **Jitsi Meet** (configurable public Jitsi domain, defaults to `jitsi.riot.im`, no API key/account): meetings without a link auto-generate a Jitsi room; non-Jitsi external links (e.g. Google Meet) fall back to an "open in new tab" prompt

---

## 2. Tech Stack

**Frontend:** React 19, Vite 8 beta, react-router-dom 7, framer-motion/motion, lucide-react, `@fontsource-variable/inter` + `@fontsource-variable/jetbrains-mono` (bundled locally), token-based CSS design system (`src/styles/`) across all active screens (remaining inline `style` usage is dynamic/data-driven only). API calls go through `apiFetch`/`authHeaders` in `src/config/api.js` (native `fetch`). `axios` is installed but unused.

**Backend:** Node.js + Express 5 (single file `server.js`), Mongoose 9, bcryptjs, jsonwebtoken, cors, dotenv. `nodemailer` is installed but unused.

**Database:** MongoDB (local or Atlas) via `MONGODB_URI`.

**External APIs:** Gemini `gemini-2.5-flash` called from frontend using `VITE_GEMINI_API_KEY`; Jitsi Meet external API script (`https://<JITSI_DOMAIN>/external_api.js`) loaded on demand by `VideoConference.jsx` (domain from `src/config/jitsi.js`, default `jitsi.riot.im`).

---

## 3. Commands & Configuration

| Command | Purpose |
|---|---|
| `npm run dev` | Vite client only |
| `npm run dev:client` | Vite on `127.0.0.1:5173` |
| `npm run dev:server` | Node backend (`server.js`, port 5000) |
| `npm run dev:all` | Runs backend + frontend via `scripts/start-dev.mjs` |
| `npm run build` | Production build to `dist/` |
| `npm run lint` | ESLint |

Environment variables (`.env`, gitignored):
- `MONGODB_URI` — required; server exits if missing
- `JWT_SECRET` — JWT signing secret; set in `.env` (see `.env.example`). If missing, server logs a warning and uses a random per-process secret (all sessions invalidated on restart)
- `VITE_GEMINI_API_KEY` — client-exposed Gemini key
- `VITE_API_URL` — frontend API base; defaults to `http://127.0.0.1:5000` (`src/config/api.js`)
- `JITSI_DOMAIN` — optional backend Jitsi host used when generating meeting links; defaults to `jitsi.riot.im` (the public `meet.jit.si` returned 502/X-Frame-Options blocks from this environment)
- `VITE_JITSI_DOMAIN` — optional frontend Jitsi embed host; defaults to `jitsi.riot.im` (`src/config/jitsi.js`); existing `meet.jit.si` links are remapped to this host when embedded
- `VITE_JITSI_FALLBACK_DOMAINS` — optional comma-separated fallback Jitsi hosts for the in-call "Switch server" action; built-in fallbacks are `framatalk.org`, `jitsi.riot.im`, and `meet.jit.si`
- `VERCEL_PROJECT_ID` — deployment metadata

Backend port is hardcoded to `5000` in `server.js:34`. CORS allows localhost, 127.0.0.1, and any `vercel.app` origin.

Demo users seeded on DB connect (`server.js:42`):
- Student: `alexander@example.com` / `password123`
- Teacher: `jenkins@example.com` / `password123`

---

## 4. File Map

```
server.js                      Express app, all API routes, DB connect, demo seed
scripts/start-dev.mjs          Starts server + client together
vite.config.js                 Vite config (host 127.0.0.1, port 5173)
vercel.json                    Vercel SPA rewrite: all paths -> /index.html (fixes 404 on deep links)
src/main.jsx                   Entry: BrowserRouter > MotionConfig(reducedMotion="user") > AppProvider > ConfirmProvider > App
src/App.jsx                    View switching, routing, theme, login/logout, back-button guards
src/context/AppContext.jsx     currentUser (persisted in sessionStorage) + mock assignments/meetings
src/context/ConfirmContext.js  useConfirm hook + context for the app-wide CSS confirm dialog
src/config/api.js              API_BASE_URL export + apiFetch / authHeaders helpers
src/config/jitsi.js            JITSI_DOMAIN, JITSI_DOMAINS + isJitsiHost (Jitsi host detection/remap)
src/lib/sessions.js            Session helpers: temp-session filtering, title cleanup, live-window detection, live-first sorting
src/lib/usePortalSidebar.js    Portal sidebar visibility hook: desktop hamburger hide/show persisted in localStorage, mobile drawer open state
src/data/mockData.js           Static demo data for dashboards/analytics
src/styles/                    Design system: tokens.css, base.css, components.css, home.css, auth.css,
                               dashboard.css (portal chrome), screens.css (migrated screens)
src/lib/motion.js              Shared framer-motion presets (ease, stagger, menu, page)
src/lib/illustrations.js       Local course cover mapping (courseCoverFor)
src/models/                    9 Mongoose models (see §5)
src/components/                Shared screens:
                               Home, AuthPage, QuickJoin, StudentDashboard, TeacherDashboard,
                               ClassStream, GroupChat, CommunicationsHub, AIAssistantChat,
                               VideoConference (embedded Jitsi room), AssignmentCard, MeetingCard,
                               CalendarBoard (legacy Setup/ChatRoom removed)
src/components/dashboard/      Shared portal chrome: PortalSidebar, PortalTopNav, PortalStates
                               (loading/error)
src/components/ui/             Design-system UI kit: Button, IconButton, Card, PopCard (compat wrapper),
                               Badge, Avatar, Field/Input/Textarea/Select, Alert, PageHeader, StatCard,
                               EmptyState, Skeleton, Tabs, Logo, ConfirmDialog (ConfirmProvider)
src/components/student/        Sidebar, TopNav, Overview, ResourceLibrary, AssignmentsView,
                               Gradebook, Communications, CalendarView, MeetingsView,
                               AttendanceInsights, HelpCenter, AIAssistant (all migrated)
src/components/teacher/        Sidebar, TopNav, Overview, MyClasses, CalendarView, AssignmentsView,
                               Grading, MeetingsView, Attendance, StudentInsights (Engagement,
                               Performance), AnalyticsReports (Analytics, Reports), AIAssistant,
                               Communications, ResourceRoom, TempLabSession (all migrated)
```

Dashboards switch sections via local `activeSection` state rendering the relevant component.

---

## 5. Database Models (`src/models/`)

- **User** — `fullName` (req), `name` (pre-save copied from fullName), `email` (unique, req), `password` (bcrypt hash), `role` (`Student` | `Teacher`), student profile fields (`courses[]`, `credits`, `totalCreditsGoal`, `classRank`, `totalStudents`, `weeklyStudyProgress`, `weeklyStudyGoal`), teacher profile fields (`classes[]`, `assignmentsToGrade`, `classesTodayCount`, `nextClass`, `avgAttendance`, `avgClassGrade`, `activeStudentsCount`). Timestamps.
- **Class** — `courseName` (req), `teacherId` (ref User, req), `joinCode` (unique, 6 chars `A-Z0-9`, auto-generated uppercase), `enrolledStudents[]` (ref User). Timestamps.
- **Assignment** — `title` (req), `description`, `classId` (ref Class), `dueDate`, `className` (req), `points` (default 100), file metadata (`fileName`, `fileType`, `fileSize`, `fileData`), `uploadedBy` (default `Instructor`), `createdBy` (ref User), `submissions[]` (`studentId` ref User, `fileUrl`, `fileName`, `submittedAt`, `score`, `feedback`, `graded`, `gradedAt`). Timestamps.
- **Submission** — `assignmentId` (ref Assignment, req), `studentName` (req), `studentId` (ref User), `fileName` (req), `fileData` (Base64/URL), `score`, `feedback`, `graded` (default false), `gradedAt`, `gradedBy` (ref User), `submittedAt`. Timestamps. **Duplicated/synced with `Assignment.submissions`.**
- **Attendance** — `classId` (ref Class, req), `date` (String `YYYY-MM-DD`, req), `records[]` (`studentId` ref User, `status`: `present` | `absent`). Unique compound index `{ classId, date }`. Timestamps.
- **Session** — `title` (req; OTP appended for temp chats), `classGroup` (default `General`), `date` (req), `time` (req), `link` (req), `otp` (req), `isTempChat` (default false), `createdBy` (ref User). Timestamps.
- **Message** — `roomId` (req), `sender` (req), `text` (req), `time` (req), `file`, `fileSize`, `fileData` (Base64), `isSystem` (default false). Timestamps.
- **Resource** — `title` (req), `description` (req), `url` (req), `classGroup` (default `General`), `uploadedBy` (req), `createdBy` (ref User). Timestamps.
- **Announcement** — `text` (req), `className` (req), `classId` (ref Class), `author` (default `Instructor`), `avatarColor` (default `#0284c7`). Timestamps.

---

## 6. API Routes (`server.js`)

`authenticateToken` verifies `Authorization: Bearer <token>` and sets `req.user = { id, role }`; `optionalAuth` allows guests; `requireRole(role)` guards role routes. Ownership/membership helpers enforce teacher ownership and class enrollment across routes.

**Auth**
- `POST /api/auth/register` — `{ fullName, email, password, role }`; validates email/password (≥6), rejects duplicates; bcrypt 10 rounds
- `POST /api/auth/login` — `{ email, password, role }`; returns JWT (1d expiry) + `{ id, fullName, email, role }`
- `GET /api/users/profile` *(auth)* — full profile + dashboard fields (`id`/`_id` included)

**Classes**
- `POST /api/classes/create` *(auth, Teacher)* — `{ courseName }`
- `POST /api/classes/join` *(auth, Student)* — `{ joinCode }`; prevents duplicate enrollment
- `GET /api/classes/me` *(auth)* — teacher's or student's classes with populated users
- `GET /api/classes/:classId` *(auth, member/owner)*
- `POST /api/classes/:classId/remove-student` *(auth, owning Teacher)* — `{ studentId }`

**Attendance / Stats**
- `POST /api/classes/:classId/attendance` *(auth, owning Teacher)* — `{ date, records[] }`; upsert per class+date
- `GET /api/classes/:classId/stats` *(auth, member/owner)* — per-student attendance rate + avg grade; class avg grade, avg attendance, assignment velocity

**Resources**
- `GET /api/resources` *(auth)* — query `q`, `group`, `page`, `limit`; class-scoped (General + enrolled/teacher classes); returns `{ items, total, page, limit, hasMore, groups }`
- `GET /api/resources/user/:userId` *(auth)*, `POST /api/resources` *(auth, Teacher; sets `createdBy`)*
- `DELETE /api/resources/:id` *(auth, owning Teacher)*

**Assignments**
- `GET /api/assignments`, `GET /api/assignments/user/:userId` *(auth; class-scoped)*; student responses sanitize submissions to own only
- `GET /api/assignments/class/:classId`, `GET /api/classes/:classId/assignments` *(auth, member/owner)*
- `POST /api/assignments`, `POST /api/assignments/create` *(auth, Teacher; sets `createdBy`, `className`/`classId`)*
- `PUT /api/assignments/:id` *(auth, owning Teacher)* — edit title/description/dueDate/points
- `POST /api/assignments/:assignmentId/submit` *(auth, enrolled Student)* — `{ fileUrl, fileName }`; upserts `Assignment.submissions` and syncs `Submission`; resets prior grade
- `DELETE /api/assignments/:id` *(auth, owning Teacher)*

**Announcements**
- `GET /api/announcements` *(auth; class-scoped)*
- `POST /api/announcements`, `POST /api/classes/:classId/announcements` *(auth, owning Teacher)*
- `DELETE /api/announcements/:id` *(auth, owning Teacher)*

**Submissions**
- `GET /api/submissions/:assignmentId` *(auth; teacher owner or own submission)*
- `GET /api/submissions/user/:userId` *(auth; self or teacher of class)*
- `PUT /api/submissions/:assignmentId/students/:studentId/grade` *(auth, owning Teacher)* — `{ score, feedback }`; updates both stores
- `GET /api/students/me/grades` *(auth, Student)* — gradebook across enrolled classes with per-class averages and summary
- `POST /api/submissions` *(auth, Student; syncs into `Assignment.submissions`)*

**Search**
- `GET /api/search?q=` *(auth)* — class-scoped results `{ classes, assignments, resources, announcements, messages }` (min 2 chars, max 5 per category)

**Sessions / Meetings**
- `GET /api/sessions` *(auth)* — all sessions with `createdBy`
- `POST /api/sessions` *(auth, Teacher)* — generates 6-digit OTP; appends `[OTP: xxxxxx]` to title if `isTempChat`; `date`/`time` default to now; `link` optional (auto-generates `https://<JITSI_DOMAIN>/labconnect-<random>`)
- `PUT /api/sessions/:id` *(auth, owning Teacher)* — keeps existing date/time/link or auto-generates defaults if blank
- `GET /api/sessions/join/:otp` *(public)* — returns `{ title, isTempChat, link }` (`link` only for non-chat sessions; used to send OTP guests straight into the Jitsi room)
- `GET /api/sessions/status/:roomId` *(public, by title)*
- `DELETE /api/sessions/:id`, `DELETE /api/sessions/by-title/:title` *(auth, owning Teacher)* — also deletes room messages + presence

**Chat**
- `GET /api/messages/:roomId` — `optionalAuth` + room authorization (auth users in accessible class/temp rooms; guests only in existing session rooms); query `sender` (guests), `isTyping`, `isHost`, `limit` (default 30, max 100), `before` (message `_id` cursor); returns `{ messages, members, hasMore }`; in-memory `roomPresence` (6s expiry)
- `POST /api/messages` — `optionalAuth`; authenticated sender derived server-side as `${fullName} (${role})`; guest sender required from body

---

## 7. Frontend Architecture & Flows

**Routing/views:** `App.jsx` combines React Router (real route `/teacher-dashboard/class/:classId` -> `ClassStream`) with a `currentView` state string: `home`, `quick-join`, `student-auth`, `teacher-auth`, `student-dashboard`, `teacher-dashboard`, `video`, `chat`, `stream`. View/role/subject/theme state persisted in `sessionStorage`. History is managed with `pushState`/`popstate` plus confirm prompts to prevent accidental logout or guest session exit. Dark mode toggles `data-theme="dark"` on `<html>`.

**Design system (all active screens migrated):** Neutral light/dark surface tokens with a single refined blue accent + semantic status tokens (`src/styles/tokens.css`); flat `--bg-app` body (no animated gradient), Inter variable + JetBrains Mono, shared component classes (`.ui-btn`, `.ui-card`, `.ui-field`, `.ui-input`, `.ui-badge`, `.ui-avatar`, `.ui-alert`, `.ui-page-header`, `.ui-stat`, `.ui-empty`, `.ui-menu`, `.ui-tabs`, `.app-navbar`). Framer Motion is kept but refined via `src/lib/motion.js` (short fades/slides, soft springs, hover `y:-2`, no scale/3D/bounce), with `MotionConfig reducedMotion="user"`. Migrated batches:
- Batch 1: `App.jsx` top bar, `Home.jsx`, `AuthPage.jsx`, `QuickJoin.jsx`, `ui/PopCard`; uses local 2D illustrations in `public/` (`physics_illustration.png`, `biology_illustration.png`, `design_illustration.png`, `poetry_illustration.png`, `logo.png`).
- Batch 2: global portal chrome in `src/styles/dashboard.css` and `src/components/dashboard/` (`PortalSidebar`, `PortalTopNav` with notifications/account menus, `PortalStates`), plus rewritten teacher/student `Sidebar.jsx`, `TopNav.jsx`, `TeacherDashboard.jsx`, `StudentDashboard.jsx` (layout, mobile drawer, loading/error states).
- Batch 3 (first migrated screens, `src/styles/screens.css`): `teacher/Overview.jsx`, `student/Overview.jsx`, `teacher/MyClasses.jsx` (card grid, quick actions, join-code copy, create-course modal), `student/HelpCenter.jsx` (searchable/filterable topics and guides, support panel). Overviews/MyClasses use `courseCoverFor` from `src/lib/illustrations.js`; HelpCenter uses local illustrations.
- Batch 4 (assignments/grading, `src/styles/screens.css`): `AssignmentCard.jsx`, `teacher/AssignmentsView.jsx`, `student/AssignmentsView.jsx`, `teacher/Grading.jsx`. Teacher assignments include class select, optional single material upload, form errors, delete action, and expandable submissions with download links; student assignments include search/class filters, empty states, authenticated file upload/resubmit; Grading includes stats cards, class selector, student search, status badges, and loading/error/empty states. `App.jsx` action handlers are memoized with `useCallback` so AppContext updates (e.g., assignments) do not re-trigger dashboard profile fetches.
- Batch 5–6 (calendar/meetings/resources): `CalendarBoard.jsx`, `MeetingCard.jsx` (with edit action), `student/CalendarView.jsx`, `teacher/CalendarView.jsx`, `student/MeetingsView.jsx`, `teacher/MeetingsView.jsx`, `student/ResourceLibrary.jsx`, `teacher/ResourceRoom.jsx`; CSS added to `screens.css`.
- Batch 7 (attendance): `teacher/Attendance.jsx` (real class list via `/api/classes/me`, date/class selectors, mark-all, present/absent toggles, save via `POST /api/classes/:id/attendance`, skeleton/empty/error states) and `student/AttendanceInsights.jsx` (current-month calendar with prev/next, mock participation, engagement chart, StatCards, course progress).
- Batch 8 (communications/group chat): shared `CommunicationsHub.jsx` (polls `GET /api/messages/:roomId` with presence, lists temp rooms from `/api/sessions`, Base64 file uploads, Gemini "AI Suggest", MarkdownLite, immersive mode); `student/Communications.jsx` and `teacher/Communications.jsx` are thin wrappers; `GroupChat.jsx` polls messages (2.5s), tracks presence/typing, checks session status and lets host terminate temp sessions, image preview, mobile members drawer, real uploads.
- Batch 9 (AI assistant): shared `AIAssistantChat.jsx` (role configs Student/Teacher, Gemini 2.5 Flash direct call, typewriter respecting reduced motion, MarkdownLite with tables/lists/headings, copy button, quick prompts, error states; immersive full-height layout with Gemini badge in the chat header and responsive Quick prompts sidebar); `student/AIAssistant.jsx` and `teacher/AIAssistant.jsx` are thin wrappers passing `immersive`.
- Batch 10 (insights/analytics): `teacher/StudentInsights.jsx` exports `Engagement` and `Performance`; `teacher/AnalyticsReports.jsx` exports `Analytics` and `Reports` (CSV downloads via Blob).
- Batch 11 (temporary lab sessions): `teacher/TempLabSession.jsx` (filters temp chats/meeting links, creates chat/link sessions with OTP, OTP copy/enter/open actions, delete with confirm).
- Batch 12 (class stream/video placeholder): `ClassStream.jsx` with Stream/Classwork/People tabs, copyable join code, stream composer, teacher quick assignment action, attachments, student submissions, classwork assignment form, submissions list, remove-student; `VideoConference.jsx` rewritten as an honest "coming soon" placeholder with back action. CSS added to `screens.css`.
- All active dashboard/portal screens are now token-based. Legacy `Setup.jsx` and `ChatRoom.jsx` were deleted; legacy `src/index.css` and `src/App.css` still exist.
- Phase 1 additions: student `Gradebook.jsx` (wired into student sidebar/topnav/`StudentDashboard`), `AssignmentCard.jsx` edit form + inline grading + student grade/feedback panel, `PortalTopNav.jsx` global search dropdown, resource + message pagination, and CSS in `dashboard.css`/`screens.css` (`.portal-search*`, `.load-more-row`, `.assignment-edit`, `.assignment-grade*`, `.submission-grade*`, `.gradebook-*`).
- Layout polish: `PortalSidebar.jsx` is horizontally resizable (`.portal-sidebar__resizer`; pointer drag, arrow keys/Home/End/Enter, double-click reset; width `72px`..`360px` persisted in localStorage key `labconnect:portal-sidebar-width`). Dragging below the default threshold snaps to a 72px icon-only rail (labels, section headings, user meta, and logout text hidden; icons centered; tooltips via `title`). Resizer is hidden in the ≤1024px mobile drawer and takes zero net layout width so the sidebar border meets the main area directly. The sidebar scrollbar is hidden/subtle overlay-style (5px thumb visible on hover) so no scrollbar gutter appears between the nav and content. The top-bar hamburger (`.portal-menu-btn`, visible at all widths) toggles the desktop sidebar fully closed/open via `src/lib/usePortalSidebar.js` (hidden state persisted in localStorage key `labconnect:portal-sidebar-hidden`; `is-hidden` only applies ≥1025px so the ≤1024px drawer still opens); desktop hide/show animates `margin-left` with `--ease-standard` and fades the resizer, while the mobile drawer animates `transform`. Section switches in both dashboards animate via a keyed `Motion.div` (`.portal-section`, fade + 8px rise, 0.24s). Both `StudentDashboard` and `TeacherDashboard` render Communications and the AI Assistant immersive (`portal-main--flush`/`portal-content--flush`), so those screens have no `PageHeader` and fill the viewport under the portal top bar. `AIAssistantChat.jsx` uses a full-bleed chat column with a fix-to-viewport composer (`ai-page--flush`/`ai-chat--flush`) and a scrollable Quick prompts sidebar (`ai-sidebar--flush`), stacking below the chat at ≤960px. `CommunicationsHub` inbox column defaults narrower and resizes between `200px` and `420px`.

**Auth flow:**
1. Home -> Student/Teacher -> `AuthPage`.
2. `AuthPage` calls register or login API.
3. On login, stores `token`, `userRole`, `user` JSON in `localStorage`, sets `currentUser` in `AppContext` (persisted in `sessionStorage`), navigates to dashboard.
4. Protected calls go through `apiFetch`/`authHeaders` (`src/config/api.js`), which sends `Authorization: Bearer <token>` from `localStorage`.
5. Logout clears state and returns home.

**Class flow:** Teacher creates class -> gets join code -> student joins via code. `ClassStream` has Stream/Classwork/People tabs showing announcements, assignments, attachments, submissions, copyable join code, teacher assignment creation, and student list with remove-student action.

**Assignment flow:** Teacher posts assignment (`className` + `classId`) with an optional material upload; teacher can edit (`PUT /api/assignments/:id`) or delete from `AssignmentCard`, and review/download submissions plus grade each inline (score + written feedback via `PUT /api/submissions/:assignmentId/students/:studentId/grade`). Student reads file as Base64 and submits or resubmits via `POST /api/assignments/:assignmentId/submit`; backend saves in both `Assignment.submissions` and `Submission` and clears the prior grade. Students see their own score/feedback on the assignment card (sanitized by the server) and in the Gradebook view (`GET /api/students/me/grades`).

**Gradebook flow:** Student sidebar `gradebook` section fetches `/api/students/me/grades` and shows overall stats plus per-class tables with assignment status (not submitted/submitted/graded), score/percentage, and instructor feedback.

**Search flow:** `PortalTopNav` includes a debounced search input (min 2 chars) calling `GET /api/search?q=` and showing grouped results (classes, assignments, resources, announcements, messages); selecting a result navigates to the role-appropriate section.

**Video/meeting flow:** Teacher Meetings form offers "Start live now" (no date/time needed; server fills current date/time) or "Schedule for later" (date + time); leaving the link blank auto-creates a Jitsi room (`generateJitsiLink`, using `JITSI_DOMAIN`, default `jitsi.riot.im`). `MeetingCard` "Join live" navigates to the `video` view with the meeting link and shows a "Live now" badge for sessions within the live window (`src/lib/sessions.js`: start time up to 4h ago, excluding temp sessions). Student `MeetingsView.jsx` excludes temp/OTP sessions, sorts live first, and silently auto-refreshes every 10s (visible tab only) with a live-count badge; `PortalTopNav.jsx` polls `/api/sessions` every 12s for students and adds clickable "Live now" notifications to the bell menu (navigates to Meetings; "Mark all read" clears, new live sessions re-enable). `VideoConference.jsx` treats configured/public Jitsi hosts (`isJitsiHost` in `src/config/jitsi.js`) as embeddable rooms, extracts the room name, and mounts it on the **link's own host** via `JitsiMeetExternalAPI` so teacher and student always land in the same room/domain (display name/email from current user or guest name, hangup/dispose on leave; external API script loaded and cached per domain). If a room fails to connect/join within 12s (e.g. blank/refused iframe), an overlay offers Keep waiting, Try again, Switch server (cycles `JITSI_DOMAINS`; per-visit, not persisted), and Open in new tab. Script-load errors show Retry/Switch server/Open tab. The connecting overlay only clears on the `videoConferenceJoined` event; if join fails the app automatically advances to the next `JITSI_DOMAINS` host, and a warning banner appears when the page is not a secure context or `getUserMedia`/`getDisplayMedia` is unavailable. The in-call top bar has a Share screen / Stop sharing button (executes `toggleShareScreen`, synced from `screenSharingStatusChanged`), and ClassStream's "Start live" (teacher) / "Join live" (student) either creates/reuses a Class Meetings session or joins the deterministic class room `labconnect-class-<slug>` (guests/temp sessions use `labconnect-temp-<random>`). Non-Jitsi links show an external-provider prompt with an open-in-new-tab button. Temp-lab link sessions use `https://<JITSI_DOMAIN>/labconnect-temp-<random>`, are filtered out of Class Meetings/Calendar (`isTemporarySession`), and remain listed in TempLabSession; teacher sidebar/page copy labels them "Class Meetings" vs "Temp Lab (OTP)". Quick Join verifies the OTP, receives `{ title, isTempChat, link }`, and routes non-chat sessions straight to the `video` view (chat sessions still go to `GroupChat`); TempLabSession has in-app "Join video" actions for the host.

**Chat flow:** `GroupChat.jsx` polls `GET /api/messages/:roomId?limit=30` every 2.5s with presence query params and supports "Load older messages" (`before` cursor); authenticated sender is `${fullName} (${role})`, guests use their typed name. Host can terminate temp session (`DELETE /api/sessions/by-title/:title`); students see "Session Ended" overlay. Guests can join via Quick Join without an account. `CommunicationsHub.jsx` polls latest messages every 3s, temp rooms from `/api/sessions` every 5s, merges pages by `_id`, and supports load-older pagination. Both student and teacher Communications render immersively (no page header/outer padding; full-height under the portal top bar). Its inbox/conversation divider is resizable (`200px`–`420px`; drag, arrow keys, double-click reset; width persisted in localStorage) and the layout is width-constrained so teacher and student views never overflow horizontally.

**AI Assistant:** `AIAssistantChat.jsx` (wrapped by student/teacher `AIAssistant.jsx`) and the "AI Suggest" action in `CommunicationsHub.jsx` call Gemini directly from the browser; responses rendered with a custom Markdown renderer + typewriter effect. No backend proxy.

---

## 8. Known Limitations / Technical Debt

- `JWT_SECRET` now lives in `.env` (`.env.example` documents it); if unset the server warns and uses a random per-process secret, invalidating sessions on restart.
- Gemini key exposed client-side via `VITE_` prefix.
- Base64 attachments stored in MongoDB (document size/bloat risk; assignment submit checks size, chat attachment limit 20MB).
- Chat is polling-based; `roomPresence` is in-memory (lost on restart, not multi-instance safe).
- Submissions duplicated between `Assignment.submissions` and `Submission` (kept in sync, but drift possible).
- Some dashboard/analytics data comes from `src/data/mockData.js` (attendance calendar/participation, insights/analytics).
- Port 5000 hardcoded despite README mentioning `PORT`.
- Video calls rely on a public Jitsi service (default `jitsi.riot.im`; `meet.jit.si` was returning 502 / `X-Frame-Options: SAMEORIGIN` from this network). Requires internet access; rooms are open to anyone with the room name unless Jitsi auth/JWT is configured; no self-hosted Jitsi, recording, or waiting-room moderation. Set `JITSI_DOMAIN` + `VITE_JITSI_DOMAIN` to switch providers; fallback servers are best-effort and may have different auth/prejoin policies. The embed uses the host from the meeting link, so both participants join the same conference; "Switch server" is per-visit only and must be used by both sides if the primary host is blocked. Legacy manual Google Meet links still supported via external prompt.
- Live status and "Live now" notifications are derived from each session's stored date/time (no explicit start/end timestamp from a live room): a session counts as live from its scheduled start until 4h later, assuming the browser and server share a local timezone. The in-app bell notifications are polling-based (12s) and only visible while the student portal is open (no browser push/email). The 12s connect watchdog cannot inspect a cross-origin iframe; it relies on Jitsi's `videoConferenceJoined` event and falls back to the slow-connection overlay.
- Global search is basic regex (not text-indexed) and returns max 5 results per category; mobile topbar search is hidden ≤900px.
- Unused deps: `axios` (unused; still listed in `package.json`), `nodemailer` (reserved for later email phase).
- Legacy styling: all active dashboard/portal screens are migrated to tokens/UI kit; legacy `src/index.css` + `src/App.css` remain and can be cleaned up. Remaining inline `style` usage in active components is dynamic/data-driven.
- Home previously advertised fake marketing stats/HD video that contradicted the actual app (video not implemented); the redesigned Home only lists shipped features and local illustration assets.
- `npm run lint` has a pre-existing failing baseline (unused vars, `react-hooks/set-state-in-effect`, `process`/`err` issues in `server.js`, missing JSX-vars handling for lowercase `motion` imports). All Phase 1 touched frontend files are lint-clean; `App.jsx`, `TeacherDashboard.jsx`, and some legacy/server files retain pre-existing lint issues.
- Recent work: responsive design system across portals (`ca0036c`), hooks-before-returns fix for React #310 (`03c6aae`), role-based login metadata integration + mobile view blocker (`cf95a18`), design-system batches 1–12, App handler memoization, Phase 1 feature/security hardening, embedded Jitsi video conferencing with auto-generated meeting rooms, live-meeting UX polish (student auto-refresh + live badges, topbar live notifications, video retry/server-switch fallback, Meetings vs Temp Lab separation), then JWT_SECRET added to `.env` (with `.env.example`), Jitsi embed locked to the meeting link's host so teacher and student share the same room, and Temp Lab OTP video joins routed to the video view (working tree; `npm run build` passes; not yet committed).

---

## 9. Maintenance Protocol (for AI assistants)

When making changes to this project:
1. Read this file first for orientation; verify details in code before relying on them.
2. After completing a task, update the relevant section here if you changed:
   - routes or middleware (`server.js`) -> §6
   - models/schemas (`src/models/`) -> §5
   - components, views, context, or flows -> §4, §7
   - dependencies, scripts, env vars, config -> §2, §3
   - known limitations/debt -> §8
3. Update "Last updated" and "Last verified commit" at the top.
4. Keep this file factual and current; remove stale notes rather than appending contradictory ones.
5. Do not include secrets or real `.env` values here.
