import * as vscode from 'vscode';

interface GlamColor {
    backgroundColor: string;
    overviewRulerColor: string;
    emoji: string;
}

const COLORS: GlamColor[] = [
    { backgroundColor: 'rgba(255,105,180,0.35)', overviewRulerColor: 'rgba(255,105,180,0.9)', emoji: '💖' },
    { backgroundColor: 'rgba(135,206,250,0.35)', overviewRulerColor: 'rgba(135,206,250,0.9)', emoji: '💎' },
    { backgroundColor: 'rgba(221,160,221,0.35)', overviewRulerColor: 'rgba(221,160,221,0.9)', emoji: '🌸' },
    { backgroundColor: 'rgba(255,215,0,0.30)', overviewRulerColor: 'rgba(255,215,0,0.9)', emoji: '⭐' }
];

interface Bookmark {
    uri: vscode.Uri;
    line: number;
    colorIndex: number;
}

class BookmarkItem extends vscode.TreeItem {
    bookmark: Bookmark;

    constructor(bookmark: Bookmark) {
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

class BookmarksProvider implements vscode.TreeDataProvider<BookmarkItem> {
    private _onDidChangeTreeData: vscode.EventEmitter<BookmarkItem | undefined | void> =
        new vscode.EventEmitter<BookmarkItem | undefined | void>();
    readonly onDidChangeTreeData: vscode.Event<BookmarkItem | undefined | void> =
        this._onDidChangeTreeData.event;

    private bookmarks: Bookmark[] = [];
    private decorations = COLORS.map((c) =>
        vscode.window.createTextEditorDecorationType({
            isWholeLine: true,
            backgroundColor: c.backgroundColor,
            overviewRulerColor: c.overviewRulerColor,
            overviewRulerLane: vscode.OverviewRulerLane.Right,
            borderWidth: '0 0 0 3px',
            borderStyle: 'solid',
            borderColor: c.overviewRulerColor
        })
    );

    getTreeItem(element: BookmarkItem): vscode.TreeItem {
        return element;
    }

    getChildren(): Thenable<BookmarkItem[]> {
        return Promise.resolve(this.bookmarks.map((b) => new BookmarkItem(b)));
    }

    addBookmark(): void {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showInformationMessage('No active editor');
            return;
        }

        const uri = editor.document.uri;
        const line = editor.selection.active.line;

        const exists = this.bookmarks.some(
            (b) => b.uri.fsPath === uri.fsPath && b.line === line
        );
        if (exists) {
            return;
        }

        const colorIndex = this.bookmarks.length % COLORS.length;
        this.bookmarks.push({ uri, line, colorIndex });
        this._onDidChangeTreeData.fire();
        this.refreshDecorations();
    }

    removeBookmarkAtCursor(): void {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            return;
        }

        const uri = editor.document.uri;
        const line = editor.selection.active.line;

        this.bookmarks = this.bookmarks.filter(
            (b) => !(b.uri.fsPath === uri.fsPath && b.line === line)
        );
        this._onDidChangeTreeData.fire();
        this.refreshDecorations();
    }

    clearAll(): void {
        this.bookmarks = [];
        this._onDidChangeTreeData.fire();
        this.refreshDecorations();
    }

    async openBookmark(bookmark: Bookmark): Promise<void> {
        const doc = await vscode.workspace.openTextDocument(bookmark.uri);
        const editor = await vscode.window.showTextDocument(doc, { preview: false });
        const position = new vscode.Position(bookmark.line, 0);
        editor.selection = new vscode.Selection(position, position);
        editor.revealRange(
            new vscode.Range(position, position),
            vscode.TextEditorRevealType.InCenter
        );
    }

    refreshDecorations(): void {
        const editors = vscode.window.visibleTextEditors;

        for (const deco of this.decorations) {
            for (const editor of editors) {
                editor.setDecorations(deco, []);
            }
        }

        for (const editor of editors) {
            const docUri = editor.document.uri.fsPath;

            const rangesPerColor: vscode.Range[][] = this.decorations.map(() => []);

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

export function activate(context: vscode.ExtensionContext) {
    const provider = new BookmarksProvider();

    vscode.window.registerTreeDataProvider('bookmarksView', provider);

    context.subscriptions.push(
        vscode.commands.registerCommand('glamBookmarks.add', () => {
            provider.addBookmark();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('glamBookmarks.removeAtCursor', () => {
            provider.removeBookmarkAtCursor();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('glamBookmarks.clearAll', () => {
            provider.clearAll();
        })
    );

    context.subscriptions.push(
        vscode.commands.registerCommand('glamBookmarks.open', (bookmark: Bookmark) => {
            provider.openBookmark(bookmark);
        })
    );

    context.subscriptions.push(
        vscode.window.onDidChangeVisibleTextEditors(() => {
            provider.refreshDecorations();
        })
    );

    provider.refreshDecorations();
}

export function deactivate() {}