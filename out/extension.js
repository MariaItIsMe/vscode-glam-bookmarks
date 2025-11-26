"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.activate = activate;
exports.deactivate = deactivate;
const vscode = __importStar(require("vscode"));
const COLORS = [
    { backgroundColor: 'rgba(255,105,180,0.35)', overviewRulerColor: 'rgba(255,105,180,0.9)', emoji: '💖' },
    { backgroundColor: 'rgba(135,206,250,0.35)', overviewRulerColor: 'rgba(135,206,250,0.9)', emoji: '💎' },
    { backgroundColor: 'rgba(221,160,221,0.35)', overviewRulerColor: 'rgba(221,160,221,0.9)', emoji: '🌸' },
    { backgroundColor: 'rgba(255,215,0,0.30)', overviewRulerColor: 'rgba(255,215,0,0.9)', emoji: '⭐' }
];
class BookmarkItem extends vscode.TreeItem {
    constructor(bookmark) {
        const color = COLORS[bookmark.colorIndex % COLORS.length];
        const relative = vscode.workspace.asRelativePath(bookmark.uri.fsPath);
        const label = `${color.emoji} ${relative}:${bookmark.line + 1}`;
        super(label, vscode.TreeItemCollapsibleState.None);
        this.bookmark = bookmark;
        this.tooltip = `${bookmark.uri.fsPath}:${bookmark.line + 1}`;
        this.command = {
            command: 'glamBookmarks.open',
            title: 'Open bookmark',
            arguments: [bookmark]
        };
    }
}
class BookmarksProvider {
    constructor() {
        this._onDidChangeTreeData = new vscode.EventEmitter();
        this.onDidChangeTreeData = this._onDidChangeTreeData.event;
        this.bookmarks = [];
        this.decorations = COLORS.map((c) => vscode.window.createTextEditorDecorationType({
            isWholeLine: true,
            backgroundColor: c.backgroundColor,
            overviewRulerColor: c.overviewRulerColor,
            overviewRulerLane: vscode.OverviewRulerLane.Right,
            borderWidth: '0 0 0 3px',
            borderStyle: 'solid',
            borderColor: c.overviewRulerColor
        }));
    }
    getTreeItem(element) {
        return element;
    }
    getChildren() {
        return Promise.resolve(this.bookmarks.map((b) => new BookmarkItem(b)));
    }
    addBookmark() {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showInformationMessage('No active editor');
            return;
        }
        const uri = editor.document.uri;
        const line = editor.selection.active.line;
        const exists = this.bookmarks.some((b) => b.uri.fsPath === uri.fsPath && b.line === line);
        if (exists) {
            return;
        }
        const colorIndex = this.bookmarks.length % COLORS.length;
        this.bookmarks.push({ uri, line, colorIndex });
        this._onDidChangeTreeData.fire();
        this.refreshDecorations();
    }
    removeBookmarkAtCursor() {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }
        const uri = editor.document.uri;
        const line = editor.selection.active.line;
        this.bookmarks = this.bookmarks.filter((b) => !(b.uri.fsPath === uri.fsPath && b.line === line));
        this._onDidChangeTreeData.fire();
        this.refreshDecorations();
    }
    clearAll() {
        this.bookmarks = [];
        this._onDidChangeTreeData.fire();
        this.refreshDecorations();
    }
    async openBookmark(bookmark) {
        const doc = await vscode.workspace.openTextDocument(bookmark.uri);
        const editor = await vscode.window.showTextDocument(doc, { preview: false });
        const position = new vscode.Position(bookmark.line, 0);
        editor.selection = new vscode.Selection(position, position);
        editor.revealRange(new vscode.Range(position, position), vscode.TextEditorRevealType.InCenter);
    }
    refreshDecorations() {
        const editors = vscode.window.visibleTextEditors;
        for (const deco of this.decorations) {
            for (const editor of editors) {
                editor.setDecorations(deco, []);
            }
        }
        for (const editor of editors) {
            const docUri = editor.document.uri.fsPath;
            const rangesPerColor = this.decorations.map(() => []);
            for (const bookmark of this.bookmarks) {
                if (bookmark.uri.fsPath !== docUri) {
                    continue;
                }
                const colorIndex = bookmark.colorIndex % this.decorations.length;
                const line = bookmark.line;
                if (line < 0 || line >= editor.document.lineCount) {
                    continue;
                }
                const lineRange = editor.document.lineAt(line).range;
                rangesPerColor[colorIndex].push(lineRange);
            }
            for (let i = 0; i < this.decorations.length; i++) {
                editor.setDecorations(this.decorations[i], rangesPerColor[i]);
            }
        }
    }
}
function activate(context) {
    const provider = new BookmarksProvider();
    vscode.window.registerTreeDataProvider('bookmarksView', provider);
    context.subscriptions.push(vscode.commands.registerCommand('glamBookmarks.add', () => {
        provider.addBookmark();
    }));
    context.subscriptions.push(vscode.commands.registerCommand('glamBookmarks.removeAtCursor', () => {
        provider.removeBookmarkAtCursor();
    }));
    context.subscriptions.push(vscode.commands.registerCommand('glamBookmarks.clearAll', () => {
        provider.clearAll();
    }));
    context.subscriptions.push(vscode.commands.registerCommand('glamBookmarks.open', (bookmark) => {
        provider.openBookmark(bookmark);
    }));
    context.subscriptions.push(vscode.window.onDidChangeVisibleTextEditors(() => {
        provider.refreshDecorations();
    }));
    provider.refreshDecorations();
}
function deactivate() { }
