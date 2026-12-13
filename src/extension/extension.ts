import { randomBytes } from 'node:crypto'
import { join } from 'node:path'
import * as vscode from 'vscode'
import { OpenRequest, panelHtml, toOpenRequest } from '@/src/extension/extension.mapper'
import { SharkServer } from '@/src/extension/sharkServer.service'
import { installHook } from '@/src/utility/hookInstall.utility'
import { freePort } from '@/src/extension/freePort.utility'
import { DEFAULT_PORT } from '@/src/features/project/project.types'

let server: SharkServer | null = null
let panel: vscode.WebviewPanel | null = null
let status: vscode.StatusBarItem | null = null
let output: vscode.OutputChannel | null = null
let iconPath: vscode.Uri | null = null

function projectFolder(): vscode.WorkspaceFolder | null {
    return vscode.window.activeTextEditor ? (vscode.workspace.getWorkspaceFolder(vscode.window.activeTextEditor.document.uri) ?? null) : (vscode.workspace.workspaceFolders?.[0] ?? null)
}

function showStatus(): void {
    if (!status) return
    const port = server?.runningPort
    status.text = port ? `$(eye) Code Shark :${port}` : '$(eye-closed) Code Shark'
    status.tooltip = port ? 'Open the Code Shark ocean' : 'Start Code Shark and open the ocean'
    status.show()
}

async function openFile(folder: vscode.WorkspaceFolder, request: OpenRequest): Promise<void> {
    const uri = vscode.Uri.joinPath(folder.uri, ...request.path.split(/[\\/]/))
    const range = request.line ? new vscode.Range(request.line - 1, 0, (request.endLine ?? request.line) - 1, 0) : undefined
    await vscode.window.showTextDocument(uri, { selection: range, viewColumn: vscode.ViewColumn.One, preview: true })
}

async function showPanel(folder: vscode.WorkspaceFolder, port: number): Promise<void> {
    if (panel) {
        panel.reveal()
        return
    }
    const external = await vscode.env.asExternalUri(vscode.Uri.parse(`http://localhost:${port}/`))
    panel = vscode.window.createWebviewPanel('codeShark', 'Code Shark', vscode.ViewColumn.Beside, {
        enableScripts: true,
        retainContextWhenHidden: true,
        portMapping: [{ webviewPort: port, extensionHostPort: port }],
    })
    if (iconPath) panel.iconPath = iconPath
    panel.webview.html = panelHtml(external.toString(true), randomBytes(16).toString('hex'))
    panel.webview.onDidReceiveMessage((message) => {
        const request = toOpenRequest(message)
        if (request) openFile(folder, request).catch((error) => output?.appendLine(`Could not open ${request.path}: ${error}`))
    })
    panel.onDidDispose(() => {
        panel = null
    })
}

async function open(): Promise<void> {
    const folder = projectFolder()
    if (!folder || !server) {
        vscode.window.showWarningMessage('Open a project folder first, then run Code Shark: Open.')
        return
    }
    try {
        const wanted = server.runningPort ?? (await freePort(DEFAULT_PORT))
        const external = await vscode.env.asExternalUri(vscode.Uri.parse(`http://localhost:${wanted}/`))
        const port = await server.start(folder.uri.fsPath, wanted, [external.authority.split(':')[0]])
        showStatus()
        await showPanel(folder, port)
    } catch (error) {
        vscode.window.showErrorMessage(error instanceof Error ? error.message : String(error))
        showStatus()
    }
}

function runInTerminal(cliPath: string, args: string[], title: string): void {
    const folder = projectFolder()
    if (!folder) {
        vscode.window.showWarningMessage('Open a project folder first.')
        return
    }
    vscode.window.createTerminal({ name: title, cwd: folder.uri.fsPath, shellPath: process.execPath, shellArgs: [cliPath, ...args], env: { ELECTRON_RUN_AS_NODE: '1', INIT_CWD: folder.uri.fsPath } }).show()
}

function stop(): void {
    server?.stop()
    panel?.dispose()
    showStatus()
}

export function activate(context: vscode.ExtensionContext): void {
    const cliPath = join(context.extensionPath, 'dist', 'cli.js')
    iconPath = vscode.Uri.file(join(context.extensionPath, 'icon.png'))
    output = vscode.window.createOutputChannel('Code Shark')
    server = new SharkServer(cliPath, (line) => output?.appendLine(line))
    status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100)
    status.command = 'codeshark.open'
    showStatus()
    context.subscriptions.push(
        output,
        status,
        vscode.commands.registerCommand('codeshark.open', open),
        vscode.commands.registerCommand('codeshark.setup', () => runInTerminal(cliPath, ['init'], 'Code Shark setup')),
        vscode.commands.registerCommand('codeshark.uninstall', () => runInTerminal(cliPath, ['uninstall'], 'Code Shark uninstall')),
        vscode.commands.registerCommand('codeshark.stop', stop),
        { dispose: stop },
    )
    try {
        installHook(context.extensionPath)
    } catch (error) {
        output.appendLine(`Could not install the hook: ${error instanceof Error ? error.message : String(error)}`)
    }
}

export function deactivate(): void {
    stop()
}
