<p align="center">
  <img src="public/moment.png" width="112" alt="Moment">
</p>
<h1 align="center">Moment</h1>
<p align="center">
  <strong>タスクを予定に、予定をノートに。</strong><br>
  アカウント登録やクラウド同期をせずに、仕事の予定とノートを自分の PC に保存できる Windows アプリです。
</p>
<p align="center">
  <a href="https://github.com/JunYBae/Moment/releases/tag/v1.3.1"><img alt="Release 1.3.1" src="https://img.shields.io/badge/Release-1.3.1-B47C55"></a>
  <img alt="Windows x64" src="https://img.shields.io/badge/Windows-x64-607C87">
  <a href="https://github.com/JunYBae/Moment/actions/workflows/ci.yml"><img alt="Windows CI" src="https://github.com/JunYBae/Moment/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="License ISC" src="https://img.shields.io/badge/License-ISC-827064"></a>
</p>
<p align="center">
  <a href="https://github.com/JunYBae/Moment/releases/download/v1.3.1/Moment-Setup-1.3.1-x64.exe"><strong>インストーラー版</strong></a>　·　
  <a href="https://github.com/JunYBae/Moment/releases/download/v1.3.1/Moment-Windows-1.3.1-x64.zip"><strong>ポータブル ZIP 版</strong></a>
  <br><a href="CODE_SIGNING.md">Code signing policy</a>
</p>
<p align="center"><a href="README.md">한국어</a> · <a href="README.en.md">English</a> · <strong>日本語</strong></p>

![今日のタスク、今後の予定、最近のノートと活動履歴](docs/images/readme/dashboard.jpg)

<p align="center"><em>Moment 1.3.1 · サンドテーマ · サンプルデータ</em><br><a href="#新機能">1.3.1 の新機能</a></p>

<p align="center">
  <a href="#記録はどこに保存されますか">保存とセキュリティ</a> · <a href="#はじめに">はじめに</a> · <a href="#ホームとカレンダー">カレンダー</a> · <a href="#ノートとデータベース">ノート</a> · <a href="#デスクトップウィジェット">ウィジェット</a> · <a href="#開発とビルド">開発</a>
</p>

## 記録はどこに保存されますか？

予定、タスク、ノート、添付ファイルは **Windows ユーザーごとの `%APPDATA%\moment`** に保存されます。Moment がこれらの記録を独自のサーバーに送信することはありません。

| 💻 PC に保存 | 📝 オフラインで編集 | 🔑 登録不要 |
| :--- | :--- | :--- |
| インストール版とポータブル版で同じ記録を使えます。 | ネット接続がなくても予定や議事録を作成・閲覧できます。 | Moment のアカウントやクラウド接続は不要です。 |

> [!IMPORTANT]
> **会社の PC で使う前に**<br>
> v1.3.1 は両方とも未署名です。未署名のアプリの実行や業務データのローカル保存が社内規定で認められているか確認してください。

<details>
<summary><strong>IT・セキュリティ担当者向け</strong>　外部通信、Outlook 連携、バックアップと削除</summary>

| 項目 | 確認事項 |
| --- | --- |
| 外部通信 | 独自の分析サーバーや自動更新チェックは使用しません。リンクを開いたり外部コンテンツを読み込んだりすると、外部サイトへの通信が発生することがあります。 |
| Outlook Classic | 連携を有効にすると、PowerShell とローカル COM API で既定の予定表を読み取ります。出席者一覧と本文は取得しません。Outlook のサーバー接続はアカウント設定に従います。 |
| 画面共有 | 通知やウィジェットに予定名や時刻が表示されることがあります。共有前に確認してください。 |
| バックアップ | 完全バックアップには添付ファイルの原本も含まれます。社内で許可された場所に保管してください。Outlook の予定とそのメモは対象外です。 |
| 削除 | アンインストール後もローカルの記録と別途保存したバックアップが残る場合があります。 |

