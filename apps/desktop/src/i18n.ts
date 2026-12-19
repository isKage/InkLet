/** Interface strings. Document language (captions) is separate and lives in core. */
export type Lang = 'zh' | 'en';

export interface Strings {
  readonly openFolder: string;
  readonly files: string;
  readonly outline: string;
  readonly treeEmpty: string;
  readonly outlineEmpty: string;
  readonly settings: string;
  readonly appearance: string;
  readonly light: string;
  readonly sepia: string;
  readonly slate: string;
  readonly dark: string;
  readonly ink: string;
  readonly mono: string;
  readonly sage: string;
  readonly dusk: string;
  readonly fontSize: string;
  readonly language: string;
  readonly done: string;
  readonly save: string;
  readonly discard: string;
  readonly cancel: string;
  readonly confirm: string;
  readonly overwrite: string;
  readonly reload: string;
  readonly later: string;
  readonly noFile: string;
  readonly untitled: string;
  readonly readonly: string;
  readonly saved: string;
  readonly unsaved: string;
  readonly saving: string;
  readonly diskChanged: string;
  readonly exportPreparing: string;
  readonly exportRunning: string;
  readonly exportDone: string;
  readonly exportCancelled: string;
  readonly saveQuestion: (name: string) => string;
  readonly loseWarning: string;
  readonly conflictTitle: (name: string) => string;
  readonly conflictBody: string;
  readonly noDocToExport: string;
  readonly textNoPdf: string;
  readonly exportFailed: (reason: string) => string;
  readonly createFailed: (reason: string) => string;
  readonly newWindowNeedsApp: string;
  readonly tableTitle: string;
  readonly tableRows: string;
  readonly tableColumns: string;
  readonly insert: string;
  readonly codeTitle: string;
  readonly codeLanguage: string;
  readonly codePlain: string;
  readonly newEntryTitle: string;
  readonly newEntryKind: string;
  readonly newEntryName: string;
  readonly newEntryFile: string;
  readonly newEntryDir: string;
  readonly create: string;
  readonly newEntry: string;
  readonly noWorkspaceForNew: string;
  readonly rename: string;
  readonly duplicate: string;
  readonly copy: string;
  readonly copyPath: string;
  readonly deleteAction: string;
  readonly copied: string;
  readonly duplicated: string;
  readonly copySuffix: string;
  readonly pathCopied: string;
  readonly pasteTitle: string;
  readonly pasteBody: (names: readonly string[], where: string) => string;
  readonly pasteConfirm: string;
  readonly pasted: (count: number) => string;
  readonly nothingToPaste: string;
  readonly terminal: string;
  readonly terminalOpen: string;
  readonly terminalCollapse: string;
  readonly terminalClose: string;
  readonly terminalExited: string;
  readonly terminalResizerHint: string;
  readonly terminalFailed: (reason: string) => string;
  readonly deleteConfirm: (name: string) => string;
  readonly deleteWarning: string;
  readonly fileOpFailed: (reason: string) => string;
  readonly editorSize: string;
  readonly leading: string;
  readonly paraGap: string;
  readonly pageMargin: string;
  readonly catEditor: string;
  readonly catLook: string;
  readonly catKeys: string;
  readonly shortcutCloseTab: string;
  readonly shortcutNewWindow: string;
  readonly livePreview: string;
  readonly splitView: string;
  readonly sourceMode: string;
  readonly modeLiveShort: string;
  readonly modeSplitShort: string;
  readonly modeSourceShort: string;

