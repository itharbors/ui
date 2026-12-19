'use strict';

const { join } = require('path');
const { spawn } = require('child_process');

spawn('npx', ['tsc', '-w'], {
    stdio: [0, 1, 2],
    cwd: join(__dirname, '..'),
});
