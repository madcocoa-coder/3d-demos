# 1万3000年の連鎖（『銃・病原菌・鉄』3D俯瞰デモ）

『銃・病原菌・鉄』の論旨を、3D地図でたどる約10分の学習用デモ。`index.html` をChromeかEdgeで開くだけで再生できる（ネット接続なしでよい）。

**再生する → https://madcocoa-coder.github.io/3d-demos/guns-germs-steel/**

- 文章はすべて独自に書いたもの。本文の引用はしていない
- 年代や数の多くは本書の値。広がりの塗り分けと矢印は概念図。詳しくは画面内の「出典と注意」
- 読み上げはブラウザの日本語音声を使う。オンライン音声では字幕の文章が音声の提供元に送られる

## 操作
スペース：再生と停止／←→：字幕の移動／1〜9、0：章の移動／V：読み上げ／M：音楽／F：全画面。止めている間は、ドラッグで移動、ホイールで拡大、右ドラッグで傾き。

## 直し方
| ファイル | 内容 |
| --- | --- |
| `src/story.js` | 台本、カメラ、矢印、地名、年代データ。内容の修正はほぼここだけ |
| `src/main.js` | 時間軸、描画、操作 |
| `src/shaders.js` | 地形、矢印などの見た目 |
| `src/audio.js` | 音楽と読み上げ |
| `src/readings.js` | 読み上げの読み。違う読みに気づいたらここに1行足す |
| `data/height.bin` | 標高データ（`tools/make-height.mjs` で作成） |

`index.html` は生成物なので直接編集しない。直したら `node build.mjs <esbuildのパス>` で作り直す。
`vendor/` はコミットしていない。three.js 0.188.0 の `build/three.core.js` と `build/three.module.js` を `https://cdn.jsdelivr.net/npm/three@0.188.0/` から置く。

## データとライセンス
標高データと three.js の帰属表示は [ATTRIBUTION.md](ATTRIBUTION.md) を参照。
