# ローカル開発・動作確認手順

本アプリは `data/*.csv` を `fetch` で読み込む静的Webアプリ（PWA）のため、`index.html` を直接開く（`file://`）のではなく、**ローカルHTTPサーバー経由**で起動して動作確認を行います。

---

## 1. ローカルサーバーの起動

プロジェクトルート（`d:\antigravity\udc2026\ohenro`）で以下を実行します。

### Windows PowerShell の場合
PowerShell の実行ポリシー制限により `npx.ps1` がブロックされる場合があるため、`cmd /c` 経由での実行が確実です。

```powershell
cmd /c npx --yes serve . -l 4173
```

### コマンドプロンプト / Git Bash / macOS / Linux の場合

```bash
npx --yes serve . -l 4173
```

起動後、PCのブラウザで以下にアクセスします：
* http://localhost:4173/

---

## 2. ローカルサーバーの停止

### 通常の方法
1. サーバーを起動しているターミナル上で **`Ctrl + C`** を押します。
2. `バッチ ジョブを終了しますか (Y/N)?` と表示された場合は、**`Y`** を入力して **`Enter`** を押します。
   （※ターミナルのウィンドウをそのまま閉じても停止します）

### 起動したウィンドウが分からなくなった場合（PowerShell）
ポート `4173` を使用しているプロセスを強制終了します。

```powershell
Get-NetTCPConnection -LocalPort 4173 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

---

## 3. スマホ実機・モバイル表示での動作確認

### 方法A：同じ Wi-Fi 経由でスマホから開く（手軽）
1. 上記手順でローカルサーバーを起動します。
2. PowerShell で `ipconfig` を実行し、Wi-Fi アダプタの **IPv4 アドレス**（例：`192.168.1.10`）を確認します。
3. 同じ Wi-Fi に接続したスマホのブラウザで `http://<PCのIPv4アドレス>:4173/`（例：`http://192.168.1.10:4173/`）を開きます。

> [!NOTE]
> * 初回アクセス時は Windows ファイアウォールの確認ダイアログが出ることがあります（「プライベートネットワーク」を許可してください）。
> * `http://192.168...` の HTTP 環境では、画面表示・地図・検索などはすべて動作しますが、PWAの「アプリをインストール」ボタン（`beforeinstallprompt`）は仕様上表示されません。

### 方法B：スマホ実機で PWA インストールボタンまで確認する
* **Android + USBケーブル（Port Forwarding）**:
  1. スマホの USB デバッグを有効にして PC に接続します。
  2. PC の Chrome で `chrome://inspect/#devices` を開き、**Port forwarding** に `4173` → `localhost:4173` を追加して有効化します。
  3. スマホ側 Chrome で `http://localhost:4173/` を開くと、`beforeinstallprompt` が有効になります。
* **iPhone / Android 共通（一時 HTTPS トンネル）**:
  * `cloudflared tunnel --url http://localhost:4173` や `ngrok` 等で一時的な HTTPS URL を発行すると、実機で PWA インストールを含めて確認できます。

### 方法C：PC ブラウザだけでスマホ幅＋インストールボタンを確認する
1. PC の Chrome / Edge で `http://localhost:4173/` を開きます。
2. `F12` で開発者ツールを開き、デバイスツールバー（`Ctrl + Shift + M`）でスマホサイズ（例：`390 × 844`）に切り替えます。
3. インストールボタン表示時のレイアウトを確認したい場合は、Console タブで以下を実行します：
   ```js
   document.getElementById('pwaInstallBtn').classList.add('visible')
   ```
