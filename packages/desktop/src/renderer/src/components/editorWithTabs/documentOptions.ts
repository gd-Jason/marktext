import type { IMuyaOptions } from '@muyajs/core'
import type { PreferencesState } from '@/store/preferences'
import { DEFAULT_EDITOR_FONT_FAMILY, DEFAULT_CODE_FONT_FAMILY } from '@/config'
import { isDarkThemeId, resolveMermaidTheme } from 'common/theme'
import { getMuyaLocale } from '@/util/muyaLocale'

// Disk preferences allow arbitrary strings, while Muya accepts two themes.
export const toSequenceTheme = (value: string): IMuyaOptions['sequenceTheme'] =>
  value as IMuyaOptions['sequenceTheme']

export const resolveEditorFont = (family: string): string =>
  family ? `${family}, ${DEFAULT_EDITOR_FONT_FAMILY}` : DEFAULT_EDITOR_FONT_FAMILY
export const resolveCodeFont = (family: string): string =>
  family ? `${family}, ${DEFAULT_CODE_FONT_FAMILY}` : DEFAULT_CODE_FONT_FAMILY

export const documentOptions = (p: PreferencesState): Partial<IMuyaOptions> => ({
  locale: getMuyaLocale(p.language),
  preferLooseListItem: p.preferLooseListItem,
  autoPairBracket: p.autoPairBracket,
  autoPairMarkdownSyntax: p.autoPairMarkdownSyntax,
  trimUnnecessaryCodeBlockEmptyLines: p.trimUnnecessaryCodeBlockEmptyLines,
  autoPairQuote: p.autoPairQuote,
  bulletListMarker: p.bulletListMarker,
  orderListDelimiter: p.orderListDelimiter,
  tabSize: p.tabSize,
  fontSize: p.fontSize,
  lineHeight: p.lineHeight,
  editorFontFamily: resolveEditorFont(p.editorFontFamily),
  codeFontSize: p.codeFontSize,
  codeFontFamily: resolveCodeFont(p.codeFontFamily),
  wrapCodeBlocks: p.wrapCodeBlocks,
  codeBlockLineNumbers: p.codeBlockLineNumbers,
  listIndentation: p.listIndentation,
  frontmatterType: p.frontmatterType,
  cjkEmphasis: p.cjkEmphasis,
  superSubScript: p.superSubScript,
  footnote: p.footnote,
  texMathDollars: p.texMathDollars,
  texMathGfm: p.texMathGfm,
  texMathSingleBackslash: p.texMathSingleBackslash,
  texMathDoubleBackslash: p.texMathDoubleBackslash,
  fancyLists: p.fancyLists,
  highlightSyntax: p.highlightSyntax,
  inlineDiff: p.inlineDiff,
  multilineBlockquote: p.multilineBlockquote,
  githubAlerts: p.githubAlerts,
  disableHtml: !p.isHtmlEnabled,
  softNewlineAsSpace: p.softNewlineAsSpace,
  hideQuickInsertHint: p.hideQuickInsertHint,
  hideLinkPopup: p.hideLinkPopup,
  autoCheck: p.autoCheck,
  sequenceTheme: toSequenceTheme(p.sequenceTheme),
  plantumlServer: p.plantumlServer,
  mermaidTheme: resolveMermaidTheme(p.theme, p.mermaidLightTheme, p.mermaidDarkTheme),
  vegaTheme: isDarkThemeId(p.theme) ? 'dark' : 'latimes'
})
