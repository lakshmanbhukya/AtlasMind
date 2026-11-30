const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../client/node_modules/@babel/parser');
const { traverseFast } = require('../client/node_modules/@babel/types');
const postcss = require('../client/node_modules/postcss');

const root = path.resolve(__dirname, '..');
const extensions = '{js,cjs,mjs,jsx,ts,tsx,css}';
const sourceFiles = [
    `{client,server}/*.${extensions}`,
    `{client,server}/{src,tests}/**/*.${extensions}`,
];

function isProtected(value) {
    return /^\s*(?:[*!/#@]|eslint\b|(?:global|globals|exported)\s|istanbul\b|c8\b|v8\b|biome-ignore\b|prettier-ignore\b|stylelint\b|autoprefixer\b|rtl:|webpack\w+\b)/i.test(value)
        || /\b(?:falls?\s?through|copyright|SPDX-License-Identifier)\b/i.test(value);
}

function stripComments(source, comments) {
    let result = '';
    let cursor = 0;
    let removed = 0;

    for (const { start, end, value } of comments) {
        if (isProtected(value)) continue;

        const before = source.slice(cursor, start);
        const lineBreaks = source.slice(start, end).match(/\r\n|[\r\n\u2028\u2029]/g);
        const endsLine = /^[ \t]*(?:[\r\n\u2028\u2029]|$)/.test(source.slice(end));
        const needsSpace = /\S$/.test(before) && /^\S/.test(source.slice(end));

        result += endsLine ? before.replace(/[ \t]+$/, '') : before;
        result += lineBreaks?.join('') ?? (needsSpace ? ' ' : '');
        cursor = end;
        removed++;
    }

    return { output: result + source.slice(cursor), removed };
}

function stripSource(file, source) {
    if (file.endsWith('.css')) {
        // PostCSS exposes standalone comment nodes. Leave comments embedded in CSS tokens alone.
        const comments = [];
        const bomLength = source.startsWith('\uFEFF') ? 1 : 0;
        const original = postcss.parse(source, { from: file });
        original.walkComments(node => {
            const start = node.source.start.offset + bomLength;
            const end = node.source.end.offset + bomLength;
            comments.push({ start, end, value: source.slice(start + 2, end - 2) });
        });
        const result = stripComments(source, comments);
        if (result.removed) {
            const stripped = postcss.parse(result.output, { from: file });
            for (const tree of [original, stripped]) {
                tree.walkComments(node => { node.remove(); });
            }
            const withoutFormatting = (key, value) =>
                ['raws', 'source', 'inputs', 'lastEach', 'indexes'].includes(key) ? undefined : value;
            if (JSON.stringify(original, withoutFormatting) !== JSON.stringify(stripped, withoutFormatting)) {
                throw new Error(`Removing comments changed the CSS syntax tree in ${file}`);
            }
        }
        return result;
    }

    const plugins = /\.[cm]?tsx?$/.test(file) ? ['typescript'] : [];
    if (!file.endsWith('.ts')) plugins.push('jsx');
    const options = { sourceType: 'unambiguous', plugins };
    const original = parse(source, options);
    const emptyBlockComments = new Set();
    traverseFast(original, node => {
        if ((node.type === 'BlockStatement' && node.body.length === 0)
            || (node.type === 'SwitchStatement' && node.cases.length === 0)) {
            // ESLint allows an intentionally empty block if it contains a comment.
            for (const comment of node.innerComments ?? []) emptyBlockComments.add(comment);
        }
    });
    const result = stripComments(source, original.comments.filter(comment => !emptyBlockComments.has(comment)));
    if (result.removed) {
        const withoutCommentsAndLocations = (key, value) =>
            /^(?:start|end|loc|parenStart|trailingComma|comments|(?:inner|leading|trailing)Comments)$/.test(key) ? undefined : value;
        const stripped = parse(result.output, options);
        if (JSON.stringify(original, withoutCommentsAndLocations) !== JSON.stringify(stripped, withoutCommentsAndLocations)) {
            throw new Error(`Removing comments changed the syntax tree in ${file}`);
        }
    }
    return result;
}

const args = process.argv.slice(2);
if (args.length > 1 || (args.length === 1 && args[0] !== '--apply')) {
    console.error('Usage: node scripts/strip-comments.cjs [--apply]');
    process.exit(1);
}

const apply = args[0] === '--apply';
const edits = [];
let removed = 0;
for (const file of fs.globSync(sourceFiles, { cwd: root }).sort()) {
    const absolute = path.join(root, file);
    const source = fs.readFileSync(absolute, 'utf8');
    const edit = stripSource(file, source);
    if (edit.removed) {
        edits.push({ file, absolute, ...edit });
        removed += edit.removed;
    }
}

for (const edit of edits) {
    if (apply) fs.writeFileSync(edit.absolute, edit.output);
    console.log(`${edit.file}: ${edit.removed}`);
}
console.log(`${apply ? 'Removed' : 'Would remove'} ${removed} comments in ${edits.length} files.`);
