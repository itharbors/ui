#!/usr/bin/env node
'use strict';

const { runCli } = require('../dist/cli');

runCli(process.argv.slice(2)).then(
    (code) => {
        if (typeof code === 'number' && code !== 0) {
            process.exitCode = code;
        }
    },
    (err) => {
        process.stderr.write(`${err && err.message ? err.message : String(err)}\n`);
        process.exitCode = 1;
    },
);
