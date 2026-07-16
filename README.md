# KAMIMONO Google Product Reviews Feed

Google Merchant Center 用の商品レビューフィード（Product Review Feed v2.4）。
ショップ [kamimono.shop](https://kamimono.shop) の公開レビュー（Prime Review）を集約し、
Google ショッピング広告／無料リスティングの星（Product Ratings）に供給するためのもの。

## 配信URL（Merchant Center に登録する）

```
https://raw.githubusercontent.com/nocchi1221/kamimono-reviews/main/kamimono-reviews-feed.xml
```

raw.githubusercontent.com はキャッシュが短い（約5分）ため、更新がすぐ反映される。
Shopify Files（1年キャッシュ）の更新反映問題を回避するために GitHub を採用。

## 中身

- `kamimono-reviews-feed.xml` — フィード本体（v2.4 / 各商品最新レビュー）
- `build-feed.mjs` — 生成スクリプト（Shopify Admin API の products dump → XML）

レビューはすべて店頭で公開済みのもの。個人情報は含まない（表示名のみ）。

## 更新方法

Shopify Admin API で `products(handle,title,onlineStoreUrl,prime_review.reviews)` を取得して JSON 保存し:

```
node build-feed.mjs <input.json> ./kamimono-reviews-feed.xml
git commit -am "update reviews feed" && git push
```

## マッチング

`product_url` に Shopify の `onlineStoreUrl`（日本語ハンドルは %エンコード済み）をそのまま使用。
Merchant Center 商品フィードの `link` と完全一致させることで、GTIN 無しでマッチさせる。
