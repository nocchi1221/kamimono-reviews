#!/usr/bin/env node
// KAMIMONO → Google Product Review Feed (v2.4) generator
// 入力: Shopify Admin API から取得した products(handle,title,onlineStoreUrl,prime_review.reviews) の生JSON
// 出力: kamimono-reviews-feed.xml (Google Merchant Center Product Reviews 用)
//
// 使い方:  node build-feed.mjs <input.json> [output.xml]
// 形式:    Google Product Review Feed v2.4
//          ルートに default namespace(xmlns=) を付けない（付けると全要素が認識されずエラー）
//          マッチングは product_url（= Shopify onlineStoreUrl と完全一致）で行う。GTINは自前コードで無効なため使わない。

import fs from 'node:fs';

const inputPath = process.argv[2];
const outputPath = process.argv[3] || new URL('./kamimono-reviews-feed.xml', import.meta.url).pathname;
if (!inputPath) { console.error('usage: node build-feed.mjs <input.json> [output.xml]'); process.exit(1); }

const raw = JSON.parse(fs.readFileSync(inputPath, 'utf8'));
const edges = raw?.data?.products?.edges ?? [];

const xmlEscape = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;');

// HTMLタグ除去＋<br>→改行、実体参照の軽い復元、空白整理
const stripHtml = (s) => String(s || '')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/\r/g, '')
  .replace(/[ \t]+\n/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

// created_at("2026-06-28T00:32:00.713Z") → ISO8601("2026-06-28T00:32:00Z")
const normTs = (t) => String(t || '').replace(/\.\d+Z$/, 'Z');

const reviews = [];
let productsWithReviews = 0;
for (const { node } of edges) {
  const mf = node?.metafield?.value;
  if (!mf) continue;
  let arr;
  try { arr = JSON.parse(mf); } catch { continue; }
  if (!Array.isArray(arr) || arr.length === 0) continue;
  const url = node.onlineStoreUrl;
  if (!url) continue; // 公開されていない商品はスキップ（マッチ先URLが無い）
  productsWithReviews++;
  for (const r of arr) {
    const rating = Number(r.rating);
    if (!(rating >= 1 && rating <= 5)) continue;
    reviews.push({
      review_id: String(r.id),
      name: (r.name && String(r.name).trim()) || '匿名',
      ts: normTs(r.created_at),
      title: stripHtml(r.title) || 'レビュー',
      content: stripHtml(r.body),
      url,
      product_name: node.title,
      rating,
    });
  }
}

// review_id 重複除去（保険）
const seen = new Set();
const uniq = reviews.filter((r) => (seen.has(r.review_id) ? false : (seen.add(r.review_id), true)));

const lines = [];
lines.push('<?xml version="1.0" encoding="UTF-8"?>');
lines.push('<feed xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.google.com/shopping/reviews/atom/product-reviews-2.4.xsd">');
lines.push('  <version>2.4</version>');
lines.push('  <publisher>');
lines.push('    <name>KAMIMONO</name>');
lines.push('  </publisher>');
lines.push('  <reviews>');
for (const r of uniq) {
  lines.push('    <review>');
  lines.push(`      <review_id>${xmlEscape(r.review_id)}</review_id>`);
  lines.push('      <reviewer>');
  lines.push(`        <name>${xmlEscape(r.name)}</name>`);
  lines.push('      </reviewer>');
  lines.push(`      <review_timestamp>${xmlEscape(r.ts)}</review_timestamp>`);
  lines.push(`      <title>${xmlEscape(r.title)}</title>`);
  lines.push(`      <content>${xmlEscape(r.content)}</content>`);
  lines.push(`      <review_url type="group">${xmlEscape(r.url)}</review_url>`);
  lines.push('      <ratings>');
  lines.push(`        <overall min="1" max="5">${r.rating}</overall>`);
  lines.push('      </ratings>');
  lines.push('      <products>');
  lines.push('        <product>');
  lines.push(`          <product_name>${xmlEscape(r.product_name)}</product_name>`);
  lines.push(`          <product_url>${xmlEscape(r.url)}</product_url>`);
  lines.push('        </product>');
  lines.push('      </products>');
  lines.push('      <collection_method>unsolicited</collection_method>');
  lines.push('    </review>');
}
lines.push('  </reviews>');
lines.push('</feed>');

fs.writeFileSync(outputPath, lines.join('\n') + '\n', 'utf8');
console.error(`products with reviews: ${productsWithReviews}`);
console.error(`reviews written:       ${uniq.length}`);
console.error(`output:                ${outputPath}`);