  // --- v0.2.0 Typora-suite strings
  readonly focusMode: string;
  readonly typewriterMode: string;
  readonly autoSave: string;
  readonly find: string;
  readonly replace: string;
  readonly findPlaceholder: string;
  readonly replacePlaceholder: string;
  readonly matchCase: string;
  readonly wholeWord: string;
  readonly regexpMode: string;
  readonly prevMatch: string;
  readonly nextMatch: string;
  readonly replaceOne: string;
  readonly replaceAll: string;
  readonly toggleReplace: string;
  readonly close: string;
  readonly quickOpen: string;
  readonly quickOpenPlaceholder: string;
  readonly quickOpenEmpty: string;
  readonly quickOpenHintFiles: string;
  readonly quickOpenHintHeadings: string;
  readonly treeFilterPlaceholder: string;
  readonly clearFilter: string;
  readonly exportHtml: string;
  readonly exportHtmlDialogTitle: string;
  readonly exportHtmlDone: string;
  readonly htmlCopied: string;
  readonly recentFolders: string;
  readonly statsTitle: string;
  readonly statsWords: string;
  readonly statsChars: string;
  readonly statsCharsNoSpace: string;
  readonly statsLines: string;
  readonly statsParagraphs: string;
  readonly statsHeadings: string;
  readonly statsFormulas: string;
  readonly statsReading: string;
  readonly statsSelection: string;
  readonly readingMinutes: (min: number) => string;
  readonly wordCountShort: (count: number) => string;
  readonly toggleSidebar: string;
  readonly openSettings: string;
  readonly bold: string;
  readonly italic: string;
  readonly inlineCode: string;
  readonly hyperlink: string;
  readonly mathBlock: string;
  readonly insertTable: string;
  readonly clearFormat: string;
  readonly copyAsHtml: string;
  readonly shortcutQuickOpen: string;
  readonly shortcutFind: string;
  readonly shortcutFindReplace: string;
  readonly shortcutFocus: string;
  readonly shortcutTypewriter: string;
  readonly shortcutSidebar: string;
  readonly shortcutExportPdf: string;
  readonly shortcutBold: string;
  readonly shortcutItalic: string;
  readonly shortcutLink: string;
  readonly shortcutMathBlock: string;
  readonly shortcutTable: string;
  readonly shortcutGuide: string;
  readonly emptyHintOpen: string;
  readonly emptyHintQuickOpen: string;
  readonly emptyHintSettings: string;
  // --- v0.2.0 extended suite
  readonly globalSearch: string;
  readonly globalSearchPlaceholder: string;
  readonly globalSearchEmpty: string;
  readonly globalSearchHint: string;
  readonly globalSearchCount: (count: number) => string;
  readonly imageAssetDir: string;
  readonly imagePasted: (rel: string) => string;
  readonly exportTitle: string;
  readonly exportFormat: string;
  readonly exportStyle: string;
  readonly exportStylePrint: string;
  readonly exportStyleTheme: string;
  readonly exportPaper: string;
  readonly exportToc: string;
  readonly exportPageNumbers: string;
  readonly exportRun: string;
  readonly exportTexDone: string;
  readonly exportDocxDone: string;
  readonly tabCloseOthers: string;
  readonly tabCloseRight: string;
  readonly tabCopyRelPath: string;
  readonly tabReveal: string;
  readonly customThemes: string;
  readonly openThemesDir: string;
  readonly refreshThemes: string;
  readonly customThemesEmpty: string;
  readonly externalReloaded: (name: string) => string;
  readonly externalConflict: (name: string) => string;
  readonly insertMermaid: string;
  readonly insertCallout: string;
  readonly shortcutGlobalSearch: string;

  // --- status bar and diagnostics
  readonly charCount: (count: number) => string;
  readonly parseTime: (ms: string) => string;
  readonly headingCount: (count: number) => string;
  readonly macroCount: (count: number) => string;
  readonly noDiagnostics: string;
  readonly diagnosticRow: (line: number, message: string) => string;
  readonly diagMessages: Readonly<Record<string, string>>;

  // --- failures and toasts
  readonly openFileFailed: (reason: string) => string;
  readonly openFolderFailed: (reason: string) => string;
  readonly openPathFailed: (reason: string) => string;
  readonly imageUnavailable: string;
  readonly switchedTo: (name: string) => string;
  readonly cannotPreview: (path: string) => string;
  readonly noFileAccess: string;

  // --- chrome details
  readonly closeTabLabel: string;
  readonly switchToLight: string;
  readonly switchToDark: string;
  readonly brandTitle: string;
  readonly appTagline: string;
  readonly resizerHint: string;
  readonly showSidebar: string;
  readonly pdfPreview: string;
  readonly cannotPreviewTitle: string;
  readonly dropTitle: string;
  readonly dropSub: string;
  readonly browserTagline: string;

