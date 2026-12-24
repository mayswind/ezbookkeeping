import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const filename = path.join(root, 'third-party-dependencies.json');

function readJson(filename) {
    return JSON.parse(fs.readFileSync(path.join(root, filename), 'utf-8'));
}

function run(command, args, env = process.env) {
    return execFileSync(command, args, {
        cwd: root,
        env, encoding: 'utf-8',
        maxBuffer: 64 * 1024 * 1024
    });
}

function compareVersions(left, right) {
    const parse = version => {
        const match = /^(\d+)\.(\d+)\.(\d+)(?:-([^+]+))?(?:\+.*)?$/.exec(version);

        if (!match) {
            throw new Error(`Unsupported npm version: ${version}`);
        }

        return {
            numbers: match.slice(1, 4).map(Number),
            prerelease: match[4]?.split('.')
        };
    };
    const a = parse(left);
    const b = parse(right);

    for (let index = 0; index < 3; index++) {
        if (a.numbers[index] !== b.numbers[index]) {
            return a.numbers[index] - b.numbers[index];
        }
    }

    if (!a.prerelease || !b.prerelease) {
        return a.prerelease ? -1 : b.prerelease ? 1 : 0;
    }

    for (let index = 0; index < Math.max(a.prerelease.length, b.prerelease.length); index++) {
        const x = a.prerelease[index];
        const y = b.prerelease[index];

        if (x === y) {
            continue;
        }

        if (x === undefined || y === undefined) {
            return x === undefined ? -1 : 1;
        }

        const xNumeric = /^\d+$/.test(x);
        const yNumeric = /^\d+$/.test(y);

        if (xNumeric && yNumeric) {
            return Number(x) - Number(y);
        }

        return xNumeric !== yNumeric ? (xNumeric ? -1 : 1) : (x < y ? -1 : 1);
    }

    return 0;
}

function getGoDependencies() {
    return new Map(Object.entries(JSON.parse(run('go', ['run', 'third-party-dependencies.go', 'tree']))));
}

function buildFrontend(check, analysis) {
    const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ezbookkeeping-dependencies-'));
    const configFile = path.join(directory, 'vite.config.mjs');
    const reportFile = path.join(directory, 'dependencies.json');
    const options = {
        outDir: analysis ? path.join(directory, 'dist') : path.join(root, 'dist'),
        reportFile,
        check
    };

    fs.writeFileSync(configFile, `import configure from ${JSON.stringify(path.join(root, 'vite.config.ts'))};\nexport default environment => configure({ ...environment, thirdPartyDependencies: ${JSON.stringify(options)} });\n`);

    try {
        execFileSync(process.execPath, [path.join(root, 'node_modules/vite/bin/vite.js'), 'build', '--config', configFile], {
            cwd: root,
            env: { ...process.env, NODE_ENV: 'production' },
            stdio: 'inherit'
        });
        return JSON.parse(fs.readFileSync(reportFile, 'utf-8'));
    } finally {
        fs.rmSync(directory, { recursive: true, force: true });
    }
}

function getNpmDependencies(reportFile) {
    const dependencies = reportFile ? JSON.parse(fs.readFileSync(reportFile, 'utf-8')) : buildFrontend(false, true);
    const modules = new Map();

    for (const dependency of dependencies) {
        const previous = modules.get(dependency.name);

        if (!previous || compareVersions(dependency.version, previous) > 0) {
            modules.set(dependency.name, dependency.version);
        }
    }

    return modules;
}

function getLicenseUrl(dependency, version) {
    const pinnedRevision = dependency.type === 'npm' && /^https:\/\/github\.com\/[^/]+\/[^/]+\/blob\/[a-f0-9]{40}\//.test(dependency.licenseUrlTemplate || '');

    if (!dependency.licenseUrlTemplate?.includes('{version}') && !pinnedRevision) {
        throw new Error(`Missing versioned licenseUrlTemplate for ${dependency.package}`);
    }

    // Go pseudo-versions refer to commits; +incompatible is not part of a Git tag.
    const revision = dependency.type === 'go'
        ? version.replace(/\+incompatible$/, '').replace(/^v\d+\.\d+\.\d+-(?:.*[.-])?\d{14}-([a-f0-9]+)$/, '$1')
        : version;

    return dependency.licenseUrlTemplate.replaceAll('{version}', revision);
}

