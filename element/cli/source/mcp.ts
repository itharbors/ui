'use strict';

import type { Readable, Writable } from 'stream';
import { MCP_RESOURCE_DEFINITIONS, MCP_TOOL_DEFINITIONS } from './manifest';
import { assembleBlueprints } from './assemble';
import { applyDensity, composeKit, searchAll } from './search';
import {
    getBlueprint,
    getComponentContract,
    getThemesContract,
    getTokensContract,
    listBlueprints,
    loadContractStore,
    suggestClosestComponents,
} from './store';
import type { ContractStore } from './types';

type FramingMode = 'ndjson' | 'content-length';

interface JsonRpcRequest {
    jsonrpc?: string;
    id?: string | number | null;
    method?: string;
    params?: any;
}

interface JsonRpcResponse {
    jsonrpc: '2.0';
    id: string | number | null;
    result?: any;
    error?: {
        code: number;
        message: string;
        data?: any;
    };
}

const SUPPORTED_PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

function makeResult(id: string | number | null, result: any): JsonRpcResponse {
    return {
        jsonrpc: '2.0',
        id,
        result,
    };
}

function makeError(id: string | number | null, code: number, message: string, data?: any): JsonRpcResponse {
    return {
        jsonrpc: '2.0',
        id,
        error: {
            code,
            message,
            ...(data !== undefined ? { data } : {}),
        },
    };
}

function makeToolPayload(payload: any, isError = false) {
    return {
        content: [
            {
                type: 'text',
                text: JSON.stringify(payload, null, 2),
            },
        ],
        structuredContent: payload,
        isError,
    };
}

