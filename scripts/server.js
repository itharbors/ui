'use strict';

const PORT = Number(process.env.PORT) || 4000;

const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const ROOT = path.join(__dirname, '..');
const HTMLPath = path.join(__dirname, './server/index.html');

app.use('/behaviors', express.static(path.join(ROOT, 'element/primitives/behaviors')));
app.use('/public', express.static(path.join(__dirname, './server/public')));

// Mount element example, bundle & CEM files so direct links & ES module imports keep working
const elementDir = path.join(ROOT, 'element');
for (const name of fs.readdirSync(elementDir)) {
    const pkgDir = path.join(elementDir, name);
    if (!fs.statSync(pkgDir).isDirectory()) continue;
    const example = path.join(pkgDir, 'example');
    const bundle = path.join(pkgDir, 'bundle');
    const cemPath = path.join(pkgDir, 'custom-elements.json');
    if (fs.existsSync(example)) app.use(`/${name}`, express.static(example));
    if (fs.existsSync(bundle)) app.use(`/${name}`, express.static(bundle));
    if (fs.existsSync(cemPath)) {
        app.get(`/${name}/custom-elements.json`, (_req, res) => {
            res.type('application/json; charset=utf-8').sendFile(cemPath);
        });
    }
}

app.get('/favicon.ico', (_req, res) => {
    res.status(204).end();
});

app.get('/llms.txt', (_req, res) => {
    res.type('text/plain; charset=utf-8').sendFile(path.join(ROOT, 'llms.txt'));
});

app.get('/custom-elements.json', (_req, res) => {
    res.type('application/json; charset=utf-8').sendFile(path.join(ROOT, 'custom-elements.json'));
});

app.get('/blueprints.json', (_req, res) => {
    res.type('application/json; charset=utf-8').sendFile(path.join(ROOT, 'blueprints.json'));
});

app.get('/', (_req, res) => {
    res.sendFile(HTMLPath);
});

app.listen(PORT, async () => {
    console.log(`Static server listening on port ${PORT}!`);
    if (!process.env.NO_OPEN) {
        const open = await import('open');
        open.default(`http://localhost:${PORT}`);
    }
});
