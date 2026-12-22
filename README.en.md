<p align="center">
  <img src="public/moment.png" width="112" alt="Moment">
</p>
<h1 align="center">Moment</h1>
<p align="center">
  <strong>Turn tasks into plans and connect them to your notes.</strong><br>
  A Windows app that keeps your schedule and notes on your PC, with no account or cloud sync required.
</p>
<p align="center">
  <a href="https://github.com/JunYBae/Moment/releases/tag/v1.3.1"><img alt="Release 1.3.1" src="https://img.shields.io/badge/Release-1.3.1-B47C55"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-607C87">
  <a href="https://github.com/JunYBae/Moment/actions/workflows/ci.yml"><img alt="Windows CI" src="https://github.com/JunYBae/Moment/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="License ISC" src="https://img.shields.io/badge/License-ISC-827064"></a>
</p>
<p align="center">
  <a href="https://github.com/JunYBae/Moment/releases/download/v1.3.1/Moment-Setup-1.3.1-x64.exe"><strong>Download installer</strong></a>　·　
  <a href="https://github.com/JunYBae/Moment/releases/download/v1.3.1/Moment-Windows-1.3.1-x64.zip"><strong>Download portable ZIP</strong></a>
  <br><a href="CODE_SIGNING.md">Code signing policy</a>
</p>
<p align="center"><a href="README.md">한국어</a> · <strong>English</strong> · <a href="README.ja.md">日本語</a></p>