export function handleMcpRequest(store: ContractStore, req: JsonRpcRequest): JsonRpcResponse | null {
    if (!req || typeof req !== 'object' || typeof req.method !== 'string') {
        const id = req && typeof req === 'object' && 'id' in req ? (req.id ?? null) : null;
        return makeError(id, -32600, 'Invalid JSON-RPC 2.0 request object.');
    }

    const isNotification = !('id' in req) || req.id === undefined;
    const id = req.id ?? null;
    const method = req.method;
    const params = req.params || {};

    // Notifications (such as notifications/initialized, notifications/cancelled) emit no response
    if (isNotification || method.startsWith('notifications/')) {
        return null;
    }

    switch (method) {
        case 'initialize': {
            const requestedVersion =
                typeof params.protocolVersion === 'string' ? params.protocolVersion : '2024-11-05';
            const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requestedVersion)
                ? requestedVersion
                : '2024-11-05';
            return makeResult(id, {
                protocolVersion,
                capabilities: {
                    tools: { listChanged: false },
                    resources: { subscribe: false, listChanged: false },
                },
                serverInfo: {
                    name: '@itharbors/ui-cli',
                    version: store.cliVersion,
                },
                instructions:
                    'Zero-dependency @itharbors/ui Web Components contract server. Only use the 15 registered <v-*> elements. Never pierce Shadow DOM; customize via --ui-* tokens, ::part(), <slot>, or registerStyle(). Bind <v-graph> events directly on the <v-graph> host (bubbles: false).',
            });
        }

        case 'ping': {
            return makeResult(id, {});
        }

        case 'tools/list': {
            return makeResult(id, {
                tools: MCP_TOOL_DEFINITIONS,
            });
        }

        case 'tools/call': {
            const toolName = typeof params.name === 'string' ? params.name : '';
            const args = params.arguments && typeof params.arguments === 'object' ? params.arguments : {};

            switch (toolName) {
                case 'ui_search': {
                    const query = typeof args.query === 'string' ? args.query.trim() : '';
                    if (!query) {
                        return makeResult(id, makeToolPayload({ error: 'Missing required string parameter "query".' }, true));
                    }
                    const limit = typeof args.limit === 'number' ? args.limit : undefined;
                    return makeResult(id, makeToolPayload(searchAll(store, query, { limit })));
                }

                case 'ui_get_component': {
                    const rawName =
                        args.tagOrName ?? args.tag ?? args.name ?? args.component ?? '';
                    const tagOrName = String(rawName).trim();
                    if (!tagOrName) {
                        return makeResult(
                            id,
                            makeToolPayload({ error: 'Missing required string parameter "tagOrName".' }, true),
                        );
                    }
                    const comp = getComponentContract(store, tagOrName);
                    if (!comp) {
                        return makeResult(
                            id,
                            makeToolPayload(
                                {
                                    error: `Unknown custom element "${tagOrName}". Only 15 registered <v-*> elements exist.`,
                                    suggestions: suggestClosestComponents(store, tagOrName),
                                },
                                true,
                            ),
                        );
                    }
                    return makeResult(id, makeToolPayload(comp));
                }

                case 'ui_get_tokens': {
                    const category = typeof args.category === 'string' ? args.category : undefined;
                    return makeResult(
                        id,
                        makeToolPayload({
                            ...getTokensContract(store, category),
                            themes: getThemesContract(store),
                        }),
                    );
                }

                case 'ui_list_blueprints': {
                    return makeResult(
                        id,
                        makeToolPayload({
                            totalBlueprints: store.blueprints.length,
                            blueprints: listBlueprints(store),
                        }),
                    );
                }

                case 'ui_get_blueprint': {
                    const bpId = String(args.id ?? args.blueprintId ?? '').trim();
                    if (!bpId) {
                        return makeResult(id, makeToolPayload({ error: 'Missing required string parameter "id".' }, true));
                    }
                    const bp = getBlueprint(store, bpId);
                    if (!bp) {
                        return makeResult(
                            id,
                            makeToolPayload(
                                {
                                    error: `Unknown blueprint "${bpId}".`,
                                    availableBlueprints: store.blueprints.map((b) => b.id),
                                },
                                true,
                            ),
                        );
                    }
                    if (args.additionalIds !== undefined || args.layout !== undefined) {
                        const extra = args.additionalIds === undefined ? [] : args.additionalIds;
                        if (!Array.isArray(extra) || extra.some(id => typeof id !== 'string')) {
                            return makeResult(id, makeToolPayload({ error: 'Expected additionalIds to be a string array.' }, true));
                        }
                        try {
                            const assembly = assembleBlueprints(store.blueprints, [bp.id, ...extra], args.layout, args.density);
                            return makeResult(id, makeToolPayload(assembly));
                        } catch (error) {
                            return makeResult(id, makeToolPayload({ error: (error as Error).message }, true));
                        }
                    }
                    const configured = { ...bp };
                    const densityError = applyDensity(configured, args.density);
                    if (densityError) return makeResult(id, makeToolPayload({ error: densityError }, true));
                    return makeResult(id, makeToolPayload(configured));
                }

                case 'ui_compose_kit': {
                    const intent = typeof args.intent === 'string' ? args.intent.trim() : '';
                    if (!intent) {
                        return makeResult(id, makeToolPayload({ error: 'Missing required string parameter "intent".' }, true));
                    }
                    const skin = typeof args.skin === 'string' ? args.skin : undefined;
                    const kit = composeKit(store, intent, { skin });
                    const densityError = applyDensity(kit, args.density);
                    if (densityError) return makeResult(id, makeToolPayload({ error: densityError }, true));
                    return makeResult(id, makeToolPayload(kit));
                }

                default:
                    return makeError(id, -32602, `Unknown tool "${toolName}".`);
            }
        }

        case 'resources/list': {
            return makeResult(id, {
                resources: MCP_RESOURCE_DEFINITIONS,
            });
        }

        case 'resources/templates/list': {
            return makeResult(id, {
                resourceTemplates: [],
            });
        }

        case 'resources/read': {
            const uri = typeof params.uri === 'string' ? params.uri.trim() : '';
            if (uri === 'ui://contract/llms.txt') {
                return makeResult(id, {
                    contents: [
                        {
                            uri,
                            mimeType: 'text/plain',
                            text: store.rawLlmsTxt,
                        },
                    ],
                });
            }
            if (uri === 'ui://contract/custom-elements.json') {
                return makeResult(id, {
                    contents: [
                        {
                            uri,
                            mimeType: 'application/json',
                            text: store.rawCemJson,
                        },
                    ],
                });
            }
            if (uri === 'ui://contract/blueprints.json') {
                return makeResult(id, {
                    contents: [
                        {
                            uri,
                            mimeType: 'application/json',
                            text: store.rawBlueprintsJson,
                        },
                    ],
                });
            }
            return makeError(id, -32602, `Unknown resource URI "${uri}".`);
        }

        default:
            return makeError(id, -32601, `Method not found: "${method}".`);
    }
}

function writeFramedMessage(output: Writable, payload: JsonRpcResponse | JsonRpcResponse[], framing: FramingMode) {
    const json = JSON.stringify(payload);
    if (framing === 'content-length') {
        const byteLen = Buffer.byteLength(json, 'utf8');
        output.write(`Content-Length: ${byteLen}\r\n\r\n${json}`);
    } else {
        output.write(`${json}\n`);
    }
}

/**
 * Starts the stdio MCP Server supporting both:
 *   1. Newline-delimited JSON-RPC 2.0 (standard MCP stdio transport)
 *   2. Content-Length: <bytes>\r\n\r\n<json> header framing
 */
