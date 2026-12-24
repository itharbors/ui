'use strict';

const { existsSync } = require('fs');
const { join } = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = join(__dirname, '..');

function resolveLocalChromiumExecutable() {
    if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
        return process.env.CHROME_PATH;
    }
    if (
        process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH &&
        existsSync(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH)
    ) {
        return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
    }

    const candidates = [
        // macOS
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
        '/Applications/Chromium.app/Contents/MacOS/Chromium',
        '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        // Linux & GitHub Actions ubuntu-latest
        '/usr/bin/google-chrome',
        '/usr/bin/google-chrome-stable',
        '/usr/bin/chromium',
        '/usr/bin/chromium-browser',
        '/snap/bin/chromium',
        // Windows
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    ];

    for (const p of candidates) {
        if (existsSync(p)) return p;
    }
    return null;
}

async function launchHeadlessChromium(playwrightCore) {
    const executablePath = resolveLocalChromiumExecutable();
    const baseArgs = ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'];
    if (executablePath) {
        return playwrightCore.chromium.launch({
            headless: true,
            executablePath,
            args: baseArgs,
        });
    }
    try {
        return await playwrightCore.chromium.launch({
            headless: true,
            channel: 'chrome',
            args: baseArgs,
        });
    } catch {
        return playwrightCore.chromium.launch({
            headless: true,
            args: baseArgs,
        });
    }
}

module.exports = {
    resolveLocalChromiumExecutable,
    launchHeadlessChromium,
};

if (require.main === module) {
    const execPath = resolveLocalChromiumExecutable();
    console.log(
        `[test:browser] Running headless Chromium E2E & a11y suite (${execPath || 'playwright channel'})...`,
    );
    const child = spawn('npx', ['mocha', './test/browser.e2e.js', '--timeout', '30000'], {
        stdio: [0, 1, 2],
        cwd: ROOT_DIR,
    });
    child.on('exit', (code) => {
        process.exit(code ?? 1);
    });
}
