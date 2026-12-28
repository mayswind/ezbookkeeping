import fs from 'fs';
import { dirname, isAbsolute, resolve } from 'path';
import { fileURLToPath } from 'url';
import { constants, gzipSync } from 'zlib';
import { execFileSync } from 'child_process';

import { type UserConfig, type Plugin, defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue';
import vuetify from 'vite-plugin-vuetify';
import { VitePWA } from 'vite-plugin-pwa';
import Checker from 'vite-plugin-checker';
import { minify } from 'terser';
import git from 'git-rev-sync';

import packageFile from './package.json';
import contributorsFile from './contributors.json';
import thirdPartyDependenciesFile from './third-party-dependencies.json';

const SRC_DIR = resolve(__dirname, './src');
const PUBLIC_DIR = resolve(__dirname, './public');
const BUILD_DIR = resolve(__dirname, './dist',);

interface ThirdPartyDependenciesBuildOptions {
    outDir: string;
    reportFile: string;
    check: boolean;
}

function getLicenseUrl(dependency: typeof thirdPartyDependenciesFile[number], version: string): string {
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

function collectThirdPartyDependencies(options: ThirdPartyDependenciesBuildOptions): { plugin: () => Plugin; verify: Plugin } {
    const dependencies = new Map<string, { name: string; version: string }>();
    const packageCache = new Map<string, { name: string; version: string }>();
    const styleSources = new Set<string>();

    function collectFile(filename: string): void {
        const normalizedFilename = (filename.startsWith('file:') ? fileURLToPath(filename) : filename).replace(/\\/g, '/');

        if (!isAbsolute(normalizedFilename)) {
            return;
        }

        const match = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)(?:\/|$)/.exec(normalizedFilename);

        if (!match) {
            return;
        }

        const packageDirectory = match[1]!;
        let dependency = packageCache.get(packageDirectory);

        if (!dependency) {
            const manifest = JSON.parse(fs.readFileSync(resolve(packageDirectory, 'package.json'), { encoding: 'utf-8' }));

            if (!manifest.name || !manifest.version) {
                throw new Error(`Cannot determine the package and version for ${filename}.`);
            }

            dependency = { name: manifest.name, version: manifest.version };
            packageCache.set(packageDirectory, dependency);
        }

        dependencies.set(`${dependency.name}@${dependency.version}`, dependency);
    }

    function plugin(): Plugin {
        return {
            name: 'collect-third-party-dependencies',
            apply: 'build',
            transform(code, id): void {
                const filename = id.split('?')[0]!;

                if (/\.(css|scss|sass|less|styl|stylus)$/i.test(filename) && code.trim()) {
                    styleSources.add(filename);

                    for (const source of this.getCombinedSourcemap().sources) {
                        if (source) {
                            styleSources.add(source.startsWith('file:') ? source : resolve(dirname(filename), source));
                        }
                    }
                }
            },
            generateBundle(_, bundle): void {
                let hasStyles = false;

                for (const output of Object.values(bundle)) {
                    if (output.type === 'chunk') {
                        for (const [id, module] of Object.entries(output.modules)) {
                            if (module.renderedLength > 0) {
                                collectFile(id);
                            }
                        }
                    } else {
                        hasStyles = hasStyles || output.fileName.endsWith('.css');

                        for (const filename of output.originalFileNames) {
                            collectFile(filename);
                        }
                    }
                }

                // Sass imports are recorded in Vite's CSS source maps, not JavaScript chunks.
                if (hasStyles) {
                    for (const filename of styleSources) {
                        collectFile(filename);
                    }
                }
            }
        };
    }

    const verify: Plugin = {
        name: 'verify-third-party-dependencies',
        apply: 'build',
        closeBundle: {
            order: 'post',
            sequential: true,
            handler(error): void {
                if (error) {
                    return;
                }

                fs.writeFileSync(options.reportFile, JSON.stringify(Array.from(dependencies.values())));

                if (options.check) {
                    execFileSync(process.execPath, [resolve(__dirname, './third-party-dependencies.mjs'), 'check', '--frontend', options.reportFile], { stdio: 'inherit' });
                }
            }
        }
    };

    return { plugin, verify };
}

function injectFramework7CssFile({ htmlFileName, placeHolders }: { htmlFileName: string, placeHolders: { name: string, srcFileName: string, distFileNamePrefix: string }[] }): Plugin[] {
    return [
        {
            name: 'inject-framework7-css-file:serve',
            apply: 'serve',
            enforce: 'post',
            transformIndexHtml(html: string): string {
                for (const placeholder of placeHolders) {
                    html = html.replace(`{{${placeholder.name}}}`, `${placeholder.srcFileName}`);
                }
                return html;
            }
        },
        {
            name: 'inject-framework7-css-file:build',
            apply: 'build',
            enforce: 'post',
            generateBundle(_, bundle): void {
                const placeholderCssFilePathMap: Record<string, string> = {};

                for (const fileName of Object.keys(bundle)) {
                    for (const placeholder of placeHolders) {
                        if (fileName.startsWith(placeholder.distFileNamePrefix)) {
                            placeholderCssFilePathMap[placeholder.name] = fileName;
                            break;
                        }
                    }
                }

                const htmlAsset = bundle[htmlFileName];

                if (!htmlAsset || htmlAsset.type !== 'asset') {
                    return;
                }

                let html = htmlAsset.source as string;

                for (const [placeholder, filePath] of Object.entries(placeholderCssFilePathMap)) {
                    html = html.replace(`{{${placeholder}}}`, `./${filePath}`);
                }

                htmlAsset.source = html;
            }
        }
    ];
}

function minifyWorkerWithTerser(): Plugin {
    const minifyOptionsHash = `terser-${packageFile.devDependencies.terser}-compress-mangle-no-comments`;

    return {
        name: 'minify-worker-with-terser',
        apply: 'build',
        augmentChunkHash(): string {
            return minifyOptionsHash;
        },
        generateBundle(_, bundle): Promise<void> {
            const minifyPromises: Promise<void>[] = [];

            for (const output of Object.values(bundle)) {
                if (output.type !== 'chunk') {
                    continue;
                }

                minifyPromises.push(minify(output.code, {
                    compress: true,
                    format: {
                        comments: false
                    },
                    mangle: true
                }).then(result => {
                    if (!result.code) {
                        throw new Error(`Terser failed to minify worker ${output.fileName}.`);
                    }

                    output.code = result.code;
                    output.map = null;
                }));
            }

            return Promise.all(minifyPromises).then(() => undefined);
        }
    };
}

function compressStaticFiles(outDir: string): Plugin {
    function compressDirectory(directory: string): void {
        for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
            const filePath = resolve(directory, entry.name);

            if (entry.isDirectory()) {
                compressDirectory(filePath);
            } else if (entry.isFile() && /\.(css|csv|eot|html|ico|js|json|png|svg|tsv|ttf|txt)$/i.test(entry.name)) {
                const content = fs.readFileSync(filePath);
                fs.writeFileSync(`${filePath}.gz`, gzipSync(content, { level: constants.Z_BEST_COMPRESSION }));
            }
        }
    }

    return {
        name: 'compress-static-files',
        apply: 'build',
        closeBundle: {
            order: 'post',
            sequential: true,
            handler(): void {
                compressDirectory(outDir);
            }
        }
    };
}