[プライバシー](PRIVACY.md) · [SHA-256 の確認](docs/releases/release-1.3.1.md) · [セキュリティ報告](SECURITY.md)

</details>

## はじめに

| 01　入力 | 02　予定に追加 | 03　完了 |
| --- | --- | --- |
| <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>M</kbd> を押し、**定例会議の準備** と入力します。 | カレンダーの **TODO** から希望の時間帯にドラッグします。 | 準備が終わったら **ホーム** でチェックを入れます。 |

<details>
<summary>初回インストール、更新、別の PC への移行</summary>

- **ポータブル ZIP 版** は新しいフォルダーにすべて展開し、`Moment/Moment.exe` を実行します。ZIP や実行フォルダーだけをコピーしても記録は移行されません。
- **更新前** に設定で完全バックアップを作成し、タスクトレイから終了してください。初回起動時に既存の SQLite v2 データをバックアップして v3 に移行します。自動更新はありません。
- **別の PC に移す場合** は、設定の **バックアップと復元** から `.moment` ファイルを書き出します。復元すると現在の記録が置き換わります。復元や Outlook の連携解除を行うと、連携した予定のローカルメモ、設定、完了履歴も削除されます。

**アンインストール**　タスクトレイから Moment を終了します。インストール版は **Windows の設定 → アプリ → インストールされているアプリ** から Moment を削除し、ポータブル版は展開したアプリフォルダーを削除します。記録やバックアップが残る場合があります。

