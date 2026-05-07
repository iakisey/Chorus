const WebSocket = require('ws');
const pty = require('node-pty');
const http = require('http');
const fs = require('fs');

const server = http.createServer();
const wss = new WebSocket.Server({ server });

console.log("Starting Standalone Terminal Server on port 3001...");

wss.on('connection', (ws, req) => {
  const params = new URLSearchParams(req.url.split('?')[1]);
  const terminalId = params.get('terminalId') || 'default';
  const cwd = params.get('cwd') || process.cwd();

  console.log(`New terminal session request: ${terminalId}`);

  // Use absolute paths to avoid posix_spawnp issues
  let shell = process.platform === 'win32' ? 'powershell.exe' : '/bin/bash';
  if (process.platform === 'darwin' && fs.existsSync('/bin/zsh')) {
    shell = '/bin/zsh';
  }

  try {
    const ptyProcess = pty.spawn(shell, ["-l"], {
      name: 'xterm-color',
      cols: 80,
      rows: 24,
      cwd: cwd,
      env: {
        ...process.env,
        HOME: process.env.HOME || `/Users/${process.env.USER || 'iakiseyx'}`,
        USER: process.env.USER || 'iakiseyx',
        PATH: `/opt/homebrew/bin:/opt/homebrew/sbin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:${process.env.PATH || ''}`,
        PYENV_ROOT: `${process.env.HOME || '/Users/iakiseyx'}/.pyenv`,
        TERM: 'xterm-256color',
        COLORTERM: 'truecolor',
        SHELL: shell
      }
    });

    ws.on('message', (message) => {
      try {
        const data = message.toString();
        // Check for resize event (JSON with type: 'resize')
        if (data.startsWith('{') && data.includes('"resize"')) {
          const msg = JSON.parse(data);
          if (msg.type === 'resize' && msg.cols && msg.rows) {
            ptyProcess.resize(
              Math.max(2, Math.min(msg.cols, 300)),
              Math.max(2, Math.min(msg.rows, 100))
            );
            return;
          }
        }
        ptyProcess.write(data);
      } catch (e) {}
    });

    ptyProcess.onData((data) => {
      try {
        ws.send(data);
      } catch (e) {}
    });

    ptyProcess.onExit(({ exitCode }) => {
      console.log(`Terminal ${terminalId} exited with code ${exitCode}`);
      try { ws.close(); } catch (e) {}
    });

    ws.on('close', () => {
      try { ptyProcess.kill(); } catch (e) {}
      console.log(`Connection closed for ${terminalId}`);
    });

    ws.on('error', (err) => {
      console.error(`WebSocket error for ${terminalId}:`, err);
      try { ptyProcess.kill(); } catch (e) {}
    });

  } catch (err) {
    console.error(`Failed to spawn PTY for ${terminalId}:`, err);
    ws.send(`\r\n\x1b[31m[Error: Failed to spawn shell: ${err.message}]\x1b[0m\r\n`);
    ws.close();
  }
});

server.listen(3001, () => {
  console.log("Terminal Server is running at ws://localhost:3001");
});
