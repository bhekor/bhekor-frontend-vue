// Only the fixed bootstrap runs in the opaque frame. Source is transferred
// as data and compiled by a disposable worker with no DOM or network access.
const bootstrap = `<!doctype html>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; worker-src blob:; connect-src 'none'">
<script>
addEventListener('message', event => {
    if (event.source !== parent) return;
    const port = event.ports[0];
    const prefix = 'console.log = (...args) => postMessage(args.map(String).join(" ").slice(0,2000)); console.warn = console.error = console.log;\\n';
    const url = URL.createObjectURL(new Blob([prefix, event.data, '\\n;postMessage(null)'], {type:'text/javascript'}));
    const worker = new Worker(url);
    let output = '';
    worker.onmessage = ({data}) => {
        if (data === null) port.postMessage(output || 'Completed without output.');
        else if (typeof data === 'string') output = (output + data + '\\n').slice(0,4000);
    };
    worker.onerror = e => port.postMessage(e.message || 'Script failed.');
}, {once:true});
</script>`;

export function runIsolatedScript(source: string, report: (result: string) => void) {
    const frame = document.createElement('iframe');
    frame.hidden = true;
    frame.setAttribute('sandbox', 'allow-scripts');
    const { port1, port2 } = new MessageChannel();
    const cleanup = () => {
        clearTimeout(timer);
        port1.close();
        frame.remove();
    };
    const finish = (text: string) => {
        cleanup();
        report(text);
    };
    const timer = setTimeout(() => finish('Preview blocked or timed out.'), 3000);
    port1.onmessage = (event) => finish(event.data);
    frame.onload = () => frame.contentWindow?.postMessage(source, '*', [port2]);
    frame.srcdoc = bootstrap;
    document.body.append(frame);
    return cleanup;
}
