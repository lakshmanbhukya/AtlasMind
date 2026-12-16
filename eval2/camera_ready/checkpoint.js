'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const resultsDirectory = path.join(__dirname, 'results');
const applicationId = 0x414D4251; // AMBQ

function requireUnlinkedFile(filename) {
    const info = fs.lstatSync(filename, { throwIfNoEntry: false });
    if (info && (!info.isFile() || info.nlink !== 1)) {
        throw new Error(`Checkpoint files must be regular, unlinked files: ${filename}`);
    }
}

function openCheckpoint({ output, resume, identity, queryIds, promptDate }) {
    const filename = path.resolve(output);
    if (path.dirname(filename) !== resultsDirectory || !/^[a-z0-9][a-z0-9_-]*\.sqlite$/i.test(path.basename(filename))) {
        throw new Error(`Output must be a .sqlite file directly under ${resultsDirectory}`);
    }
    fs.mkdirSync(resultsDirectory, { recursive: true });
    if (!fs.lstatSync(resultsDirectory).isDirectory() || path.relative(resultsDirectory, fs.realpathSync(resultsDirectory))) {
        throw new Error('The camera-ready results directory must be a local directory without links');
    }
    for (const suffix of ['', '-journal', '-wal', '-shm']) {
        requireUnlinkedFile(filename + suffix);
    }

    if (!resume) {
        fs.closeSync(fs.openSync(filename, 'wx'));
    } else if (!fs.existsSync(filename)) {
        throw new Error('Cannot resume because the checkpoint does not exist');
    }

    const db = new DatabaseSync(filename);
    try {
        db.exec('PRAGMA synchronous = FULL; BEGIN IMMEDIATE');
        if (!resume) {
            db.exec(`
                PRAGMA application_id = ${applicationId};
                CREATE TABLE run (id INTEGER PRIMARY KEY CHECK (id = 1), identity TEXT NOT NULL, prompt_date TEXT NOT NULL);
                CREATE TABLE queries (query_id TEXT PRIMARY KEY NOT NULL);
                CREATE TABLE outcomes (
                    query_id TEXT PRIMARY KEY NOT NULL REFERENCES queries(query_id),
                    record TEXT NOT NULL CHECK (json_valid(record))
                );
                CREATE TABLE failures (
                    attempt INTEGER PRIMARY KEY,
                    query_id TEXT NOT NULL REFERENCES queries(query_id),
                    record TEXT NOT NULL CHECK (json_valid(record))
                );
            `);
            db.prepare('INSERT INTO run VALUES (1, ?, ?)').run(JSON.stringify(identity), promptDate);
            const queryInsert = db.prepare('INSERT INTO queries VALUES (?)');
            for (const id of queryIds) queryInsert.run(id);
        }
        if (db.prepare('PRAGMA application_id').get().application_id !== applicationId) {
            throw new Error('Invalid camera-ready checkpoint');
        }
        const saved = db.prepare('SELECT identity, prompt_date FROM run WHERE id = 1').get();
        if (saved?.identity !== JSON.stringify(identity) ||
            JSON.stringify(db.prepare('SELECT query_id FROM queries ORDER BY query_id').all().map((row) => row.query_id)) !==
            JSON.stringify(queryIds.toSorted())) {
            throw new Error('Checkpoint mismatch for protocol, model, condition, settings or query IDs');
        }
        db.exec('COMMIT');

        const findOutcome = db.prepare('SELECT 1 FROM outcomes WHERE query_id = ?');
        const insertOutcome = db.prepare('INSERT INTO outcomes VALUES (?, ?)');
        const insertFailure = db.prepare('INSERT INTO failures (query_id, record) VALUES (?, ?)');
        return {
            promptDate: saved.prompt_date,
            async saveQuery(queryId, attempt) {
                // Hold the SQLite writer lock from lookup to commit so concurrent runners cannot repeat an outcome.
                db.exec('BEGIN IMMEDIATE');
                try {
                    if (findOutcome.get(queryId)) {
                        db.exec('COMMIT');
                        return { status: 'skipped' };
                    }
                    const { failure, record } = await attempt();
                    if (failure) {
                        insertFailure.run(queryId, JSON.stringify(record));
                    } else {
                        insertOutcome.run(queryId, JSON.stringify(record));
                    }
                    db.exec('COMMIT');
                    return { status: failure ? 'failed' : 'completed', record };
                } catch (error) {
                    db.exec('ROLLBACK');
                    throw error;
                }
            },
            close: () => db.close(),
        };
    } catch (error) {
        db.close();
        throw error;
    }
}

module.exports = { openCheckpoint };