export default defineConfig(environment => {
    const dependencyBuildOptions = (environment as typeof environment & { thirdPartyDependencies?: ThirdPartyDependenciesBuildOptions }).thirdPartyDependencies;
    const buildDirectory = dependencyBuildOptions?.outDir || BUILD_DIR;
    const dependencyCollector = dependencyBuildOptions ? collectThirdPartyDependencies(dependencyBuildOptions) : undefined;
    const licenseContent = fs.readFileSync('./LICENSE', { encoding: 'utf-8' });
    const thirdPartyLicenseContent = JSON.stringify(thirdPartyDependenciesFile.map(dependency => ({
        name: dependency.name,
        copyright: dependency.copyright,
        url: dependency.url,
        license: dependency.license,
        licenseUrl: getLicenseUrl(dependency, dependency.version)
    })));
    const buildUnixTime = process.env['buildUnixTime'] || '';

    const options: UserConfig = {
        root: SRC_DIR,
        publicDir: PUBLIC_DIR,
        base: './',
        define: {
            __EZBOOKKEEPING_IS_PRODUCTION__: process.env['NODE_ENV'] === 'production',
            __EZBOOKKEEPING_VERSION__: JSON.stringify(packageFile.version),
            __EZBOOKKEEPING_BUILD_UNIX_TIME__: JSON.stringify(buildUnixTime),
            __EZBOOKKEEPING_BUILD_COMMIT_HASH__: JSON.stringify(git.short(__dirname)),
            __EZBOOKKEEPING_CONTRIBUTORS__: JSON.stringify(contributorsFile),
            __EZBOOKKEEPING_LICENSE__: JSON.stringify(licenseContent),
            __EZBOOKKEEPING_THIRD_PARTY_LICENSES__: thirdPartyLicenseContent
        },
        plugins: [
            vue({
                template: {
                    compilerOptions: {
                        isCustomElement: tag => tag.includes('swiper-')
                    }
                }
            }),
            vuetify({
                styles: {
                    configFile: 'styles/desktop/settings.scss'
                }
            }),
            injectFramework7CssFile({
                htmlFileName: 'mobile.html',
                placeHolders: [
                    {
                        name: 'framework7-ltr-css-filepath',
                        srcFileName: 'mobile-ltr.scss',
                        distFileNamePrefix: 'css/vendor-framework7-ltr'
                    },
                    {
                        name: 'framework7-rtl-css-filepath',
                        srcFileName: 'mobile-rtl.scss',
                        distFileNamePrefix: 'css/vendor-framework7-rtl'
                    }
                ]
            }),
            Checker({
                vueTsc: true
            }),
            dependencyCollector?.plugin(),
            VitePWA({
                strategies: 'injectManifest',
                srcDir: './',
                filename: 'sw.ts',
                injectRegister: false,
                manifestFilename: 'manifest.json',
                manifest: {
                    name: 'ezBookkeeping',
                    short_name: 'ezBookkeeping',
                    description: 'An open source, powerful, self-hosted personal finance app that is easy to use.',
                    theme_color: '#C67E48',
                    background_color: '#F6F7F8',
                    start_url: './',
                    scope: './',
                    display: 'standalone',
                    related_applications: [],
                    prefer_related_applications: false,
                    icons: [
                        {
                            src: 'img/ezbookkeeping-192.png',
                            sizes: '192x192',
                            type: 'image/png'
                        },
                        {
                            src: 'img/ezbookkeeping-512.png',
                            sizes: '512x512',
                            type: 'image/png'
                        }
                    ],
                    share_target: {
                        action: './__share__image__',
                        method: 'POST',
                        enctype: 'multipart/form-data',
                        params: {
                            files: [
                                {
                                    'name': 'image',
                                    'accept': ['image/*']
                                }
                            ]
                        }
                    }
                },
                injectManifest: {
                    globDirectory: buildDirectory,
                    globPatterns: ['**/*.{js,css,html,ico,png,jpg,jpeg,gif,tiff,bmp,ttf,woff,woff2,svg,eot}'],
                    globIgnores: [
                        'index.html',
                        'mobile.html',
                        'desktop.html',
                        'robots.txt',
                        'img/desktop/*',
                        'fonts/*.eot',
                        'fonts/*.ttf',
                        'fonts/*.svg',
                        'fonts/*.woff',
                        'css/*.css',
                        'js/*.js'
                    ],
                    maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5 MB
                    buildPlugins: {
                        vite: dependencyCollector ? [dependencyCollector.plugin()] : []
                    }
                }
            }),
            dependencyCollector?.verify,
            compressStaticFiles(buildDirectory)
        ],
        worker: {
            plugins: () => [
                ...(dependencyCollector ? [dependencyCollector.plugin()] : []),
                minifyWorkerWithTerser()
            ],
            rolldownOptions: {
                output: {
                    chunkFileNames: 'js/[name]-[hash].js',
                    entryFileNames: chunkInfo => {
                        if (chunkInfo.name === 'editor.worker') {
                            return 'js/sw.monaco-editor-[hash].js';
                        } else if (chunkInfo.name === 'ts.worker') {
                            return 'js/sw.monaco-editor-lang-ts-[hash].js';
                        }

                        return 'js/[name]-[hash].js';
                    }
                }
            }
        },
        dev: {
            sourcemap: {
                css: Boolean(dependencyCollector)
            }
        },
        build: {
            target: [
                'chrome119',
                'edge119',
                'firefox128',
                'safari16.4'
            ],
            minify: 'terser',
            outDir: buildDirectory,
            sourcemap: false,
            assetsInlineLimit: 0,
            emptyOutDir: true,
            rolldownOptions: {
                input: {
                    index: resolve(SRC_DIR, 'index.html'),
                    desktop: resolve(SRC_DIR, 'desktop.html'),
                    mobile: resolve(SRC_DIR, 'mobile.html'),
                    'vendor-framework7-ltr': resolve(SRC_DIR, 'mobile-ltr.scss'),
                    'vendor-framework7-rtl': resolve(SRC_DIR, 'mobile-rtl.scss')
                },
                output: {
                    assetFileNames: assetInfo => {
                        const fileExt = assetInfo.names[0]?.split('.')[1];

                        if (!fileExt) {
                            throw new Error('Invalid asset file name.');
                        }

                        let assetType = fileExt;

                        if (/png|jpe?g|gif|tiff|bmp|ico/i.test(fileExt)) {
                            assetType = 'img';
                        } else if (/ttf|woff|woff2|svg|eot/i.test(fileExt)) {
                            assetType = 'fonts';
                        }

                        return `${assetType}/[name]-[hash][extname]`;
                    },
                    chunkFileNames: chunkInfo => {
                        if (chunkInfo.facadeModuleId && /[\\/]src[\\/]locales[\\/][^\\/]+\.json$/i.test(chunkInfo.facadeModuleId)) {
                            return 'js/locale-[name]-[hash].js';
                        }

                        return 'js/[name]-[hash].js';
                    },
                    entryFileNames: 'js/[name]-[hash].js',
                    codeSplitting: {
                        includeDependenciesRecursively: false,
                        groups: [
                            {
                                name:  'leaflet',
                                test: /[\\/]node_modules[\\/]leaflet[\\/]/i
                            },
                            {
                                name:  'echarts',
                                test: /[\\/]node_modules[\\/](echarts|zrender|tslib|resize-detector)[\\/]/i
                            },
                            {
                                name:  'chardet',
                                test: /[\\/]node_modules[\\/]chardet[\\/]/i
                            },
                            {
                                name:  'line-awesome',
                                test: /[\\/]node_modules[\\/]line-awesome[\\/]/i
                            },
                            {
                                name:  'mdi',
                                test: /[\\/]node_modules[\\/]@mdi[\\/]/i
                            },
                            {
                                name: 'monaco-editor',
                                test: /[\\/]node_modules[\\/](monaco-editor|monaco-editor-core)[\\/]/i
                            },
                            {
                                name:  'vendor-core',
                                test: id => {
                                    if (/[\\/]node_modules[\\/]ua-parser-js[\\/]/i.test(id)) {
                                        return true;
                                    } else if (id === '\0vite/modulepreload-polyfill.js') {
                                        return true;
                                    } else {
                                        return false;
                                    }
                                }
                            },
                            {
                                name:  'vendor-mobile',
                                test: /[\\/]node_modules[\\/](dom7|framework7.*|skeleton-elements|swiper|path-to-regexp|ssr-window)[\\/]/i
                            },
                            {
                                name:  'vendor-desktop',
                                test: id => {
                                    if (/[\\/]node_modules[\\/](vuetify|@vuetify[\\/]v0|vue-router|vue3-perfect-scrollbar|perfect-scrollbar|vuedraggable|sortablejs)[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]node_modules[\\/]vue-echarts[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]node_modules[\\/]register-service-worker[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/plugin-vuetify:/i.test(id)) {
                                        return true;
                                    } else {
                                        return false;
                                    }
                                }
                            },
                            {
                                name:  'vendor-common',
                                test: id => {
                                    if (/[\\/]node_modules[\\/](vue|pinia|vue-i18n)[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]node_modules[\\/]@vue[\\/](runtime-core|runtime-dom|reactivity|shared)[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]node_modules[\\/](@vuepic[\\/]vue-datepicker|@vueuse[\\/](core|shared)|date-fns|@date-fns[\\/]tz|@floating-ui[\\/](core|dom|utils|vue))[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]node_modules[\\/]@intlify[\\/](core-base|message-compiler|shared)[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]node_modules[\\/](axios|cbor-js|clipboard|crypto-js|decimal\.js|jalaali-js)[\\/]/i.test(id)) {
                                        return true;
                                    } else if (id === '\0vite/preload-helper.js' || id === '__vite-browser-external') {
                                        return true;
                                    } else if (/plugin-vue:/i.test(id)) {
                                        return true;
                                    } else {
                                        return false;
                                    }
                                }
                            },
                            {
                                name:  'common',
                                test: id => {
                                    if (/[\\/]src[\\/](core|consts|models|stores)[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]src[\\/]lib[\\/](map[\\/]|ui[\\/]common|calendar[\\/]|[a-zA-Z0-9-_]+\.(js|ts))/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]src[\\/]components[\\/](base|common)[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]src[\\/]views[\\/]base[\\/]/i.test(id)) {
                                        return true;
                                    } else if (/[\\/]src[\\/]locales[\\/]((helpers|index)\.(js|ts)|en\.json|calendar[\\/])/i.test(id)) {
                                        return true;
                                    } else {
                                        return false;
                                    }
                                }
                            }
                        ]
                    }
                },
                treeshake: true
            },
        },
        resolve: {
            alias: [
                { find: '@', replacement: SRC_DIR },
                { find: /^vue$/, replacement: resolve(__dirname, 'node_modules/vue/dist/vue.runtime.esm-bundler.js') },
            ],
        },
        server: {
            host: '0.0.0.0',
            port: 8081,
            strictPort: true,
            proxy: {
                '/server_settings.js': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/mobile/server_settings.js': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/desktop/server_settings.js': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/oauth2': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/api': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/mcp': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/avatar': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/pictures': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/icons': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/qrcode': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/proxy': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                },
                '/_AMapService': {
                    target: 'http://127.0.0.1:8080/',
                    changeOrigin: true
                }
            }
        },
    };

    return options;
})
