<p align="center">
  <a href="README.md">한국어</a> · <strong>English</strong> · <a href="README.ja.md">日本語</a>
</p>

<p align="center">
  <img src="public/moment.png" alt="Moment" width="144">
</p>
<h1 align="center">Moment</h1>
<p align="center">A Windows app for scheduling tasks and linking them to your notes.</p>
<p align="center">
  <a href="https://github.com/JunYBae/Moment/releases/tag/v1.3.0"><img alt="Moment 1.3.0" src="https://img.shields.io/badge/release-1.3.0-78639f"></a>
  <a href="LICENSE"><img alt="ISC" src="https://img.shields.io/badge/License-ISC-655596"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-0078D4">
  <a href=".github/workflows/ci.yml"><img alt="Windows CI" src="https://img.shields.io/badge/CI-PR%20%2B%20main-49628d"></a>
</p>
<p align="center">
  <img alt="Electron 45" src="https://img.shields.io/badge/Electron-45-27374D?logo=electron">
  <img alt="React 19" src="https://img.shields.io/badge/React-19-24354A?logo=react">
  <img alt="BlockNote" src="https://img.shields.io/badge/BlockNote-0.58-7460AC">
  <img alt="Mantine" src="https://img.shields.io/badge/Mantine-9-1971C2">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-8-6648C4?logo=vite">
</p>

## Contents

