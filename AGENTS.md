# i-Sign Workspace Rules & Architecture Constraints

These rules apply permanently to the **i-Sign** (`eSigns` / `admin-panel` / `backend`) workspace at `d:\Waqas Bashir`.

## 1. Preserved Technology Stack (Do Not Replace Without Justification)
- **Mobile App (`eSigns`)**: React Native CLI `0.88.1` + TypeScript (`react-native-svg`, `react-native-safe-area-context`, `react-native-image-picker`, `@react-native-async-storage/async-storage`, `qrcode-generator`).
- **Admin Panel (`admin-panel`)**: React `19` + Vite `6` + TypeScript + `lucide-react`.
- **Backend (`backend`)**: Node.js + Express `4` + MongoDB Atlas / Mongoose `9` + Zod `4` + JWT (`jsonwebtoken`) + `bcryptjs` + `helmet` + `express-rate-limit` + `multer` + `@aws-sdk/client-s3` (Cloudflare R2).
- **QR Public View**: Server-rendered HTML in `backend/src/views/publicReportPage.js` served at `/r/:token` and `/api/public/reports/:token`.

## 2. Centralized Design System & Brand Identity
- **Authoritative Brand & Color Palette** (derived from the client's canonical `i-Sign` HTML specification):
  - Light: `--bg: #F5F4ED`, `--card: #FFFFFF`, `--in: #FBFAF6`, `--ink: #141413`, `--mute: #6B6A63`, `--line: #DCD8C9`, `--clay: #D97757`, `--clayDark: #C15F3C`.
  - Dark: `--bg: #1F1E1D`, `--card: #2B2A27`, `--in: #34322E`, `--ink: #F5F4ED`, `--mute: #A8A69B`, `--line: #46433D`, `--clay: #D97757`, `--clayDark: #C15F3C`.
  - AS 1742.11 Sign Colors: Red `#C8102E` (`No Stopping|No Parking|Loading|Bus|Taxi|Speed|Give Way|Permit`), Blue `#0057B8` (`Disabled`), Green `#00693E` (all other parking restrictions).
- **Logo & Typography**:
  - `i-Sign` brand text uses `Georgia, serif` (`Platform.OS === 'ios' ? 'Georgia' : 'serif'` in React Native), `fontWeight: '400'`, with `i-` in `ink` and `Sign` in `#D97757` (`clay`).
  - Logo SVG uses `#D97757` background, `#F5F4ED` inner glyph, `#C15F3C` accent (`eSigns/src/components/Logo.tsx`, `admin-panel`, `publicReportPage.js`).
- **Mobile Design Tokens**: Always import `SERIF_FONT`, `RADIUS`, `SPACING`, and `ThemeColors` from `eSigns/src/constants/theme.ts`.
- **Web Design Tokens**: Always use CSS variables in `admin-panel/src/styles/theme.css` (`--bg`, `--card`, `--ink`, `--mute`, `--line`, `--clay`, `--font-serif`, `--font-sans`, `--radius-*`).

## 3. Mandatory Reusable Components
- **Mobile (`eSigns/src/components/`)**:
  - `CloseButton`: Use for all modal/overlay close buttons (`variant="pill" | "inline" | "icon"`).
  - `BackButton`: Use for screen header back navigation.
  - `ImageViewerModal`: Use for all full-screen photo previews (`PeopleLeadersScreen`, `PdfViewerModal`, `ReportFormScreen`).
  - `CustomPickerModal`, `CalendarModal`, `SearchableDropdown`, `SignPlate`, `QRCodeView`, `Logo`, `Icons`.
- **Admin Panel (`admin-panel/src/components/`)**:
  - `CloseButton` and `ImageViewerModal` for modals and photo lightboxes.
  - `Header`, `Sidebar`, `KpiCard`.
- **Public QR Page (`backend/src/views/publicReportPage.js`)**:
  - Keep `.lightbox-close` aligned with the `✕ Close` pill design (`border-radius: 999px`, `rgba(255,255,255,0.94)`, `#141413`) and Escape-key close behavior.

## 4. Business & Domain Rules (Never Regress)
- **Sign Form Defaults**: Condition `day` and `time` default to `''` (`(blank)`).
- **Sign Previews**: Wrap plates horizontally (`flexWrap: 'wrap'`) so 3+ plates never clip on the right edge.
- **No `TICKET` text** on `1P`, `2P`, `3P`, `4P`, `1/2P`, `1/4P` sign plates unless explicitly configured.
- **Disabled Parking**: Must render the blue wheelchair `DIS` SVG icon above `DISABLED PARKING`.
- **Payment Area No**: Optional field on the User form next to `Side of the street`; displayed as `Payment Area No` in People Leaders filters, Admin Panel Reports table, and CSV exports (at column 4, after `Date`, `Reference`, `QR Code No`).
- **People Leaders Home**: Displays last 60 days data only (`(Last 60 days)` centered subtitle).
- **QR Codes**: Encode only the public report URL (`/r/:token`), never raw JSON payloads; support `Revoke QR` and re-issue.
- **Native Builds**: Do NOT run `gradlew.bat assemblerelease` unless the user explicitly asks for a new APK build.

## 5. Verification Commands
- **Backend**: `cd "d:\Waqas Bashir\backend"; $env:NODE_ENV="test"; node --test tests/test-suite.js`
- **Mobile (`eSigns`)**: `cd "d:\Waqas Bashir\eSigns"; npx.cmd tsc --noEmit; npx.cmd jest --no-cache`
- **Admin Panel (`admin-panel`)**: `cd "d:\Waqas Bashir\admin-panel"; npm.cmd run build`

