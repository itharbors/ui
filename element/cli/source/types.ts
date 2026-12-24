'use strict';

export type SkinId = 'wireframe' | 'modern' | 'cyber' | 'ide';

export interface ComponentAttributeContract {
    name: string;
    type: string;
    default?: string;
    description?: string;
}

export interface ComponentMemberContract {
    kind: 'field' | 'method';
    name: string;
    type?: string;
    readonly?: boolean;
    attribute?: string;
    reflects?: boolean;
    signature?: string;
    returnType?: string;
    inheritedFrom?: string;
    description?: string;
}

export interface ComponentPartContract {
    name: string;
    exported?: boolean;
    description: string;
}

export interface ComponentSlotContract {
    name: string;
    displayName: string;
    description: string;
}

export interface ComponentEventContract {
    name: string;
    detailType: string;
    detailShape: string;
    bubbles: boolean;
    cancelable: boolean;
    isNativeEvent: boolean;
    description: string;
}

export interface ComponentBundleSize {
    ownMinKB: string;
    ownGzipKB: string;
    standaloneGzipKB: string | null;
    budgetGzipKB: string;
}

export interface ComponentImports {
    subpath: string;
    pure: string | null;
    package: string;
}

export interface ComponentContract {
    id: string;
    tagName: string;
    className: string;
    package: string;
    category: string;
    focusModel: string;
    summary: string;
    imports: ComponentImports;
    bundleSize: ComponentBundleSize;
    observedAttributes: string[];
    attributes: ComponentAttributeContract[];
    properties: ComponentMemberContract[];
    methods: ComponentMemberContract[];
    parts: ComponentPartContract[];
    exportparts: string[];
    slots: ComponentSlotContract[];
    reflectedStates: string[];
    events: ComponentEventContract[];
    guardrails: string[];
}

export interface DesignTokenContract {
    name: string;
    light: string;
    dark: string;
    category: string;
}

export interface ThemePresetContract {
    id: SkinId;
    name: string;
    layer: string;
    cssImport: string | null;
    switcherImport: string;
    runtimeCall: string;
    gzipKB: string;
    summary: string;
    bestFor: string[];
}

export interface BlueprintContract {
    densities?: string[];
    id: string;
    title: string;
    titleZh: string;
    category: string;
    recommendedSkin: SkinId;
    estimatedGzipKB: string;
    summary: string;
    summaryZh: string;
    keywords: string[];
    synonyms: {
        en: string[];
        zh: string[];
    };
    packages: string[];
    imports: string[];
    elements: string[];
    elementRoles: Record<string, string>;
    guardrails: string[];
    code: string;
}

export type SearchHitKind = 'component' | 'blueprint' | 'token' | 'theme';

export interface SearchHit {
    kind: SearchHitKind;
    id: string;
    title: string;
    score: number;
    summary: string;
    matchedTerms: string[];
    package?: string;
    importPath?: string;
    gzipKB?: string;
}

export interface SearchResult {
    query: string;
    tokens: string[];
    expandedTerms: string[];
    totalHits: number;
    counts: Record<SearchHitKind, number>;
    results: SearchHit[];
}

export interface ComposedElementRole {
    tagName: string;
    className: string;
    package: string;
    import: string;
    focusModel: string;
    ownGzipKB: string;
    role: string;
    keyAttributes: string[];
    keyMethodsOrProperties: string[];
    keyEvents: string[];
}

export interface CompositionKit {
    densities?: string[];
    intent: string;
    detectedKeywords: string[];
    recommendedSkin: {
        id: SkinId;
        name: string;
        cssImport: string;
        switcherCall: string;
        reason: string;
    };
    primaryBlueprint: {
        id: string;
        title: string;
        titleZh: string;
        score: number;
        summary: string;
        estimatedGzipKB: string;
    };
    alternativeBlueprints: Array<{
        id: string;
        title: string;
        score: number;
    }>;
    packages: string[];
    installCommand: string;
    imports: string[];
    elements: ComposedElementRole[];
    guardrails: string[];
    starterCode: string;
}

export interface InitFileReport {
    file: string;
    relativePath: string;
    action: 'created' | 'appended' | 'updated' | 'unchanged';
    skin: SkinId;
}

export interface InitResult {
    targetDir: string;
    skin: SkinId;
    markers: {
        start: string;
        end: string;
    };
    files: InitFileReport[];
}

export interface ContractStore {
    cliVersion: string;
    schemaVersion: string;
    contractSource: 'bundled-snapshot' | 'local-node_modules' | 'local-workspace';
    cwd: string;
    detectedVersions: Record<string, string>;
    packageSizes: Record<string, any>;
    elements: ComponentContract[];
    elementsByTag: Map<string, ComponentContract>;
    tokens: DesignTokenContract[];
    themes: ThemePresetContract[];
    blueprints: BlueprintContract[];
    blueprintsById: Map<string, BlueprintContract>;
    rawCemJson: string;
    rawBlueprintsJson: string;
    rawLlmsTxt: string;
}