[Getting started](#getting-started) · [Home and calendar](#home-and-calendar) · [Reminders](#reminders) · [Outlook Classic](#outlook-classic) · [Notes and databases](#notes-and-databases) · [Widget and backups](#widget-and-backups) · [Development and builds](#development-and-builds) · [Documentation and license](#documentation-and-license)

![Today’s tasks, upcoming events and 53 weeks of activity](docs/images/readme/dashboard.jpg)

_Screenshots show the 1.3.1 development build in the Sand theme with sample data. Downloads are for v1.3.0._

## Getting started

Moment 1.3.0 supports Korean, English and Japanese, Outlook Classic integration and automatic categorization. Most screenshots and linked guides are in Korean.

### [Download Moment 1.3.0 for Windows x64](https://github.com/JunYBae/Moment/releases/tag/v1.3.0)

| How to run Moment | Release file |
| --- | --- |
| Install on this PC | [`Moment-Setup-1.3.0-x64.exe`](https://github.com/JunYBae/Moment/releases/download/v1.3.0/Moment-Setup-1.3.0-x64.exe) |
| Run without installing | [`Moment-Windows-1.3.0-x64.zip`](https://github.com/JunYBae/Moment/releases/download/v1.3.0/Moment-Windows-1.3.0-x64.zip) |

Before upgrading, make a full backup in Settings and quit Moment from the system tray. Extract the entire ZIP into a new folder and run `Moment/Moment.exe`. On first launch, Moment backs up existing SQLite v2 data before migrating to v3. Both editions share data under the same Windows account.

### [Code signing policy](CODE_SIGNING.md)

The installer and portable edition of 1.3.0 are **unsigned**. Updates are manual. Follow the [release instructions](docs/releases/release-1.3.0.md) to verify the SHA-256 checksum for your build. [Privacy](PRIVACY.md) · [Report a security issue](SECURITY.md)

1. Press **Ctrl+Alt+M**, type a task and press Enter.
2. In **Calendar → TODO**, drag the task onto a time slot. Drop it on a date in Month view to create an all-day event.
3. In **Home**, check off a task or open your next event to edit it.

In the **1.3.1 development build**, open [Completed tasks](docs/images/todo-history.png) at the bottom of TODO and clear a checkbox to return a task to the active list. [Right-click](docs/images/task-menu.png) an item in Today or TODO to edit or delete it.

### Start Moment at sign-in

**Available in 1.3.0.** In either edition, turn on **Settings → All → Start Moment at sign-in** to open Moment the next time you sign in to Windows. This is off by default. If you move the portable folder, enable it again from the new location. [Setup guide](docs/guides/planner-guide.md#자동-실행)

## Home and calendar

Home shows today’s tasks and deadlines, events for the next 30 days, weekly progress and recent pages. Completing a multi-day all-day event marks every day it covers on the activity chart. Change the [circle and glow at the top of Home](docs/guides/planner-guide.md#홈-강조색-변경) in **Settings → UI → Accent color**.

![Workweek view with today outlined and flags for task priority](docs/images/readme/workweek.png)

In Workweek, Week and Month views, drag [either end of an all-day event](docs/guides/planner-guide.md#종일-일정-기간-조절) to change its start or end date. Drag the middle to move it without changing its duration.

Calendar also offers a Day view. Today has a rectangular outline in the calendar, including [Month view](docs/images/month.jpg). Home and Calendar show a red flag for **High** priority and a blue pennant for **Low**. **Normal** and unspecified priorities have no flag.

Give each category a color and icon. Use the mouse wheel over the category list on the left to scroll. **Ctrl+Shift+F** searches events, tasks, page titles and property values. To search the text inside pages, use **Ctrl+K** in Notes.

[Planner guide](docs/guides/planner-guide.md) · [Light theme](docs/images/light.jpg) · [Edit categories](docs/images/categories.jpg)

### Reminders

For timed events, you can receive reminders before the event and when it starts. Use **Settings → Reminders → Test reminder** to check the sound and position. Theme and accent changes apply to open reminders immediately.

| Before an event | At the start |
| --- | --- |
| ![Ten minutes before the event](docs/images/readme/reminder.png) | ![The event has started](docs/images/readme/reminder-started.png) |

Reminders still appear when the main window is closed if Moment is running in the system tray. Choose **Quit** from the tray menu to exit completely. [Snooze and pop-up settings](docs/guides/planner-guide.md#일정-알림)

## Outlook Classic

Select **Settings → Labs → Connect Outlook Classic** to give Moment read-only access to your default Outlook Classic calendar on Windows. Moment reads **31 days, including today and 15 days on either side**. It skips canceled meetings.

- In **Outlook**, edit the title, location, dates, times and recurrence rules, or delete an event. If you cancel or delete a single occurrence, only that occurrence disappears after the next sync.
- In **Moment**, imported events that aren’t automatically categorized use the existing default category, initially called **Unassigned**. A series shares its category and notes. Each occurrence has its own completion status.
- By default, Moment syncs at startup, when the date changes and every five minutes. Select **Sync now** in [Labs](docs/images/outlook.jpg) and check the last sync time to see recent changes.

[Setup and troubleshooting](docs/guides/planner-guide.md#outlook-일정) · [Backup exclusions](docs/guides/media-guide.md#다른-pc로-이전하기)

## Notes and databases

The [delete confirmation](docs/guides/notion.md#페이지-만들기) shows the page title and the number of subpages that will also be deleted. Press Esc to cancel.

Drag a subpage onto the page list heading in the sidebar to move it to the top level. Drop it in the center of another page to make it a child of that page. See [moving and reordering pages](docs/guides/notion.md#페이지-이동).

Moment loads the page list at startup and fetches each page’s content when you open it. Long sidebars render only the visible rows and nearby items. **Ctrl+K** can [search inside unopened pages](docs/guides/notion.md#페이지-열기와-검색).

[Text colors](docs/guides/notion.md#페이지-만들기) adjust to the theme. Click the icon beside a page title to [choose an emoji](docs/guides/notion.md#페이지-아이콘).

- Type `./database` and press Enter to create a [child database](docs/guides/notion.md#데이터베이스). Use **Manage properties** to add or remove columns.
- On the first line of a [callout](docs/images/notion-callout.png), type `###` followed by a space for a heading, or use `/` to insert a table or checklist. You can also paste and resize images.
- To [send checklist items to TODO](docs/guides/notion.md#체크리스트를-일정과-연결하기), hover over one item or use **Import checklist** at the bottom to select several. Linked Moment tasks and checklist items share their completion status.

| Subpages and checklists | Board grouped by status |
| --- | --- |
| ![Note editor](docs/images/readme/notion-editor.jpg) | ![Database](docs/images/readme/notion-board.jpg) |

Use `/toc` to insert a table of contents for heading levels 1–3. Open [Page options (…)](docs/images/note-options.png) to move or export a page. The menu appears above the floating outline. See the [Notes guide](docs/guides/notion.md) for database views and Markdown export.

## Shortcuts

Use the dashed **+** card at the end of each [group](docs/images/readme/shortcuts.png) to add a folder, website or file. Star a shortcut to pin it at the top. Drag favorites in either the app or the widget to reorder them in both places without changing their original groups. Use the [dashed +](docs/images/shortcut-editor.png) at the end of the icon row to attach a PNG, JPEG or WebP image up to 5 MB. Moving the original image leaves the icon intact. Backups include paths, settings and converted icons. Transfer linked files separately.

## Widget and backups

The artwork and colors at the top of the widget calendar follow the displayed month and stay independent of the theme and accent color.

<p align="center"><img src="docs/images/readme/widget-month-dots.png" width="540" alt="Desktop widget in Month view"></p>

Use the [eye icon in category management](docs/images/category-visibility.png) to hide a category’s items in Calendar, Today, TODO and the widget. The category stays visible in gray in the sidebar. Reminders stay on.

Enable **Settings → Auto-sort** to categorize events, tasks and Outlook events using the first matching rule. Categories you choose manually are preserved. To apply the rules again, select [Auto-sort](docs/images/category-auto-picker.png) next to the sparkle icon in the category menu and save. Edit rules in category management and review the number of changes before applying them to existing items. Drag a rule to [preview its new position and priority](docs/images/category-rule-order.png).

You can also turn auto-sorting on or off in category management. Save your changes to update the app-wide setting. After saving or enabling a rule, select [Preview](docs/images/category-rule-offer.png) to review changes to existing items or **Later** to keep them as they are.

The [Settings window](docs/images/settings.jpg) has eight tabs. **All**, **Language**, **UI**, **Widget**, **Reminders**, **Auto-sort**, **Backup & restore** and **Labs** are available in the left panel. With a tab focused, use ↑ and ↓ to move between tabs or Home and End to jump to the first or last tab.

To switch from the Korean default, select **설정 → 언어 → English**. You can select 한국어, English or 日本語 in [All or Language](docs/guides/planner-guide.md#표시-언어). Moment remembers the language after restart. Korean public holidays appear only in Korean. [English settings](docs/images/language-en.png)

If there are deadlines, the widget heading changes to **Today’s events · Deadlines**. [Tasks due today and overdue tasks](docs/guides/planner-guide.md#위젯에서-마감-확인하기) appear at the top. You can mark them complete there.

Use the view switch in the [widget toolbar](docs/images/widget-header-en.png) to switch between calendar and list views. Month view shows [dots](docs/images/readme/widget-month-dots.png) by default. Choose **Settings → Widget** to show titles instead. The calendar offers [Workweek](docs/images/widget-workweek.png), [Week](docs/images/widget-week.png) and [Month](docs/images/widget-month.png) views. Select a date on the left to see its events on the right. Workweek and Week show a timeline.

Select **Add event or task** at the bottom to create a timed event, all-day event or undated task in a [pop-up beside the widget](docs/images/widget-editor.png). Right-click an event to **Edit** or **Delete** it. The [confirmation](docs/images/widget-notice.png) lets you check what will be deleted directly in the widget. [Dialogs and warnings](docs/images/README.md#확인-및-경고창)

Turn on **Widget** above Settings in the sidebar or choose **Show widget** from the tray menu. Use the header to keep the widget on top, change opacity, expand or collapse it. Near the bottom of the screen, [the calendar opens upward](docs/images/widget-upward.png) so the header stays in place. In the installed app, **Ctrl+Alt+W** shows or hides the widget.

Moment stores events, pages, settings and original attachments on your PC. To move them to another PC, create a `.moment` file in **Settings → Backup & restore**. Restoring replaces the destination’s current data and applies the saved language. Older backups without a language setting default to Korean. Choose **Save backup** in the [confirmation dialog](docs/images/backup-keep.png) to keep a copy of your current data. [Backup and restore guide](docs/guides/media-guide.md)

> **Backups exclude all Outlook data.** Disconnecting Outlook or restoring a full backup deletes local Outlook event notes, settings and completion records. Reconnecting imports only the original Outlook events.

## Development and builds

Install Node.js 24 and npm, then run these commands in the project root. [Tests](tests) mirror the structure of `src/`. See [running tests](docs/development/testing.md) and [note loading benchmarks](docs/development/testing.md#노트-로딩-측정).

```powershell
npm ci
npm run dev
```

| Command | Result |
| --- | --- |
| `npm test` | Run Node tests and [Electron UI tests](docs/development/testing.md#화면-변경) |
| `npm run test:unit` | Test logic, SQLite and simulated Outlook queries on Windows without launching Electron |
| `npm run test:electron` | Test search, notes, the widget and Outlook integration with sample data |
| `npm audit` | Check dependencies, including development tools, for security advisories |
| `npm run build` | Build the Vite UI in `dist/`. Existing `win-unpacked` files stay unchanged. |
| `npm start` | Open the last UI build in Electron |
| `npm run dist:win` | Create the installer and `release/build/win-unpacked/Moment.exe`. [Check startup](docs/releases/releasing.md#자동-실행-확인) |
| `pwsh -File scripts/stage-release.ps1` | Stage the installer, portable ZIP, SHA-256 checksums and release notes by version |

Development and local build previews share the **Moment Dev** profile. You can run it alongside the installed app. Use **Ctrl+Alt+Shift+M** for quick entry in development. Quit any other development instance from the tray before restarting.

[Dependabot](.github/dependabot.yml) checks npm packages and GitHub Actions every Monday at 9 a.m. Korea time. Review [Windows CI](.github/workflows/ci.yml) before merging dependency updates.

## Documentation and license

[Documentation](docs/README.md) · [Project structure](AGENTS.md#구조) · [Code map](docs/development/README.md) · [Release process](docs/releases/releasing.md) · [1.3.0 release notes](docs/releases/release-1.3.0.md)

[Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md) · [Third-party notices](THIRD_PARTY_NOTICES.md)

Moment is licensed under the [ISC license](LICENSE). See the [BlockNote notice](public/blocknote-notice.txt) for the editor. [package.json](package.json) lists dependency ranges and [package-lock.json](package-lock.json) records installed versions.
