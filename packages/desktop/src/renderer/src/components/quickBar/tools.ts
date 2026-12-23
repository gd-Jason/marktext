export interface Tool {
  action: string
  label: string
  command: string
  icon: string
  active?: string
}

const paragraph = (action: string, label: string, command: string, icon: string, active?: string): Tool =>
  ({ action, label: 'menu.paragraph.' + label, command: 'paragraph.' + command, icon, active })

const format = (action: string, label: string, command: string, icon: string): Tool =>
  ({ action, label: 'menu.format.' + label, command: 'format.' + command, icon, active: action })

export const groups: Tool[][] = [
  [
    { action: 'save', label: 'menu.file.save', command: 'file.save', icon: 'M4 3h12l5 5v13H3V3h1 M7 3v6h9V3 M7 21v-8h10v8' },
    { action: 'undo', label: 'menu.edit.undo', command: 'edit.undo', icon: 'M9 4 3 10l6 6 M3 10h11a6 6 0 0 1 6 6v3' },
    { action: 'redo', label: 'menu.edit.redo', command: 'edit.redo', icon: 'M15 4l6 6-6 6 M21 10H10a6 6 0 0 0-6 6v3' }
  ],
  [
    { action: 'cut', label: 'menu.edit.cut', command: 'edit.cut', icon: 'M9 8a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0ZM8 10l13 10M8 15 21 4' },
    { action: 'copy', label: 'menu.edit.copy', command: 'edit.copy', icon: 'M8 8h13v13H8zM4 16H3V3h13v1' },
    { action: 'paste', label: 'menu.edit.paste', command: 'edit.paste', icon: 'M9 3h6v4H9zM8 5H5v16h14V5h-3M9 12h6M9 16h4' }
  ],
  [
    format('strong', 'bold', 'strong', 'M6 4h7.5a4 4 0 0 1 0 8H6V4Zm0 8h8.5a4 4 0 0 1 0 8H6v-8Z'),
    format('em', 'italic', 'emphasis', 'M10 4h9M5 20h9M15 4 9 20'),
    format('u', 'underline', 'underline', 'M6 3v8a6 6 0 1 0 12 0V3 M4 21h16'),
    format('del', 'strikethrough', 'strike', 'M18 6C15 2 6 3 6 8q0 2 3 3M15 13q3 1 3 3c0 5-9 6-13 2M3 12h18'),
    format('mark', 'highlight', 'highlight', 'M10 16 6 12l10-10 6 6-10 10-2-2Zm-3-3-4 4 4 1 2-3M3 21h16'),
    format('sup', 'superscript', 'superscript', 'x²'),
    format('sub', 'subscript', 'subscript', 'x₂'),
    format('clear', 'clearFormat', 'clear-format', 'M4 5h14M11 5 6 19M3 19h6M14 13l7 7M21 13l-7 7')
  ],
  [
    paragraph('paragraph', 'paragraph', 'paragraph', 'M20 4H9a5 5 0 0 0 0 10h2M11 4v16M16 4v16', 'p'),
    ...[1, 2, 3, 4, 5, 6].map(level =>
      paragraph('heading ' + level, 'heading' + level, 'heading-' + level, 'H' + level, 'h' + level))
  ],
  [
    paragraph('ul-bullet', 'bulletList', 'bullet-list', 'M9 5h12M9 12h12M9 19h12M3 5h1M3 12h1M3 19h1', 'ul'),
    paragraph('ol-order', 'orderedList', 'order-list', 'M10 5h11M10 12h11M10 19h11M3 4l2-1v6M3 9h4M3 15a2 2 0 1 1 3 2l-3 3h4', 'ol'),
    paragraph('ul-task', 'taskList', 'task-list', 'M20 12v8H4V4h12M8 10l4 4L22 4', 'task'),
    paragraph('blockquote', 'quoteBlock', 'quote-block', 'M4 6h6v7l-4 5H4l3-5H4zM14 6h6v7l-4 5h-2l3-5h-3z', 'blockquote')
  ],
  [
    format('inline_code', 'inlineCode', 'inline-code', 'M7 6l-6 6 6 6M17 6l6 6-6 6M14 4l-4 16'),
    paragraph('pre', 'codeFences', 'code-fence', 'M2 4h20v16H2zM9 9l-3 3 3 3M15 9l3 3-3 3', 'code'),
    format('inline_math', 'inlineMath', 'inline-math', 'ƒx'),
    paragraph('mathblock', 'mathBlock', 'math-formula', 'M19 7V4H5l8 8-8 8h14v-3', 'multiplemath')
  ],
  [
    format('link', 'hyperlink', 'hyperlink', 'M10 13a5 5 0 0 1 0-7l2-2a5 5 0 1 1 7 7l-2 2M14 11a5 5 0 0 1 0 7l-2 2a5 5 0 0 1-7-7l2-2'),
    format('image', 'image', 'image', 'M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 8a1 1 0 1 0 2 0 1 1 0 1 0-2 0'),
    paragraph('table', 'table', 'table', 'M3 4h18v16H3zM3 10h18M3 15h18M9 10v10M15 10v10', 'figure'),
    paragraph('hr', 'horizontalRule', 'horizontal-line', 'M3 12h18M9 5h6M9 19h6', 'hr')
  ]
]

export const extraParagraphs = [
  paragraph('upgrade heading', 'promoteHeading', 'upgrade-heading', 'H↑'),
  paragraph('degrade heading', 'demoteHeading', 'degrade-heading', 'H↓'),
  paragraph('html', 'htmlBlock', 'html-block', 'HTML', 'html'),
  paragraph('front-matter', 'frontMatter', 'front-matter', '---', 'frontmatter'),
  paragraph('loose-list-item', 'looseListItem', 'loose-list-item', '≡')
]
