'use strict';

import '/primitives/ui-primitives.esm.js';
import { setSkin, isValidSkin } from '/themes/ui-themes.esm.js';
import { NAV_GROUPS } from './registry.js';
import { renderOverview, renderStyling } from './foundations.js';
import { renderSimpleElementPage } from './simple-page.js';
import { renderGraphStudio } from './engine-graph.js';
import { renderTreeStudio } from './engine-tree.js';
import { renderBlueprintsOverview, renderBlueprintDetailPage } from './blueprints-page.js';

const $sidebar = document.querySelector('#sidebar-nav');
const $search = document.querySelector('#nav-search');
const $viewport = document.querySelector('#viewport');
const $exitStandalone = document.querySelector('#exit-standalone');

const $jsonModal = document.querySelector('#json-modal');
const $jsonArea = document.querySelector('#json-modal-area');
const $jsonStatus = document.querySelector('#json-modal-status');
let modalApplyHandler = null;

function openJsonModal(snapshot, onApply) {
    $jsonArea.value = JSON.stringify(snapshot, null, 2);
    $jsonStatus.textContent = `${Object.keys(snapshot.nodes || {}).length} nodes · ${Object.keys(snapshot.lines || {}).length} lines`;
    modalApplyHandler = onApply;
    $jsonModal.hidden = false;
}

function closeJsonModal() {
    $jsonModal.hidden = true;
    modalApplyHandler = null;
}

document.querySelector('#json-modal-close').addEventListener('click', closeJsonModal);
$jsonModal.addEventListener('click', (e) => { if (e.target === $jsonModal) closeJsonModal(); });
document.querySelector('#json-modal-copy').addEventListener('click', () => {
    navigator.clipboard?.writeText($jsonArea.value).catch(() => {});
    $jsonStatus.textContent = 'Copied to clipboard';
});
document.querySelector('#json-modal-apply').addEventListener('click', () => {
    try {
        const parsed = JSON.parse($jsonArea.value);
        modalApplyHandler?.(parsed);
        closeJsonModal();
    } catch (err) {
        $jsonStatus.textContent = `Invalid JSON: ${err.message}`;
    }
});

// ---- Theme & Skin Persistence ----
function applyTheme(mode) {
    document.documentElement.setAttribute('data-ui-theme', mode);
    document.querySelectorAll('[data-theme]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-theme') === mode));
    try { localStorage.setItem('ui-doc-theme', mode); } catch {}
}

function applySkin(skin) {
    const next = isValidSkin(skin) ? skin : 'wireframe';
    setSkin(next);
    document.querySelectorAll('[data-skin]').forEach((b) => b.classList.toggle('active', b.getAttribute('data-skin') === next));
    try { localStorage.setItem('ui-doc-skin', next); } catch {}
}

document.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => applyTheme(b.getAttribute('data-theme'))));
document.querySelectorAll('[data-skin]').forEach((b) => b.addEventListener('click', () => applySkin(b.getAttribute('data-skin'))));

try {
    const savedTheme = localStorage.getItem('ui-doc-theme');
    if (savedTheme === 'light' || savedTheme === 'dark') applyTheme(savedTheme);
    const savedSkin = localStorage.getItem('ui-doc-skin');
    if (isValidSkin(savedSkin)) applySkin(savedSkin);
} catch {}

// ---- Standalone Toggle ----
function setStandalone(on) {
    document.body.classList.toggle('standalone', on);
    $exitStandalone.hidden = !on;
    const url = new URL(window.location.href);
    if (on) url.searchParams.set('standalone', '1');
    else url.searchParams.delete('standalone');
    window.history.replaceState({}, '', url);
}
document.querySelector('#btn-standalone').addEventListener('click', () => setStandalone(true));
$exitStandalone.addEventListener('click', () => setStandalone(false));
if (new URLSearchParams(window.location.search).get('standalone') === '1') {
    setStandalone(true);
}

// ---- Sidebar Builder & Search ----
function getCurrentRoute() {
    const raw = window.location.hash.replace(/^#/, '');
    if (!raw || raw === '/') return '/overview';
    return raw.startsWith('/') ? raw : `/${raw}`;
}

function renderSidebar(query = '') {
    const q = query.trim().toLowerCase();
    const cur = getCurrentRoute();
    let html = '';
    let matchCount = 0;

    for (const group of NAV_GROUPS) {
        const items = q
            ? group.items.filter((it) => `${it.title} ${it.tag} ${it.keywords}`.toLowerCase().includes(q))
            : group.items;
        if (!items.length) continue;
        matchCount += items.length;
        html += `<div class="nav-group"><div class="nav-group-label">${group.label}</div>`;
        for (const it of items) {
            const active = it.route === cur ? ' active' : '';
            html += `<a class="nav-item${active}" href="#${it.route}"><span>${it.title}</span>${it.tag ? `<span class="nav-tag">${it.tag}</span>` : ''}</a>`;
        }
        html += `</div>`;
    }

    $sidebar.innerHTML = matchCount ? html : `<div class="nav-empty">No elements match "${query}"</div>`;
}

$search.addEventListener('input', () => renderSidebar($search.value));
document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        $search.focus();
        $search.select();
    }
});

// ---- SPA Hash Router ----
let cleanupActiveView = null;

function renderRoute() {
    if (typeof cleanupActiveView === 'function') {
        cleanupActiveView();
        cleanupActiveView = null;
    }

    const route = getCurrentRoute();
    renderSidebar($search.value);
    $viewport.scrollTop = 0;

    if (route === '/overview') {
        cleanupActiveView = renderOverview($viewport);
    } else if (route === '/styling') {
        renderStyling($viewport);
    } else if (route === '/blueprints') {
        cleanupActiveView = renderBlueprintsOverview($viewport, { applySkin, applyTheme });
    } else if (route.startsWith('/blueprints/')) {
        const bpId = route.slice('/blueprints/'.length);
        cleanupActiveView = renderBlueprintDetailPage($viewport, bpId, { applySkin, applyTheme });
    } else if (route === '/elements/graph') {
        renderGraphStudio($viewport, { openJsonModal });
    } else if (route === '/elements/tree') {
        renderTreeStudio($viewport);
    } else if (route.startsWith('/elements/')) {
        const id = route.slice('/elements/'.length);
        renderSimpleElementPage($viewport, id);
    } else {
        window.location.hash = '#/overview';
    }
}

window.addEventListener('hashchange', renderRoute);

if (!window.location.hash) {
    window.location.hash = '#/overview';
} else {
    renderRoute();
}
