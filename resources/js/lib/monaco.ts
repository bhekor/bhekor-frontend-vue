import editorWorker from 'monaco-editor/editor/editor.worker?worker&url';
import cssWorker from 'monaco-editor/language/css/css.worker?worker&url';
import htmlWorker from 'monaco-editor/language/html/html.worker?worker&url';
import jsonWorker from 'monaco-editor/language/json/json.worker?worker&url';
import tsWorker from 'monaco-editor/language/typescript/ts.worker?worker&url';
import * as monaco from 'monaco-editor';
import 'monaco-editor/languages/definitions/twig/register';
import '../../../node_modules/monaco-editor/min/vs/editor/editor.main.css';

// Laravel and Vite use different origins in development. A local module
// worker can import the trusted Vite entry over CORS without executing
// any editor content on the page.
function createWorker(entry: string): Worker {
    const url = new URL(entry, import.meta.url);
    if (import.meta.env.DEV && url.origin !== location.origin) {
        const bootstrap = new Blob(['import ' + JSON.stringify(url.href)], { type: 'text/javascript' });
        const local = URL.createObjectURL(bootstrap);
        try {
            return new Worker(local, { type: 'module' });
        } finally {
            URL.revokeObjectURL(local);
        }
    }
    return new Worker(url, { type: 'module' });
}

let configured = false;

export async function loadMonaco(): Promise<typeof monaco> {
    if (!configured) {
        self.MonacoEnvironment = {
            getWorker(_workerId: string, label: string) {
                if (label === 'json') return createWorker(jsonWorker);
                if (label === 'css' || label === 'scss' || label === 'less') return createWorker(cssWorker);
                if (label === 'html' || label === 'handlebars' || label === 'razor') return createWorker(htmlWorker);
                if (label === 'typescript' || label === 'javascript') return createWorker(tsWorker);
                return createWorker(editorWorker);
            },
        };
        monaco.editor.defineTheme('branble-files', {
            base: 'vs-dark',
            inherit: true,
            rules: [
                { token: 'comment', foreground: '6a9955' },
                { token: 'keyword', foreground: 'c586c0' },
                { token: 'string', foreground: 'ce9178' },
                { token: 'tag', foreground: '569cd6' },
                { token: 'attribute.name', foreground: '9cdcfe' },
                { token: 'attribute.value', foreground: 'ce9178' },
                { token: 'delimiter', foreground: 'd4d4d4' },
            ],
            colors: {
                'editor.background': '#1b1b27',
                'editor.foreground': '#e6e6ef',
                'editorLineNumber.foreground': '#6d6d80',
                'editorLineNumber.activeForeground': '#c8c8d8',
                'editor.lineHighlightBackground': '#242433',
                'editor.selectionBackground': '#3d3d58',
                'editorCursor.foreground': '#ffffff',
                'editorGutter.background': '#1b1b27',
                'editorWidget.background': '#232333',
                'editorIndentGuide.background': '#2c2c3c',
            },
        });
        configured = true;
    }

    return monaco;
}

export type MonacoEditor = monaco.editor.IStandaloneCodeEditor;
export type MonacoModel = monaco.editor.ITextModel;