export function startMcpServer(options: {
    cwd?: string;
    store?: ContractStore;
    input?: Readable;
    output?: Writable;
} = {}): Promise<void> {
    const store = options.store || loadContractStore({ cwd: options.cwd });
    const input = options.input || process.stdin;
    const output = options.output || process.stdout;

    return new Promise((resolve) => {
        let buffer: Buffer = Buffer.alloc(0);

        const dispatchJsonPayload = (rawJson: string, framing: FramingMode) => {
            let parsed: any;
            try {
                parsed = JSON.parse(rawJson);
            } catch (err: any) {
                writeFramedMessage(
                    output,
                    makeError(null, -32700, `Parse error: ${err?.message || 'Invalid JSON'}`),
                    framing,
                );
                return;
            }

            if (Array.isArray(parsed)) {
                const responses = parsed
                    .map((item) => handleMcpRequest(store, item))
                    .filter((res): res is JsonRpcResponse => res !== null);
                if (responses.length > 0) {
                    writeFramedMessage(output, responses, framing);
                }
                return;
            }

            const response = handleMcpRequest(store, parsed);
            if (response !== null) {
                writeFramedMessage(output, response, framing);
            }
        };

        const drainBuffer = () => {
            while (buffer.length > 0) {
                // Trim leading CR/LF whitespace between frames
                let leading = 0;
                while (leading < buffer.length && (buffer[leading] === 0x0d || buffer[leading] === 0x0a)) {
                    leading += 1;
                }
                if (leading > 0) {
                    buffer = buffer.subarray(leading);
                    if (buffer.length === 0) return;
                }

                // Detect LSP / vscode-jsonrpc header framing (Content-Length or leading Content-Type header)
                const headPreview = buffer.subarray(0, Math.min(buffer.length, 64)).toString('ascii');
                const nlIdx = buffer.indexOf(0x0a);

                // Wait if an incomplete header prefix (e.g. "Content-") arrived without a newline yet
                if (
                    nlIdx === -1 &&
                    /^(?:c|co|con|cont|conte|conten|content(?:-[a-z]*)?\s*)$/i.test(headPreview)
                ) {
                    return;
                }

                if (/^(?:content-length|content-type)\s*:/i.test(headPreview)) {
                    const crlfIdx = buffer.indexOf('\r\n\r\n');
                    const lfIdx = buffer.indexOf('\n\n');
                    let headerEnd = -1;
                    let sepLen = 0;

                    if (crlfIdx !== -1 && (lfIdx === -1 || crlfIdx < lfIdx)) {
                        headerEnd = crlfIdx;
                        sepLen = 4;
                    } else if (lfIdx !== -1) {
                        headerEnd = lfIdx;
                        sepLen = 2;
                    }

                    if (headerEnd === -1) {
                        // Wait for complete header block
                        return;
                    }

                    const headerStr = buffer.subarray(0, headerEnd).toString('ascii');
                    const lenMatch = headerStr.match(/(?:^|\r?\n)content-length\s*:\s*(\d+)/i);
                    if (!lenMatch) {
                        buffer = buffer.subarray(headerEnd + sepLen);
                        writeFramedMessage(output, makeError(null, -32700, 'Missing Content-Length header value'), 'content-length');
                        continue;
                    }

                    const contentLength = Number(lenMatch[1]);
                    const bodyStart = headerEnd + sepLen;
                    if (buffer.length < bodyStart + contentLength) {
                        // Wait for remaining payload bytes
                        return;
                    }

                    const bodyStr = buffer.subarray(bodyStart, bodyStart + contentLength).toString('utf8');
                    buffer = buffer.subarray(bodyStart + contentLength);
                    dispatchJsonPayload(bodyStr, 'content-length');
                    continue;
                }

                // Otherwise parse newline-delimited JSON-RPC message (MCP standard stdio transport)
                if (nlIdx === -1) {
                    // Wait for newline terminator
                    return;
                }

                const lineStr = buffer.subarray(0, nlIdx).toString('utf8').trim();
                buffer = buffer.subarray(nlIdx + 1);
                if (lineStr.length > 0) {
                    dispatchJsonPayload(lineStr, 'ndjson');
                }
            }
        };

        const onData = (chunk: Buffer | string) => {
            const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, 'utf8');
            buffer = buffer.length === 0 ? buf : Buffer.concat([buffer, buf]);
            drainBuffer();
        };

        const onEnd = () => {
            // Flush trailing un-terminated NDJSON line on EOF if present
            const trailing = buffer.toString('utf8').trim();
            if (trailing.startsWith('{') || trailing.startsWith('[')) {
                dispatchJsonPayload(trailing, 'ndjson');
            }
            cleanup();
            resolve();
        };

        const cleanup = () => {
            input.off('data', onData);
            input.off('end', onEnd);
            input.off('close', onEnd);
        };

        input.on('data', onData);
        input.on('end', onEnd);
        input.on('close', onEnd);
        if (typeof (input as any).resume === 'function') {
            input.resume();
        }
    });
}