![Today's tasks, upcoming events, recent notes and activity](docs/images/readme/dashboard.jpg)

<p align="center"><em>Moment 1.3.1 · Sand theme · Sample data</em><br><a href="#whats-new">What's new in 1.3.1</a></p>

<p align="center">
  <a href="#where-is-my-data-stored">Storage &amp; privacy</a> · <a href="#getting-started">Get started</a> · <a href="#home-and-calendar">Calendar</a> · <a href="#notes-and-databases">Notes</a> · <a href="#desktop-widget">Widget</a> · <a href="#development-and-builds">Development</a>
</p>

## Where is my data stored?

Events, tasks, notes and attachments are stored in **`%APPDATA%\moment` under your Windows account**. Moment does not send these records to its own servers.

| 💻 Local storage | 📝 Offline editing | 🔑 No sign-up |
| :--- | :--- | :--- |
| The installer and portable editions share your data. | View and edit events and meeting notes offline. | Start without a Moment account or cloud connection. |

> [!IMPORTANT]
> **Before using Moment on a work PC**<br>
> Both editions of v1.3.1 are unsigned. Check your organization's policies on running unsigned software and storing work data locally.

<details>
<summary><strong>For IT and security teams</strong> · Network activity, Outlook, backups and removal</summary>

| Area | What to check |
| --- | --- |
| Network | Moment does not use its own analytics servers or check for updates automatically. Opening links or loading external content can send requests to third parties. |
| Outlook Classic | When enabled, Moment reads your default calendar using PowerShell and local COM APIs. It skips attendee lists and event bodies. Outlook connects to its servers according to your account settings. |
| Screen sharing | Check reminders and widgets before sharing your screen. They can show event titles and times. |
| Backups | Full backups include original attachments. Store them in an approved location. Outlook events and their local notes are excluded. |
| Removal | Local data and separate backups may remain after uninstalling Moment. |

[Privacy](PRIVACY.md) · [Verify SHA-256](docs/releases/release-1.3.1.md) · [Report a security issue](SECURITY.md)

</details>

## Getting started

| 01　Capture a task | 02　Schedule it | 03　Mark it done |
| --- | --- | --- |
| Press <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>M</kbd> and type **Prepare for weekly meeting**. | Drag the task from **TODO** to a time slot in the calendar. | Check it off on **Home** when you're done. |

<details>
<summary>First install, updates and moving to a new PC</summary>

- **Portable ZIP** — Extract the entire archive to a new folder and run `Moment/Moment.exe`. Copying the ZIP or app folder alone won't transfer your records.
- **Before updating**, create a full backup in Settings and quit Moment from the system tray. On first launch, Moment backs up existing SQLite v2 data and migrates it to v3. Updates are manual.
- **Moving to a new PC** — Export a `.moment` file from **Settings → Backup and restore**. Restoring replaces the current data. Restoring or disconnecting Outlook also deletes local notes, settings and completion history for linked events.

**Uninstall** — Quit Moment from the system tray. For an installed copy, go to **Windows Settings → Apps → Installed apps** and uninstall Moment. For a portable copy, delete the extracted app folder. Your local records and backups may remain.

[Backup and restore](docs/guides/media-guide.md) · [Start at Windows sign-in](docs/guides/planner-guide.md#자동-실행)

</details>

## Home and calendar

**Plan today and find time for the rest of the week.** Check upcoming events on Home and switch between day, workweek, week and month views. A square outlines today, and flags mark high and low priorities.

![Workweek view with today's date and priority flags](docs/images/readme/workweek.png)

[Schedule a TODO](docs/guides/planner-guide.md#todo를-일정으로-배치하기) · [Automatic categorization](docs/guides/planner-guide.md#자동-분류) · [Connect Outlook Classic](docs/guides/planner-guide.md#outlook-일정)

<details>
<summary><strong>Reminders</strong> · Before an event and when it starts</summary>

| Before the event | At the start |
| --- | --- |
| ![Design review reminder](docs/images/readme/reminder.png) | ![Weekly project meeting starts](docs/images/readme/reminder-started.png) |

Reminders work while Moment runs in the system tray. [Recurrence and reminders](docs/guides/planner-guide.md#반복과-알림)

</details>

## Notes and databases

**Record decisions in meeting notes and track follow-up work on a board.** Add a table of contents with the slash menu to navigate long notes. Group related material in subpages.

| Notes · Workshop plan | Database · Project board |
| :---: | :---: |
| ![Workshop note with a table of contents and callout](docs/images/readme/notion-editor.jpg) | ![Board grouped by planned, in progress and done](docs/images/readme/notion-board.jpg) |

[Notes guide](docs/guides/notion.md) · [Move pages](docs/guides/notion.md#페이지-이동)

## Desktop widget

Turn on **Widget** above Settings in the sidebar. Keep the monthly calendar or today's agenda in view while you work. Adjust opacity or pin the widget above other windows.

<table>
<tr><th width="67%">Monthly calendar</th><th width="33%">Today's agenda</th></tr>
<tr><td><img src="docs/images/readme/widget-month-dots.png" alt="Month and selected day's events"></td><td><img src="docs/images/readme/widget-list.png" alt="List widget"></td></tr>
</table>

[Widget settings and controls](docs/guides/planner-guide.md#바탕화면-위젯)

## What's new

**Moment 1.3.1** · Shortcuts, widget favorites and more control over your schedule.

- **[Shortcuts](docs/guides/planner-guide.md#바로가기)** — Organize files, folders and web links into groups. Open favorites from the widget.
- **[Calendar](docs/guides/planner-guide.md#카테고리-숨기기)** — Hide events by category and preview how many events a rule will change before applying it.
- **[TODO](docs/guides/planner-guide.md#완료된-할-일)** — Reopen completed tasks and undo a deletion within five seconds.
- **Widget** — Enjoy seasonal backgrounds and switch between dots and titles in month view.

| Shortcut groups | Widget favorites |
| :---: | :---: |
| ![Shortcuts organized by group](docs/images/readme/shortcuts.png) | ![Calendar widget with favorites on the left](docs/images/readme/widget-calendar-favorites.png) |

[Full changelog](CHANGELOG.md) · [Screenshot gallery](docs/images/README.md)

## Development and builds

**Electron** · React · BlockNote · Mantine · Vite · SQLite

Install Node.js 24 and npm, then run these commands from the repository root. The [tests](tests) mirror the `src/` directory. See [testing](docs/development/testing.md) and [note loading benchmarks](docs/development/testing.md#노트-로딩-측정).

```powershell
npm ci
npm run dev
```

<details>
<summary>Testing and release commands</summary>

| Command | Result |
| --- | --- |
| `npm test` | Run Node tests and [Electron UI tests](docs/development/testing.md#화면-변경). |
| `npm run test:unit` | Test logic, SQLite and simulated Outlook queries on Windows without launching Electron. |
| `npm run test:electron` | Test search, notes, widgets and Outlook with sample data. |
| `npm audit` | Check dependencies, including build tools, for security advisories. |
| `npm run build` | Build the Vite UI in `dist/`. Existing `win-unpacked` files stay unchanged. |
| `npm start` | Run the last built UI in Electron. |
| `npm run dist:win` | Build the installer and `release/build/win-unpacked/Moment.exe`. [Verify startup](docs/releases/releasing.md#자동-실행-확인) |
| `pwsh -File scripts/stage-release.ps1` | Stage the installer, portable ZIP, SHA-256 checksums and release notes by version. |

Development and local previews share the **Moment Dev** profile and can run alongside the installed app. Use **Ctrl+Alt+Shift+M** for Quick Add in development. Quit any previous development instance from the system tray before restarting.

[Dependabot](.github/dependabot.yml) checks npm and GitHub Actions every Monday at 09:00 KST. Review [Windows CI](.github/workflows/ci.yml) before merging updates.

</details>

## Documentation and license

[Documentation](docs/README.md) · [Project structure](AGENTS.md#구조) · [Code map](docs/development/README.md) · [Release process](docs/releases/releasing.md) · [1.3.1 release notes](docs/releases/release-1.3.1.md)

[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Open source notices](THIRD_PARTY_NOTICES.md)

Moment's code uses the [ISC license](LICENSE). See the [BlockNote notice](public/blocknote-notice.txt) for the editor and [package.json](package.json) and [package-lock.json](package-lock.json) for dependency ranges and installed versions.
