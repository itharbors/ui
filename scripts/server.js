'use strict';

const PORT = Number(process.env.PORT) || 4000;

const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const ROOT = path.join(__dirname, '..');
const HTMLPath = path.join(__dirname, './server/index.html');

app.use('/public', express.static(path.join(__dirname, './server/public')));

// Mount element example & bundle directories so direct links & ES module imports keep working
const elementDir = path.join(ROOT, 'element');
for (const name of fs.readdirSync(elementDir)) {
    const example = path.join(elementDir, name, 'example');
    const bundle = path.join(elementDir, name, 'bundle');
    if (fs.existsSync(example)) app.use(`/${name}`, express.static(example));
    if (fs.existsSync(bundle)) app.use(`/${name}`, express.static(bundle));
}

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