function main(args) {
    const mode = args[0];
    const scope = args[1];

    if (mode === 'build') {
        if (args.length > 2 || (scope && scope !== '--no-dependency-check')) {
            throw new Error('Usage: node third-party-dependencies.mjs build [--no-dependency-check]');
        }

        buildFrontend(scope !== '--no-dependency-check', false);
        return;
    }

    if (!['check', 'update', 'licenses'].includes(mode) || (scope && !['--backend', '--frontend'].includes(scope)) || args.length > 3 || (args.length === 3 && (mode !== 'check' || scope !== '--frontend'))) {
        throw new Error('Usage: node third-party-dependencies.mjs <check|update> [--backend|--frontend], build [--no-dependency-check], or licenses');
    }

    const dependencies = readJson('third-party-dependencies.json');

    if (mode === 'licenses') {
        const licenses = dependencies.map(dependency => ({
            name: dependency.name,
            copyright: dependency.copyright,
            url: dependency.url,
            license: dependency.license,
            licenseUrl: getLicenseUrl(dependency, dependency.version)
        }));
        console.log(JSON.stringify(licenses));
        return;
    }

    const trees = new Map();

    if (scope !== '--frontend') {
        trees.set('go', getGoDependencies());
    }

    if (scope !== '--backend') {
        trees.set('npm', getNpmDependencies(args[2]));
    }

    const errors = [];
    const seen = new Set();
    const updates = [];

    for (const dependency of dependencies) {
        if (!['go', 'npm'].includes(dependency.type)) {
            errors.push(`Invalid dependency type: ${dependency.type} (${dependency.name})`);
            continue;
        }

        if (!trees.has(dependency.type)) {
            continue;
        }

        const key = `${dependency.type}:${dependency.package}`;
        const version = trees.get(dependency.type).get(dependency.package);

        if (seen.has(key)) {
            errors.push(`Duplicate entry: ${key}`);
        }

        seen.add(key);

        if (!version) {
            errors.push(`Not in production dependency tree: ${key}`);
            continue;
        }

        const licenseUrl = getLicenseUrl(dependency, version);

        if (mode === 'check' && dependency.version !== version) {
            errors.push(`Version mismatch: ${key} (listed ${dependency.version}, expected ${version}; expected URL ${licenseUrl})`);
        }

        updates.push({ dependency, version });
    }

    for (const [type, tree] of trees) {
        for (const name of tree.keys()) {
            if (!seen.has(`${type}:${name}`)) {
                errors.push(`Missing from third-party-dependencies.json: ${type}:${name}`);
            }
        }
    }

    if (errors.length) {
        throw new Error(errors.join('\n'));
    }

    if (mode === 'update') {
        for (const update of updates) {
            const { dependency, version } = update;

            if (dependency.version !== version && !dependency.licenseUrlTemplate.includes('{version}')) {
                if (!process.env.npm_execpath) {
                    throw new Error('Run npm run update:third-party-dependencies to update pinned release commits.');
                }

                const revision = JSON.parse(run(process.execPath, [process.env.npm_execpath, 'view', `${dependency.package}@${version}`, 'gitHead', '--json']));

                if (!/^[a-f0-9]{40}$/.test(revision || '')) {
                    throw new Error(`Cannot determine the release commit for ${dependency.package}@${version}. Review its repository LICENSE before updating.`);
                }

                update.licenseUrlTemplate = dependency.licenseUrlTemplate.replace(/\/blob\/[a-f0-9]{40}\//, `/blob/${revision}/`);
            }
        }

        for (const { dependency, version, licenseUrlTemplate } of updates) {
            dependency.version = version;

            if (licenseUrlTemplate) {
                dependency.licenseUrlTemplate = licenseUrlTemplate;
            }
        }

        fs.writeFileSync(filename, `${JSON.stringify(dependencies, null, 4)}\n`);
        console.log('Updated third-party dependency versions. Review licenses and copyrights after upgrading.');
    } else {
        console.log('Third-party dependency list and versions match the production dependency trees.');
    }
}

try {
    main(process.argv.slice(2));
} catch (error) {
    console.error(error.message);
    process.exitCode = 1;
}
