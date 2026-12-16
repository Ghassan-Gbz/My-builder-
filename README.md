# TestPro — Test & Marks Report

**School:** THE FALCON PUBLIC SCHOOL — SHANG  
**Developer:** Developed by Ghassan Bin Zia  
**Version:** 1.0.0 (Standalone Offline Edition)

TestPro is a complete offline school examination, marks entry, and report generation application built for Android smartphones (via WebView / WebToApp) and modern browsers. All libraries (`React`, `lucide-react`, `jsPDF`) and styles are bundled locally into a single self-contained `dist/index.html` with zero external CDN requests, remote fonts, API keys, or internet dependencies.

> **Privacy & Report Cleanliness:** The developer credit (`Developed by Ghassan Bin Zia`) is displayed only inside the app's dashboard/sidebar information bar and About screen. It is **never** included in any generated Text, PDF, HTML, or PNG student report.

---

## Key Features

1. **Class & Student Management (`1st`–`12th`)**
   - Ordinal class labels (`1st`, `2nd`, `3rd`, ..., `12th`) with optional section names.
   - Separate persistent student rosters per class.
   - Single-student entry and **Paste Multiple** (bulk one-per-line import with automatic numbering cleanup and duplicate detection).
   - Full Unicode human name support (spaces, apostrophes, hyphens, periods, Urdu/Arabic and other non-Latin scripts).
   - Search, inline edit, remove, and clear class list with confirmation.

2. **Teacher Management**
   - Add, edit, remove, and select a default teacher that auto-populates new tests.
   - Reports automatically render `Verified By: Sir [Teacher Name]`, adding `Sir` unless the name already begins with `Sir` (while properly handling names like `Siraj` → `Sir Siraj`). Never displays handwritten signatures or `Signed By`.

3. **Subject Management**
   - Includes 16 common built-in school subjects plus unlimited custom subjects saved permanently.
   - Supports spaces and punctuation, editing, deleting custom subjects, and restoring default subjects.

4. **Test Creation & Fast Marks Entry**
   - Configurable Class, Teacher, Subject/Test Name, optional Test Title (so multiple tests for the same class/subject stay distinct), Total Marks (default `100`), and Passing Marks (default `40`).
   - Automatic capture of local device Date, Time, and Day of week.
   - Student statuses: `GIVEN`, `ABSENT`, `NOT GIVEN`.
   - Fast keyboard navigation (`Enter` advances to the next `GIVEN` student), decimal marks toggle, and automatic draft persistence in IndexedDB.
   - Blank `GIVEN` entries are never silently treated as `0`; before saving, you choose to jump to the missing entry or mark blank students as `NOT GIVEN`.

5. **Centralized Calculation Engine (`src/engine/calculations.ts`)**
   - Floating-point-safe percentage formula: `(Obtained Marks × 100) / Total Marks`.
   - PASS/FAIL strictly governed by configured Passing Marks (independent of letter grades).
   - Configurable grading table (default: `A+` 90–100%, `A` 80–89.99%, `B` 70–79.99%, `C` 60–69.99%, `D` 50–59.99%, `E` 40–49.99%, `F` below 40%).
   - **Dense Ranking** for passing students only (`95 → 1st`, `95 → 1st`, `88 → 2nd`, `80 → 3rd`); `FAIL`, `ABSENT`, and `NOT GIVEN` receive `—`.
   - Consistent report order: `PASS` (marks desc) → `FAIL` (marks desc) → `ABSENT` → `NOT GIVEN`.
   - Live Class Summary (Total, Passed, Failed, Absent, Not Given, Pass %, Highest, Lowest, Class Average — excluding Absent/Not Given from averages and min/max).

6. **Four Consistent Report Generators**
   - **Simple Text Report** (`src/reports/textReport.ts`): WhatsApp-friendly plain text with Preview, Share Text, Copy Report (with manual-copy fallback), Download `.txt`, and Regenerate.
   - **PDF Report** (`src/reports/pdfReport.ts`): Locally bundled `jsPDF` A4 layout with dynamic long-name wrapping, automatic page breaks, repeated table headers on continuation pages, accurate `Page X of Y` footers, and automatic Unicode-safe high-DPI canvas pagination when non-Latin scripts are used.
   - **Standalone HTML Report** (`src/reports/htmlReport.ts`): Self-contained, print-ready, responsive offline `.html` file with strict HTML escaping.
   - **PNG Image Report** (`src/reports/imageReport.ts`): High-resolution HTML5 Canvas report image with dynamic wrapping and safe Android WebView canvas sizing for large classes.

7. **Report History, Settings & Safe Backup/Restore**
   - Persistent **IndexedDB** storage (`src/db/database.ts`) with automatic `localStorage` fallback.
   - Reopen, edit (update or save as new), reuse student list, or delete saved reports without overwriting previous tests.
   - Versioned JSON Backup & Restore with strict schema validation and atomic rollback if a restore fails (plus manual JSON copy/paste fallback for restrictive WebViews).
   - 3 built-in themes: **Obsidian Slate** (default dark), **Forest Charcoal** (dark emerald), and **Daylight Paper** (light).

