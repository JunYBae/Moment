<p align="center">
  <a href="README.md">한국어</a> · <a href="README.en.md">English</a> · <strong>日本語</strong>
</p>

<p align="center">
  <img src="public/moment.png" alt="Moment" width="144">
</p>
<h1 align="center">Moment</h1>
<p align="center">タスクを予定に変えて、その日のノートとつなぐ Windows アプリ</p>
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

## 目次

[はじめに](#はじめに) · [ホームとカレンダー](#ホームとカレンダー) · [通知](#通知) · [Outlook Classic 連携](#outlook-classic-連携) · [ノートとデータベース](#ノートとデータベース) · [ウィジェットとバックアップ](#ウィジェットとバックアップ) · [開発とビルド](#開発とビルド) · [ドキュメントとライセンス](#ドキュメントとライセンス)

![今日のタスク、今後の予定、過去53週間の活動記録](docs/images/readme/dashboard.jpg)

_画面は開発版 1.3.1 のサンドテーマとサンプルデータを使用しています。ダウンロード版は v1.3.0 です。_

## はじめに

Moment 1.3.0 は韓国語・英語・日本語の表示、Outlook Classic との連携、予定の自動分類に対応しています。画面例とリンク先のガイドの多くは韓国語です。

### [Moment 1.3.0 をダウンロード（Windows x64）](https://github.com/JunYBae/Moment/releases/tag/v1.3.0)

| 利用方法 | ダウンロードするファイル |
| --- | --- |
| PC にインストール | [`Moment-Setup-1.3.0-x64.exe`](https://github.com/JunYBae/Moment/releases/download/v1.3.0/Moment-Setup-1.3.0-x64.exe) |
| インストールせずに起動 | [`Moment-Windows-1.3.0-x64.zip`](https://github.com/JunYBae/Moment/releases/download/v1.3.0/Moment-Windows-1.3.0-x64.zip) |

更新前に設定から全体バックアップを作成し、タスクトレイからアプリを終了してください。ZIP 版は新しいフォルダーにすべて展開し、`Moment/Moment.exe` を実行します。初回起動時に既存の SQLite v2 データをバックアップし、v3 に移行します。同じ Windows アカウントでは、インストール版とポータブル版でデータを共有します。

### [コード署名の方針](CODE_SIGNING.md)

1.3.0 のインストール版とポータブル版はどちらも**未署名**で、自動更新には対応していません。[リリースノート](docs/releases/release-1.3.0.md)に従い、ダウンロードしたファイルの SHA-256 を同じビルドの公開値と照合してください。[プライバシー](PRIVACY.md) · [セキュリティ上の問題を報告](SECURITY.md)

1. **Ctrl+Alt+M** を押してタスクを入力し、Enter を押します。
2. **カレンダー → TODO** でタスクを時間枠にドラッグします。月表示の日付欄にドロップすると終日予定になります。
3. **ホーム**で今日のタスクを完了にしたり、次の予定を開いて編集したりできます。

**開発版 1.3.1** では、TODO の下部にある[完了したタスク](docs/images/todo-history.png)を開いてチェックを外すと、タスクが未完了の一覧に戻ります。 「今日」または「TODO」の項目を[右クリック](docs/images/task-menu.png)すると、編集・削除メニューが開きます。

### Windows サインイン時に自動起動

**1.3.0 から利用できます。** インストール版でも ZIP 版でも、**設定 → すべて → Windowsサインイン時に自動起動** をオンにすると、次回のサインイン時に Moment が開きます。初期設定はオフです。ZIP 版のフォルダーを移動した場合は、移動先で再度オンにしてください。[設定画面と手順](docs/guides/planner-guide.md#자동-실행)

## ホームとカレンダー

ホームでは、今日のタスクと期限、今後30日間の予定、今週の進捗、最近開いたページを確認できます。複数日にわたる終日予定を完了すると、開始日から終了日までのすべての日が活動記録に反映されます。**設定 → UI → アクセントカラー** で[ホーム上部の円と周囲の光の色](docs/guides/planner-guide.md#홈-강조색-변경)を変更できます。

![今日を枠で囲み、優先度を旗で示す平日の時間割](docs/images/readme/workweek.png)

平日・週・月表示では、[終日予定のバーの両端](docs/guides/planner-guide.md#종일-일정-기간-조절)をドラッグして開始日と終了日を変更できます。中央をドラッグすると、期間を保ったまま移動できます。

カレンダーでは日・平日・週・[月](docs/images/month.jpg)の表示を切り替えられます。今日の日付は枠で囲まれます。ホームとカレンダーでは、優先度が **高** の場合は赤い旗、**低** の場合は青い三角旗が付きます。**中** または未設定の場合は旗が付きません。

カテゴリーごとに色とアイコンを設定できます。左側のカテゴリー一覧にマウスポインターを合わせ、ホイールでスクロールします。**Ctrl+Shift+F** で予定、TODO、ページ名、プロパティの値をまとめて検索できます。本文を検索するには、ノートで **Ctrl+K** を押します。

[予定の使い方](docs/guides/planner-guide.md) · [ライトテーマ](docs/images/light.jpg) · [カテゴリーの編集](docs/images/categories.jpg)

### 通知

時刻を設定した予定は、開始前と開始時に通知を受け取れます。**設定 → 通知 → 通知テスト** で表示位置と音を確認できます。テーマやアクセントカラーの変更は、表示中の通知にもすぐに反映されます。

| 開始前 | 開始時 |
| --- | --- |
| ![開始10分前の通知](docs/images/readme/reminder.png) | ![予定開始の通知](docs/images/readme/reminder-started.png) |

メインウィンドウを閉じても、タスクトレイで Moment が動作していれば通知が届きます。完全に終了するにはトレイのメニューから **終了** を選びます。[再通知とポップアップの設定](docs/guides/planner-guide.md#일정-알림)

## Outlook Classic 連携

Windows 版の **設定 → 実験室 → Outlook Classicと連携** を選ぶと、Outlook Classic の既定の予定表を読み取り専用で参照します。対象は**今日を含む前後15日間の計31日間**です。キャンセルされた会議は除外されます。

- **Outlook** で件名、場所、日付、時刻、繰り返しの設定を変更したり、予定を削除したりします。繰り返し予定のうち1回だけを削除またはキャンセルすると、次の同期でその回だけが消えます。
- **Moment** では、取り込んだ予定のうち、自動分類されなかった予定には既定のカテゴリー（初期名は「未分類」）が適用されます。繰り返し予定のカテゴリーとメモは全体で共有し、完了状態は各回ごとに記録します。
- 初期設定では、起動時、日付が変わったとき、および5分ごとに同期します。変更をすぐに確認するには、[実験室](docs/images/outlook.jpg)で **今すぐ同期** を選び、前回の同期時刻を確認してください。

[連携の手順とトラブルシューティング](docs/guides/planner-guide.md#outlook-일정) · [バックアップの対象外となるデータ](docs/guides/media-guide.md#다른-pc로-이전하기)

## ノートとデータベース

[削除の確認画面](docs/guides/notion.md#페이지-만들기)には、ページ名と一緒に削除されるサブページの数が表示されます。Esc でキャンセルできます。

サイドバーでサブページを「ページ」の見出しにドラッグすると最上位に移動します。別のページの中央にドロップすると、そのページの下に移動します。[ページの移動と並べ替え](docs/guides/notion.md#페이지-이동)

起動時にはページ一覧を読み込み、ページを開くときにその本文を読み込みます。長いサイドバーでは表示範囲とその周辺の項目だけを描画します。**Ctrl+K** で[まだ開いていないページの本文も検索](docs/guides/notion.md#페이지-열기와-검색)できます。

[文字色](docs/guides/notion.md#페이지-만들기)の明るさはテーマに合わせて変わります。ページ名の横にあるアイコンをクリックすると、[ページごとに絵文字を設定](docs/guides/notion.md#페이지-아이콘)できます。

- 本文に `./データベース` と入力し、Enter を押すと、[子データベース](docs/guides/notion.md#데이터베이스)が作成されます。**プロパティ管理** で列を追加・削除できます。
- [コールアウト](docs/images/notion-callout.png)の先頭行で `###` の後にスペースを入力すると見出しになります。`/` で表やチェックリストを追加できます。画像の貼り付けやサイズ変更もできます。
- [チェックリストを TODO に送る](docs/guides/notion.md#체크리스트를-일정과-연결하기)には、項目にマウスポインターを合わせます。複数の項目を選ぶには、下部の **チェックリストを取り込む** を使います。リンクしたタスクとチェック項目の完了状態は連動します。

| サブページとチェックリスト | ステータス別のボード |
| --- | --- |
| ![ノートの編集画面](docs/images/readme/notion-editor.jpg) | ![データベース](docs/images/readme/notion-board.jpg) |

`/toc` で目次を挿入すると、レベル1～3の見出しに移動できます。[ページオプション（…）](docs/images/note-options.png)を開くと、目次の手前にメニューが表示され、ページの移動や書き出しができます。データベースの表示や Markdown への書き出しについては[ノートの使い方](docs/guides/notion.md)をご覧ください。

## ショートカット

[グループ](docs/images/readme/shortcuts.png)の末尾にある点線の **＋** からフォルダー、ウェブサイト、ファイルを登録できます。星を押すと上部に固定されます。アプリまたはウィジェットでお気に入りをドラッグすると、元のグループの並びを保ったまま、両方に同じ順序が反映されます。アイコンの列の末尾にある[点線の＋](docs/images/shortcut-editor.png)から、5MB 以下の PNG・JPEG・WebP 画像を添付できます。元の画像を移動してもアイコンは残ります。バックアップにはパス、設定、変換後のアイコンが含まれます。リンク先のファイルは別途移動してください。

## ウィジェットとバックアップ

ウィジェットのカレンダー上部の絵と色は、表示中の月に合わせて変わります。テーマやアクセントカラーを変更しても、季節ごとの色は維持されます。

<p align="center"><img src="docs/images/readme/widget-month-dots.png" width="540" alt="デスクトップウィジェットの月表示"></p>

[カテゴリー管理の目のアイコン](docs/images/category-visibility.png)で、カレンダー・今日・TODO・ウィジェットから該当する予定を非表示にできます。左側の一覧ではカテゴリーがグレーで表示され、通知は引き続き届きます。

**設定 → 自動分類** をオンにすると、予定、TODO、Outlook の予定に最初に一致したルールのカテゴリーが適用されます。手動で選択したカテゴリーは維持されます。再びルールを適用するには、カテゴリーメニューで輝きのアイコンが付いた[自動分類](docs/images/category-auto-picker.png)を選んで保存します。カテゴリー管理でルールを編集し、既存の予定に適用する前に変更件数を確認できます。 ルールをドラッグすると、[移動先と新しい優先順位](docs/images/category-rule-order.png)を確認できます。

カテゴリー管理でも自動分類のオン・オフを切り替えられます。変更を保存するとアプリ全体に反映されます。 ルールを保存または有効にした後、[プレビュー](docs/images/category-rule-offer.png)で既存の予定の変更件数を確認できます。**後で**を選ぶと既存の予定は変更されません。

[設定画面](docs/images/settings.jpg)の左側には、**すべて**、**言語**、**UI**、**ウィジェット**、**通知**、**自動分類**、**バックアップと復元**、**実験室** があります。タブにフォーカスがあるときは ↑・↓ で移動し、Home・End で最初と最後のタブに移動できます。

初期設定の韓国語から日本語に切り替えるには、**설정 → 언어 → 日本語** を選びます。[すべて、または言語](docs/guides/planner-guide.md#표시-언어)で 한국어、English、日本語を選択できます。再起動後も選択した言語が維持されます。韓国の祝日は韓国語のときだけ表示されます。[日本語の設定画面](docs/images/language-ja.png)

期限のある項目があると、ウィジェットの見出しが「今日の予定・期限」に変わります。[今日が期限のタスクと期限を過ぎた未完了のタスク](docs/guides/planner-guide.md#위젯에서-마감-확인하기)は一覧の上部で確認し、その場で完了にできます。

[ウィジェットのツールバー](docs/images/widget-header-en.png)の切り替えアイコンでカレンダーとリストを切り替えます。月表示では標準で予定を[点](docs/images/readme/widget-month-dots.png)で表示します。**設定 → ウィジェット** でタイトル表示に変更できます。カレンダーでは[平日](docs/images/widget-workweek.png)・[週](docs/images/widget-week.png)・[月](docs/images/widget-month.png)を選べます。左側で日付を選ぶと、右側にその日の予定が表示されます。平日と週では時間割も確認できます。

下部の **予定・タスクを追加** を押すと、[ウィジェット横の入力画面](docs/images/widget-editor.png)で時刻を指定した予定、終日予定、日付のない TODO を登録できます。予定を右クリックすると **編集** または **削除** を選べます。メインウィンドウを開かずに[削除の対象を確認](docs/images/widget-notice.png)できます。[確認画面と警告の一覧](docs/images/README.md#확인-및-경고창)

左側の設定ボタンの上にある **ウィジェット** をオンにするか、タスクトレイから **ウィジェットを表示** を選びます。上部のバーで最前面への固定、不透明度の調整、折りたたみと展開ができます。画面下端では[カレンダーが上向きに開く](docs/images/widget-upward.png)ため、同じ位置で折りたためます。インストール版では **Ctrl+Alt+W** で表示と非表示を切り替えられます。

予定、ページ、設定、添付ファイルの原本は PC に保存されます。別の PC に移すには、**設定 → バックアップと復元** で `.moment` ファイルを作成します。復元すると移行先のデータが置き換わり、バックアップ時の表示言語が適用されます。言語設定のない旧形式のバックアップは韓国語で開きます。現在のデータを残すには、[復元前の確認画面](docs/images/backup-keep.png)で **バックアップを保存** を選んでください。[バックアップと復元の手順](docs/guides/media-guide.md)

> **Outlook 関連のデータはバックアップに含まれません。** 連携の解除または全体バックアップの復元により、Outlook の予定に対して Moment で記録したメモ、設定、完了状態は削除されます。再連携で取り込めるのは Outlook の元の予定だけです。

## 開発とビルド

Node.js 24 と npm をインストールし、プロジェクトのルートで以下を実行します。[テスト](tests)は `src/` と同じディレクトリ構成です。[テストの実行方法](docs/development/testing.md)と[ノートの読み込み速度の測定結果](docs/development/testing.md#노트-로딩-측정)も参照してください。

```powershell
npm ci
npm run dev
```

| コマンド | 内容 |
| --- | --- |
| `npm test` | Node のテストと [Electron の画面テスト](docs/development/testing.md#화면-변경)を実行 |
| `npm run test:unit` | Electron を起動せずにロジック、SQLite、Windows 上の模擬 Outlook 連携を検証 |
| `npm run test:electron` | サンプルデータで横断検索、ノート、ウィジェット、Outlook 連携を検証 |
| `npm audit` | 開発用ツールを含む依存関係のセキュリティ警告を確認 |
| `npm run build` | Vite で画面を `dist/` にビルド。既存の `win-unpacked` は更新されません。 |
| `npm start` | 最後にビルドした画面を Electron で起動 |
| `npm run dist:win` | インストーラーと `release/build/win-unpacked/Moment.exe` を作成。[自動起動の確認](docs/releases/releasing.md#자동-실행-확인) |
| `pwsh -File scripts/stage-release.ps1` | インストーラー、ポータブル版 ZIP、SHA-256 一覧、リリースノートをバージョン別に整理 |

開発時の実行とローカルビルドのプレビューでは **Moment Dev** プロファイルを共有します。インストール版と同時に起動できます。開発版のクイック入力は **Ctrl+Alt+Shift+M** です。開発版がすでにタスクトレイで動作している場合は、終了してから再起動してください。

[Dependabot](.github/dependabot.yml) は毎週月曜日の午前9時（韓国時間）に npm パッケージと GitHub Actions の更新を確認します。更新 PR は [Windows CI](.github/workflows/ci.yml) の結果を確認してからマージします。

## ドキュメントとライセンス

[ドキュメント一覧](docs/README.md) · [プロジェクト構成](AGENTS.md#구조) · [機能別コード一覧](docs/development/README.md) · [リリース手順](docs/releases/releasing.md) · [1.3.0 リリースノート](docs/releases/release-1.3.0.md)

[変更履歴](CHANGELOG.md) · [コントリビューション](CONTRIBUTING.md) · [サードパーティーに関する表記](THIRD_PARTY_NOTICES.md)

アプリのコードには [ISC ライセンス](LICENSE)が適用されます。エディターについては [BlockNote の表記](public/blocknote-notice.txt)を参照してください。依存関係のバージョン範囲は [package.json](package.json)、実際のインストールバージョンは [package-lock.json](package-lock.json) で確認できます。