[バックアップと復元](docs/guides/media-guide.md) · [Windows サインイン時の自動起動](docs/guides/planner-guide.md#자동-실행)

</details>

## ホームとカレンダー

**今日のタスクを決め、今週の空き時間に割り当てましょう。** ホームで直近の予定を確認し、カレンダーは日・平日・週・月表示を切り替えられます。今日の日付は四角い枠で、優先度の高い予定と低い予定は旗で示します。

![今日の日付と優先度の旗が見える平日表示](docs/images/readme/workweek.png)

[TODO を予定にする](docs/guides/planner-guide.md#todo를-일정으로-배치하기) · [自動分類](docs/guides/planner-guide.md#자동-분류) · [Outlook Classic 連携](docs/guides/planner-guide.md#outlook-일정)

<details>
<summary><strong>予定の通知</strong>　開始前と開始時の表示</summary>

| 開始前 | 開始時 |
| --- | --- |
| ![デザインレビューの事前通知](docs/images/readme/reminder.png) | ![週次プロジェクト会議の開始通知](docs/images/readme/reminder-started.png) |

タスクトレイで Moment が起動していれば通知を受け取れます。[繰り返しと通知の設定](docs/guides/planner-guide.md#반복과-알림)

</details>

## ノートとデータベース

**会議で決まったことを議事録に残し、次の作業をボードで管理できます。** 長いノートにはスラッシュメニューで目次を追加し、関連資料はサブページにまとめられます。

| ノート · ワークショップの準備 | データベース · プロジェクトボード |
| :---: | :---: |
| ![目次とコールアウトのあるノート](docs/images/readme/notion-editor.jpg) | ![予定、進行中、完了に分けたボード](docs/images/readme/notion-board.jpg) |

[ノートの使い方](docs/guides/notion.md) · [ページの移動](docs/guides/notion.md#페이지-이동)

## デスクトップウィジェット

サイドバーの設定の上にある **ウィジェット** をオンにします。月間カレンダーや今日の予定を表示しながら作業できます。常に手前に表示する設定や透明度も調整できます。

<table>
<tr><th width="67%">月間カレンダー</th><th width="33%">今日の予定</th></tr>
<tr><td><img src="docs/images/readme/widget-month-dots.png" alt="月表示と選択した日の予定"></td><td><img src="docs/images/readme/widget-list.png" alt="リスト表示のウィジェット"></td></tr>
</table>

[ウィジェットの設定と操作](docs/guides/planner-guide.md#바탕화면-위젯)

## 新機能

**Moment 1.3.1** · ショートカット、ウィジェットのお気に入り、予定管理の改善

- **[ショートカット](docs/guides/planner-guide.md#바로가기)** — ファイル、フォルダー、Web リンクをグループにまとめ、ウィジェットからお気に入りを開けます。
- **[カレンダー](docs/guides/planner-guide.md#카테고리-숨기기)** — カテゴリーごとに予定を非表示にできます。自動分類ルールの適用前に変更件数を確認できます。
- **[TODO](docs/guides/planner-guide.md#완료된-할-일)** — 完了したタスクを未完了に戻せます。削除後 5 秒間は取り消しができます。
- **ウィジェット** — 季節の背景に対応し、月表示では予定を点またはタイトルで表示できます。

| ショートカットのグループ | ウィジェットのお気に入り |
| :---: | :---: |
| ![グループ別のショートカット](docs/images/readme/shortcuts.png) | ![左側にお気に入りを表示したカレンダー](docs/images/readme/widget-calendar-favorites.png) |

[変更履歴](CHANGELOG.md) · [画面一覧](docs/images/README.md)

## 開発とビルド

**Electron** · React · BlockNote · Mantine · Vite · SQLite

Node.js 24 と npm をインストールし、プロジェクトのルートで実行します。[テスト](tests) は `src/` と同じ構成です。[テスト方法](docs/development/testing.md) と [ノート読み込みの計測結果](docs/development/testing.md#노트-로딩-측정) も参照してください。

```powershell
npm ci
npm run dev
```

<details>
<summary>テストと配布のコマンド</summary>

| コマンド | 内容 |
| --- | --- |
| `npm test` | Node テストと [Electron の画面テスト](docs/development/testing.md#화면-변경) を実行します。 |
| `npm run test:unit` | Electron を起動せず、ロジック、SQLite、Windows 上の模擬 Outlook 検索を検証します。 |
| `npm run test:electron` | サンプルデータで検索、ノート、ウィジェット、Outlook 連携を検証します。 |
| `npm audit` | 開発ツールを含む依存関係のセキュリティ警告を確認します。 |
| `npm run build` | Vite で `dist/` に画面をビルドします。既存の `win-unpacked` は変更しません。 |
| `npm start` | 最後にビルドした画面を Electron で実行します。 |
| `npm run dist:win` | インストーラーと `release/build/win-unpacked/Moment.exe` を作成します。[自動起動の確認](docs/releases/releasing.md#자동-실행-확인) |
| `pwsh -File scripts/stage-release.ps1` | バージョンごとにインストーラー、ポータブル ZIP、SHA-256 一覧、リリースノートをまとめます。 |

開発版とローカルプレビューは **Moment Dev** プロファイルを共有し、インストール版と同時に起動できます。開発版のクイック追加は **Ctrl+Alt+Shift+M** です。再起動前にタスクトレイの開発版を終了してください。

[Dependabot](.github/dependabot.yml) は毎週月曜の午前 9 時（日本時間）に npm と GitHub Actions の更新を確認します。[Windows CI](.github/workflows/ci.yml) の結果を確認してからマージします。

</details>

## ドキュメントとライセンス

[ドキュメント一覧](docs/README.md) · [プロジェクト構成](AGENTS.md#구조) · [機能別コード一覧](docs/development/README.md) · [配布手順](docs/releases/releasing.md) · [1.3.1 リリースノート](docs/releases/release-1.3.1.md)

[変更履歴](CHANGELOG.md) · [貢献方法](CONTRIBUTING.md) · [オープンソース表記](THIRD_PARTY_NOTICES.md)

アプリのコードは [ISC ライセンス](LICENSE) に従います。エディターについては [BlockNote の表記](public/blocknote-notice.txt)、依存関係の範囲とインストールしたバージョンは [package.json](package.json) と [package-lock.json](package-lock.json) を参照してください。
