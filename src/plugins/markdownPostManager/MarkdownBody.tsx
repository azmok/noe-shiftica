import React from 'react'
import { ArticleScripts } from './ArticleScripts'
import { MD_ROOT_CLASS } from './scopeCss'

/**
 * Markdown 記事の本文コンテナ。サイト本物の本文の囲み（prose / postContent）の中に置かれる。
 *
 * HTML は renderMarkdownArticle() の結果をそのまま入れる（設計書 §4-4）。
 * コンテナ直下に本文の要素が並ぶ（md-ui.js が root.children を見るため）。
 * `data-md-root` は共通 JS が「ここが本文」と分かるための目印。
 *
 * 見た目の上書き（article.scoped.css）は記事ページ全体で読み込む（PostArticle）。
 * 共通 JS は描画が落ち着いてから、記事が出るたびに動かす（ArticleScripts）。ハイドレーション前に DOM を
 * 書き換えると不一致になるため。
 */
export function MarkdownBody({ html }: { html: string }) {
  return (
    <>
      <div className={MD_ROOT_CLASS} data-md-root dangerouslySetInnerHTML={{ __html: html }} />
      <ArticleScripts />
    </>
  )
}