---

## Project Structure

```text
├── index.html                    # Entry HTML with safe-area viewport & inline icon
├── README.md                     # Documentation & WebToApp APK guide
├── src/
│   ├── main.tsx                  # React entry point
│   ├── index.css                 # Theme variables, offline typography, responsive helpers
│   ├── App.tsx                   # App shell, sidebar/bottom nav, splash, error boundary
│   ├── types/index.ts            # TypeScript data models
│   ├── constants/defaults.ts     # School info, built-in subjects, default grade scale
│   ├── utils/
│   │   ├── format.ts             # Ordinals, "Sir" prefixing, HTML escaping, local date/time
│   │   ├── validation.ts         # Name/subject/marks/grade & versioned backup validation
│   │   └── sharing.ts            # WebView-safe clipboard, Web Share & download fallbacks
│   ├── engine/
│   │   └── calculations.ts       # Centralized percentage, grade, dense-rank & summary engine
│   ├── db/
│   │   ├── database.ts           # IndexedDB engine + localStorage fallback + atomic restore
│   │   └── sampleData.ts         # Optional sample class/report (loaded only on request)
│   ├── reports/
│   │   ├── textReport.ts         # Plain-text WhatsApp-ready report generator
│   │   ├── pdfReport.ts          # Offline A4 PDF report generator (jsPDF)
│   │   ├── htmlReport.ts         # Standalone printable offline HTML report generator
│   │   └── imageReport.ts        # High-resolution HTML5 Canvas PNG report generator
│   ├── context/
│   │   └── AppContext.tsx        # State, CRUD mutations, hash-safe back-button navigation
│   ├── components/               # Reusable UI (BrandMark, SplashScreen, ConfirmModal, etc.)
│   └── screens/                  # Dashboard, Classes, Students, Teachers, Subjects,
│                                 # TestSetup, MarksEntry, ReportViewer, History, Settings, About
└── dist/
    └── index.html                # Self-contained offline single-file build (after npm run build)
```

---

## Building the Standalone Offline Bundle

```bash
npm install
npm run build
```

This creates `dist/index.html` with all HTML, CSS, JavaScript, icons, and `jsPDF` bundled inside a single offline file.

---

## Importing into WebToApp & Converting to an Android APK

1. **Create the ZIP for WebToApp:**
   - Open the `dist/` folder after running `npm run build`.
   - Compress `index.html` directly at the root of a ZIP file named `TestPro.zip` (ensure `index.html` is at the top level of the ZIP, not nested inside an extra `dist/` subfolder).
2. **Import in WebToApp (or Android Studio WebView):**
   - Open your **WebToApp / Website-to-APK** tool and select **Local HTML / ZIP Project** mode.
   - Upload/select `TestPro.zip` and set the entry file to `index.html`.
   - Set **App Name** to `TestPro` (or `TestPro — Test & Marks Report`).
   - Recommended WebView settings in your APK builder:
     - **JavaScript:** Enabled (`setJavaScriptEnabled(true)`)
     - **DOM Storage & Database (IndexedDB):** Enabled (`setDomStorageEnabled(true)`)
     - **File Access / Local Assets:** Enabled (or serve via `WebViewAssetLoader` on `https://appassets.androidplatform.net/` for best Blob download & Share API compatibility)
     - **Downloads / File Chooser:** Enabled (allows saving `.txt`, `.pdf`, `.html`, `.png`, `.json` files and picking `.json` backups)
     - **Hardware Back Button:** Navigate back in WebView history before exiting
     - **Screen Orientation:** Portrait or Auto
3. **Build & Install APK:**
   - Export/build the signed APK, install it on an Android phone, enable Airplane Mode to verify 100% offline launch and storage persistence, and test exporting reports.

---

## Known Android WebView Limitations

- **Blob Downloads on Basic WebView Wrappers:** Some minimal `file://` WebView converters do not implement Android's `DownloadListener` for `blob:` URLs. TestPro includes a Data URL download fallback and manual text/JSON copy modals. For reliable PDF/PNG file downloads and native Web Share on Android, enable the converter's Download Manager / Blob support or use Android Studio with `WebViewAssetLoader`.
- **Native Web Share API:** `navigator.share()` and file sharing (`navigator.canShare({ files })`) depend on the device's Android System WebView version and secure context. When unavailable, TestPro honestly reports that native sharing is unsupported and directs users to **Copy Report** or **Download**.
- **Very Large Single-Image PNG Reports:** Mid-range Android devices limit maximum HTML5 Canvas height (typically 8192px–16384px). TestPro dynamically scales canvas resolution (`2x` → `1.5x` → `1x`) and switches to compact row spacing above 90 students so rows are not cut off; for classes of 150+ students, **PDF** or **HTML** format is recommended for printing.
- **Uninstalling the APK:** Because data lives strictly offline on the device (IndexedDB), uninstalling the APK or clearing app storage deletes local data. Use **Settings → Backup & Restore → Export Backup** regularly.
