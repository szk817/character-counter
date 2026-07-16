# 文字数カウントサイト

Apple公式サイトのようなシンプルで高級感のあるUIを目指した、HTML/CSS/JavaScriptのみで動作する高速な文字数カウントWebアプリです。長文解析用の `worker.js`、PWA用の `manifest.json` / `service-worker.js`、SEO用の `robots.txt` / `sitemap.xml`、目的別の専用ページも含みます。

## 使い方

1. `index.html` をブラウザで開きます。
2. 中央の入力欄に文章を入力します。
3. 入力と同時に、下部のカードへ各種カウント結果がリアルタイム表示されます。
4. `txtを読み込む` ボタン、または入力欄へのドラッグ&ドロップで `.txt` ファイルを読み込めます。
5. `コピー` で入力内容をクリップボードにコピーし、`リセット` で全文を削除できます。
6. 右上のボタンでライトモード / ダークモードを切り替えられます。

## 機能一覧

- リアルタイム文字数カウント
- 改行を含む文字数
- 改行を除く文字数
- 空白を含む文字数
- 空白を除く文字数
- 単語数
- 文章数
- 段落数
- 400字詰め原稿用紙換算
- 読了時間表示（250文字/分・500文字/分）
- 日本語文字数、英数字だけ、ひらがな数、カタカナ数、漢字数
- 絵文字数、URL数、メールアドレス数、電話番号数
- 入力内容のコピー
- 全削除（リセット）
- ドラッグ&ドロップでのtxtファイル読み込み
- ファイルアップロード対応
- 入力内容のローカル保存（保存不可環境でも停止しない安全設計）
- 文字数増加時の軽いアニメーション
- ライトモード / ダークモード切替
- レスポンシブ対応
- OGP、Twitter Card、canonical、robots、schema.org、パンくずリスト構造のSEO対応
- Google AdSenseを設置しやすい広告スペース3か所
- 検索流入を意識したFAQセクションとFAQ構造化データ
- debounce、requestAnimationFrame、10万文字以上のWeb Worker処理によるパフォーマンス最適化
- PWA対応（ホーム画面追加、オフラインキャッシュ、インストール導線）
- 原稿用紙、SNS、note、YouTube、読了時間などの検索流入向け専用ページ

## 公開方法

静的ファイルのみで構成されているため、任意の静的ホスティングへアップロードするだけで公開できます。

- GitHub Pages
- Netlify
- Vercel
- Cloudflare Pages
- レンタルサーバー

公開前に `index.html` 内の `canonical`、OGP URL、構造化データの `url` を実際の公開URLへ変更してください。

## GitHub Pagesへのデプロイ方法

> GitHub Pages のプロジェクトサイト（例: `https://ユーザー名.github.io/character-counter/`）でも404にならないよう、内部リンクとPWAアセットは相対パスで記述しています。


1. GitHubで新しいリポジトリを作成します。
2. このプロジェクトのファイルをリポジトリへpushします。
3. GitHubのリポジトリ画面で `Settings` を開きます。
4. 左メニューの `Pages` を選択します。
5. `Build and deployment` の `Source` を `Deploy from a branch` にします。
6. `Branch` で `main`、フォルダで `/ (root)` を選択して保存します。
7. 数分後に表示されるGitHub PagesのURLへアクセスします。

```bash
git add .
git commit -m "Create character counter web app"
git push origin main
```