  // --- file dialogs
  readonly exportDialogTitle: string;
  readonly untitledFileName: string;
  readonly newFolderName: string;
  readonly copyName: (base: string, extension: string) => string;
  readonly guideTitle: string;
}

export const STRINGS: Record<Lang, Strings> = {
  zh: {
    openFolder: '选择文件夹',
    files: '文件',
    outline: '大纲',
    treeEmpty: '这里没有可打开的文件',
    outlineEmpty: '（无标题）',
    settings: '设置',
    appearance: '外观',
    light: '浅色',
    sepia: '暖纸',
    slate: '蓝灰',
    dark: '深色',
    ink: '水墨',
    mono: '等宽',
    sage: '青苔',
    dusk: '暮蓝',
    fontSize: '界面字号',
    language: '界面语言',
    done: '完成',
    save: '保存',
    discard: '不保存',
    cancel: '取消',
    confirm: '确定',
    overwrite: '用我的覆盖',
    reload: '重新载入磁盘版本',
    later: '稍后处理',
    noFile: '未打开文件',
    untitled: '未命名草稿',
    readonly: '只读',
    saved: '已保存',
    unsaved: '未保存',
    saving: '保存中…',
    diskChanged: '磁盘已被修改',
    exportPreparing: '准备导出…',
    exportRunning: '导出中…',
    exportDone: '导出成功',
    exportCancelled: '已取消导出',
    saveQuestion: (name) => `是否保存对文件 ${name} 的修改？`,
    loseWarning: '若不保存，你的修改将会丢失。',
    conflictTitle: (name) => `${name} 在磁盘上被修改过`,
    conflictBody: '当前编辑内容尚未写入。',
    noDocToExport: '先打开一个文档再导出',
    textNoPdf: '纯文本文件没有排版，无法导出',
    exportFailed: (reason) => `导出失败：${reason}`,
    createFailed: (reason) => `新建失败：${reason}`,
    newWindowNeedsApp: '新窗口需要桌面应用',
    tableTitle: '插入表格',
    tableRows: '行',
    tableColumns: '列',
    insert: '插入',
    codeTitle: '插入代码块',
    codeLanguage: '语言',
    codePlain: '纯文本（无高亮）',
    newEntryTitle: '新建',
    newEntryKind: '类型',
    newEntryName: '名称',
    newEntryFile: '文件',
    newEntryDir: '文件夹',
    create: '创建',
    newEntry: '新建',
    noWorkspaceForNew: '先打开一个文件夹',
    rename: '重命名…',
    duplicate: '创建副本',
    copy: '复制',
    copyPath: '复制文件路径',
    deleteAction: '删除',
    copied: '已复制',
    duplicated: '已创建副本',
    copySuffix: '副本',
    pathCopied: '路径已复制',
    pasteTitle: '拷贝到当前路径？',
    pasteBody: (names, where) => `将 ${names.join('、')} 复制到「${where}」？`,
    pasteConfirm: '确认',
    pasted: (count) => `已粘贴 ${count} 项`,
    nothingToPaste: '剪贴板里没有可粘贴的文件',
    terminal: '终端',
    terminalOpen: '终端',
    terminalCollapse: '收起终端',
    terminalClose: '关闭终端',
    terminalExited: '进程已结束',
    terminalResizerHint: '拖动调整终端高度',
    terminalFailed: (reason) => `无法打开终端：${reason}`,
    deleteConfirm: (name) => `删除 ${name}？`,
    deleteWarning: '删除后无法恢复。',
    fileOpFailed: (reason) => `操作失败：${reason}`,
    editorSize: '正文字号',
    leading: '段内行距',
    paraGap: '段间距',
    pageMargin: '页边距',
    catEditor: '编辑器',
    catLook: '外观',
    catKeys: '快捷键',
    shortcutCloseTab: '关闭标签页',
    shortcutNewWindow: '新窗口',
    livePreview: '实时渲染',
    splitView: '左右对照',
    sourceMode: '源代码模式',
    modeLiveShort: '实时',
    modeSplitShort: '对照',
    modeSourceShort: '源码',

    focusMode: '专注模式',
    typewriterMode: '打字机模式',
    autoSave: '自动保存',
    find: '查找',
    replace: '替换',
    findPlaceholder: '查找…',
    replacePlaceholder: '替换为…',
    matchCase: '区分大小写',
    wholeWord: '全词匹配',
    regexpMode: '正则表达式',
    prevMatch: '上一个',
    nextMatch: '下一个',
    replaceOne: '替换',
    replaceAll: '全部替换',
    toggleReplace: '展开/收起替换',
    close: '关闭',
    quickOpen: '快速打开',
    quickOpenPlaceholder: '输入文件名，或以 # 开头跳转标题…',
    quickOpenEmpty: '没有匹配结果',
    quickOpenHintFiles: '↑↓ 选择 · ↵ 打开 · Esc 关闭',
    quickOpenHintHeadings: '输入 # 筛选当前文档标题',
    treeFilterPlaceholder: '筛选文件…',
    clearFilter: '清除筛选',
    exportHtml: '导出 HTML…',
    exportHtmlDialogTitle: '导出为 HTML',
    exportHtmlDone: 'HTML 导出成功',
    htmlCopied: '已复制为 HTML',
    recentFolders: '最近打开',
    statsTitle: '字数统计',
    statsWords: '词数',
    statsChars: '字符数',
    statsCharsNoSpace: '字符（无空格）',
    statsLines: '行数',
    statsParagraphs: '段落数',
    statsHeadings: '标题数',
    statsFormulas: '公式数',
    statsReading: '预计阅读',
    statsSelection: '已选中',
    readingMinutes: (min) => (min === 0 ? '—' : `约 ${min} 分钟`),
    wordCountShort: (count) => `${count} 词`,
    toggleSidebar: '显示 / 隐藏侧栏',
    openSettings: '设置',
    bold: '加粗',
    italic: '斜体',
    inlineCode: '行内代码',
    hyperlink: '超链接',
    mathBlock: '公式块',
    insertTable: '表格…',
    clearFormat: '清除格式',
    copyAsHtml: '复制为 HTML',
    shortcutQuickOpen: '快速打开 / 标题跳转',
    shortcutFind: '查找',
    shortcutFindReplace: '查找与替换',
    shortcutFocus: '专注模式',
    shortcutTypewriter: '打字机模式',
    shortcutSidebar: '显示 / 隐藏侧栏',
    shortcutExportPdf: '导出 PDF',
    shortcutBold: '加粗',
    shortcutItalic: '斜体',
    shortcutLink: '超链接',
    shortcutMathBlock: '公式块',
    shortcutTable: '插入表格',
    shortcutGuide: '使用指南',
    emptyHintOpen: '打开文件夹',
    emptyHintQuickOpen: '快速打开',
    emptyHintSettings: '偏好设置',
    globalSearch: '全局搜索',
    globalSearchPlaceholder: '搜索工作区所有文本内容…',
    globalSearchEmpty: '没有找到匹配内容',
    globalSearchHint: '↑↓ 选择 · ↵ 打开并定位 · Esc 关闭',
    globalSearchCount: (count) => `${count} 处匹配`,
    imageAssetDir: '图片保存目录',
    imagePasted: (rel) => `已保存图片到 ${rel}`,
    exportTitle: '导出文档',
    exportFormat: '导出格式',
    exportStyle: '排版风格',
    exportStylePrint: '学术打印',
    exportStyleTheme: '跟随当前主题',
    exportPaper: '纸张规格',
    exportToc: '自动生成目录',
    exportPageNumbers: '显示页码',
    exportRun: '导出…',
    exportTexDone: 'LaTeX 导出成功',
    exportDocxDone: 'Word 导出成功',
    tabCloseOthers: '关闭其他标签页',
    tabCloseRight: '关闭右侧标签页',
    tabCopyRelPath: '复制相对路径',
    tabReveal: '在文件管理器中显示',
    customThemes: '自定义 CSS 主题',
    openThemesDir: '打开主题目录',
    refreshThemes: '刷新',
    customThemesEmpty: '放入 .css 文件覆写 --ink-* 变量即可生效',
    externalReloaded: (name) => `${name} 已在外部更新并重新载入`,
    externalConflict: (name) => `${name} 在磁盘上已被修改，保存前请注意冲突`,
    insertMermaid: 'Mermaid 图表',
    insertCallout: '提示框 / 定理',
    shortcutGlobalSearch: '全局全文搜索',

    charCount: (count) => `${count} 字符`,
    parseTime: (ms) => `解析 ${ms}ms`,
    headingCount: (count) => `${count} 标题`,
    macroCount: (count) => `${count} 宏`,
    noDiagnostics: '✓ 无诊断',
    diagnosticRow: (line, message) => `第 ${line} 行 · ${message}`,
    diagMessages: {
      BadMath: '公式块未闭合',
      BadFrontMatter: 'front matter 解析失败',
      BadMacroDefinition: '宏定义有问题',
      UnknownMacro: '未知宏',
      UnconvertibleSyntax: '无法转换的语法',
    },

    openFileFailed: (reason) => `打开文件失败：${reason}`,
    openFolderFailed: (reason) => `打开文件夹失败：${reason}`,
    openPathFailed: (reason) => `无法打开：${reason}`,
    imageUnavailable: '无法读取这张图片',
    switchedTo: (name) => `已切换到 ${name}`,
    cannotPreview: (path) => `${path}（无法预览）`,
    noFileAccess:
      '浏览器预览模式无法访问本机文件系统。请运行 `pnpm dev:tauri` 打开桌面窗口，或使用打包后的应用，才能选择电脑上的任意文件夹。',

    closeTabLabel: '关闭',
    switchToLight: '切换到浅色',
    switchToDark: '切换到深色',
    brandTitle: 'InkLet · 学术草稿编辑器',
    appTagline: '学术草稿编辑器',
    resizerHint: '拖动调整宽度',
    showSidebar: '显示侧栏',
    pdfPreview: 'PDF 预览',
    cannotPreviewTitle: '无法预览此文件',
    dropTitle: '松开即打开',
    dropSub: '',
    browserTagline: '浏览器预览 · 无文件访问',

    exportDialogTitle: '导出为 PDF',
    untitledFileName: '未命名',
    newFolderName: '新建文件夹',
    copyName: (base, extension) => `${base} 副本${extension}`,
    guideTitle: '使用指南',
  },
  en: {
    openFolder: 'Choose Folder',
    files: 'Files',
    outline: 'Outline',
    treeEmpty: 'No openable files here',
    outlineEmpty: '(no headings)',
    settings: 'Settings',
    appearance: 'Appearance',
    light: 'Light',
    sepia: 'Sepia',
    slate: 'Slate',
    dark: 'Dark',
    ink: 'Ink',
    mono: 'Mono',
    sage: 'Sage',
    dusk: 'Dusk',
    fontSize: 'Interface size',
    language: 'Interface language',
    done: 'Done',
    save: 'Save',
    discard: "Don't Save",
    cancel: 'Cancel',
    confirm: 'OK',
    overwrite: 'Overwrite',
    reload: 'Reload from disk',
    later: 'Later',
    noFile: 'No file open',
    untitled: 'Untitled',
    readonly: 'Read-only',
    saved: 'Saved',
    unsaved: 'Unsaved',
    saving: 'Saving…',
    diskChanged: 'Changed on disk',
    exportPreparing: 'Preparing…',
    exportRunning: 'Exporting…',
    exportDone: 'Exported',
    exportCancelled: 'Export cancelled',
    saveQuestion: (name) => `Save changes to ${name}?`,
    loseWarning: 'Your changes will be lost if you do not save them.',
    conflictTitle: (name) => `${name} changed on disk`,
    conflictBody: 'Your edits have not been written yet.',
    noDocToExport: 'Open a document before exporting',
    textNoPdf: 'Plain text has no layout to export',
    exportFailed: (reason) => `Export failed: ${reason}`,
    createFailed: (reason) => `Could not create: ${reason}`,
    newWindowNeedsApp: 'New windows need the desktop app',
    tableTitle: 'Insert Table',
    tableRows: 'Rows',
    tableColumns: 'Columns',
    insert: 'Insert',
    codeTitle: 'Insert code block',
    codeLanguage: 'Language',
    codePlain: 'Plain text (no highlighting)',
    newEntryTitle: 'New',
    newEntryKind: 'Type',
    newEntryName: 'Name',
    newEntryFile: 'File',
    newEntryDir: 'Folder',
    create: 'Create',
    newEntry: 'New',
    noWorkspaceForNew: 'Open a folder first',
    rename: 'Rename…',
    duplicate: 'Duplicate',
    copy: 'Copy',
    copyPath: 'Copy Path',
    deleteAction: 'Delete',
    copied: 'Copied',
    duplicated: 'Duplicated',
    copySuffix: 'copy',
    pathCopied: 'Path copied',
    pasteTitle: 'Copy into this folder?',
    pasteBody: (names, where) => `Copy ${names.join(', ')} into "${where}"?`,
    pasteConfirm: 'Confirm',
    pasted: (count) => `Pasted ${count} item${count === 1 ? '' : 's'}`,
    nothingToPaste: 'There is no file on the clipboard',
    terminal: 'Terminal',
    terminalOpen: 'Terminal',
    terminalCollapse: 'Collapse terminal',
    terminalClose: 'Close terminal',
    terminalExited: 'Process exited',
    terminalResizerHint: 'Drag to resize the terminal',
    terminalFailed: (reason) => `Could not open the terminal: ${reason}`,
    deleteConfirm: (name) => `Delete ${name}?`,
    deleteWarning: 'This cannot be undone.',
    fileOpFailed: (reason) => `Failed: ${reason}`,
    editorSize: 'Text size',
    leading: 'Line height',
    paraGap: 'Paragraph gap',
    pageMargin: 'Page margin',
    catEditor: 'Editor',
    catLook: 'Appearance',
    catKeys: 'Shortcuts',
    shortcutCloseTab: 'Close tab',
    shortcutNewWindow: 'New window',
    livePreview: 'Live preview',
    splitView: 'Split view',
    sourceMode: 'Source mode',
    modeLiveShort: 'Live',
    modeSplitShort: 'Split',
    modeSourceShort: 'Source',

    focusMode: 'Focus Mode',
    typewriterMode: 'Typewriter Mode',
    autoSave: 'Auto-Save',
    find: 'Find',
    replace: 'Replace',
    findPlaceholder: 'Find…',
    replacePlaceholder: 'Replace with…',
    matchCase: 'Match case',
    wholeWord: 'Whole word',
    regexpMode: 'Regular expression',
    prevMatch: 'Previous',
    nextMatch: 'Next',
    replaceOne: 'Replace',
    replaceAll: 'Replace All',
    toggleReplace: 'Toggle replace',
    close: 'Close',
    quickOpen: 'Quick Open',
    quickOpenPlaceholder: 'Type a file name, or # to jump to a heading…',
    quickOpenEmpty: 'No matches found',
    quickOpenHintFiles: '↑↓ Select · ↵ Open · Esc Close',
    quickOpenHintHeadings: 'Prefix with # to search headings',
    treeFilterPlaceholder: 'Filter files…',
    clearFilter: 'Clear filter',
    exportHtml: 'Export HTML…',
    exportHtmlDialogTitle: 'Export as HTML',
    exportHtmlDone: 'HTML exported',
    htmlCopied: 'Copied as HTML',
    recentFolders: 'Recent Folders',
    statsTitle: 'Word Count',
    statsWords: 'Words',
    statsChars: 'Characters',
    statsCharsNoSpace: 'No spaces',
    statsLines: 'Lines',
    statsParagraphs: 'Paragraphs',
    statsHeadings: 'Headings',
    statsFormulas: 'Formulas',
    statsReading: 'Reading time',
    statsSelection: 'Selected',
    readingMinutes: (min) => (min === 0 ? '—' : `~${min} min`),
    wordCountShort: (count) => `${count} words`,
    toggleSidebar: 'Toggle sidebar',
    openSettings: 'Settings',
    bold: 'Bold',
    italic: 'Italic',
    inlineCode: 'Inline Code',
    hyperlink: 'Hyperlink',
    mathBlock: 'Math Block',
    insertTable: 'Table…',
    clearFormat: 'Clear Format',
    copyAsHtml: 'Copy as HTML',
    shortcutQuickOpen: 'Quick Open / Headings',
    shortcutFind: 'Find',
    shortcutFindReplace: 'Find & Replace',
    shortcutFocus: 'Focus Mode',
    shortcutTypewriter: 'Typewriter Mode',
    shortcutSidebar: 'Toggle Sidebar',
    shortcutExportPdf: 'Export PDF',
    shortcutBold: 'Bold',
    shortcutItalic: 'Italic',
    shortcutLink: 'Hyperlink',
    shortcutMathBlock: 'Math Block',
    shortcutTable: 'Insert Table',
    shortcutGuide: 'Guide',
    emptyHintOpen: 'Open Folder',
    emptyHintQuickOpen: 'Quick Open',
    emptyHintSettings: 'Preferences',
    globalSearch: 'Search Workspace',
    globalSearchPlaceholder: 'Search text across all files…',
    globalSearchEmpty: 'No matches found',
    globalSearchHint: '↑↓ Select · ↵ Open & jump · Esc Close',
    globalSearchCount: (count) => `${count} hits`,
    imageAssetDir: 'Image folder',
    imagePasted: (rel) => `Saved image to ${rel}`,
    exportTitle: 'Export Document',
    exportFormat: 'Format',
    exportStyle: 'Style',
    exportStylePrint: 'Academic Print',
    exportStyleTheme: 'Match Theme',
    exportPaper: 'Paper Size',
    exportToc: 'Include Table of Contents',
    exportPageNumbers: 'Show Page Numbers',
    exportRun: 'Export…',
    exportTexDone: 'LaTeX exported',
    exportDocxDone: 'Word document exported',
    tabCloseOthers: 'Close Others',
    tabCloseRight: 'Close to the Right',
    tabCopyRelPath: 'Copy Relative Path',
    tabReveal: 'Reveal in File Manager',
    customThemes: 'Custom CSS Themes',
    openThemesDir: 'Open Folder',
    refreshThemes: 'Refresh',
    customThemesEmpty: 'Drop .css files overriding --ink-* variables here',
    externalReloaded: (name) => `${name} was updated on disk and reloaded`,
    externalConflict: (name) => `${name} changed on disk (unsaved edits kept)`,
    insertMermaid: 'Mermaid Diagram',
    insertCallout: 'Callout / Theorem',
    shortcutGlobalSearch: 'Search Workspace',

    charCount: (count) => `${count} characters`,
    parseTime: (ms) => `parsed in ${ms}ms`,
    headingCount: (count) => `${count} headings`,
    macroCount: (count) => `${count} macros`,
    noDiagnostics: '✓ No problems',
    diagnosticRow: (line, message) => `line ${line} · ${message}`,
    diagMessages: {
      BadMath: 'Display maths is not closed',
      BadFrontMatter: 'Front matter could not be parsed',
      BadMacroDefinition: 'Malformed macro definition',
      UnknownMacro: 'Unknown macro',
      UnconvertibleSyntax: 'Syntax that cannot be converted',
    },

    openFileFailed: (reason) => `Could not open the file: ${reason}`,
    openFolderFailed: (reason) => `Could not open the folder: ${reason}`,
    openPathFailed: (reason) => `Could not open: ${reason}`,
    imageUnavailable: 'This image could not be read',
    switchedTo: (name) => `Switched to ${name}`,
    cannotPreview: (path) => `${path} (cannot preview)`,
    noFileAccess:
      'The browser preview has no filesystem access. Run `pnpm dev:tauri` for the desktop window, or use the packaged app, to open any folder on this computer.',

    closeTabLabel: 'Close',
    switchToLight: 'Switch to light',
    switchToDark: 'Switch to dark',
    brandTitle: 'InkLet · academic drafts',
    appTagline: 'academic drafts',
    resizerHint: 'Drag to resize',
    showSidebar: 'Show sidebar',
    pdfPreview: 'PDF preview',
    cannotPreviewTitle: 'This file cannot be previewed',
    dropTitle: 'Release to open',
    dropSub: '',
    browserTagline: 'Browser preview · no filesystem access',

    exportDialogTitle: 'Export as PDF',
    untitledFileName: 'Untitled',
    newFolderName: 'New folder',
    copyName: (base, extension) => `${base} copy${extension}`,
    guideTitle: 'Guide',
  },
};
