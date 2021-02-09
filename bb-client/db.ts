import fs from "fs";
import path from "path";
import { promisify } from "util";
import { Mutex } from "async-mutex";

export type DbBasicType = boolean | number | string | null;
export type DbType = DbBasicType | DbType[] | { [key: string]: DbType };

export interface DbCacheStats {
    hits: number;
    misses: number;
}

/**
 * This is an Abstract Class that should implement standard DB
 * methods, such as `get` and `set`
 */
export abstract class IBuildingBlocksDb {
    abstract get<T extends Record<keyof T, DbType>>(key: string): Promise<T | null>;
    abstract set<T extends Record<keyof T, DbType>>(key: string, value: T): Promise<void>;

    abstract cache_stats(): DbCacheStats;
}

export class MemoryDb implements IBuildingBlocksDb {
    private map = {} as { [key: string]: DbType };

    private hits = 0;
    private misses = 0;

    async get<T extends Record<keyof T, DbType>>(key: string): Promise<T | null> {
        const val = this.map[key] as T | undefined;
        if (val) {
            this.hits += 1;
            return val;
        } else {
            this.misses += 1;
            return null;
        }
    }

    async set<T extends Record<keyof T, DbType>>(key: string, value: T): Promise<void> {
        this.map[key] = value;
    }

    public cache_stats(): DbCacheStats {
        return {
            hits: this.hits,
            misses: this.misses,
        };
    }
}

/// Creates a directory and its parents
async function mkdirp(dirpath: string): Promise<void> {
    try {
        await promisify(fs.mkdir)(dirpath);
    } catch (error) {
        // The parent directory's missing
        if (error.code === "ENOENT") {
            await mkdirp(path.dirname(dirpath));
            return mkdirp(dirpath);
        }
        if (error.code !== "EEXIST") {
            throw error;
        }
    }
}

/// Creates a directory and its parents
async function mkdirpSync(dirpath: string): Promise<void> {
    try {
        fs.mkdirSync(dirpath);
    } catch (error) {
        // The parent directory's missing
        if (error.code === "ENOENT") {
            mkdirpSync(path.dirname(dirpath));
            return mkdirpSync(dirpath);
        }
        if (error.code !== "EEXIST") {
            throw error;
        }
    }
}

export class FileDb implements IBuildingBlocksDb {
    private data_dirpath: string;
    private files_mutex: Map<string, Mutex> = new Map();

    private hits = 0;
    private misses = 0;

    constructor(data_dirpath: string) {
        try {
            mkdirpSync(data_dirpath);
        } catch (error) {
            if (error.code !== "EEXIST") {
                throw new Error(`Failed to create data directory at ${data_dirpath}: ${error.message}`);
            }
        }

        this.data_dirpath = data_dirpath;
    }

    private key_to_path(key: string) {
        const key_parts = key.split("/");
        const key_dir_parts = key_parts.slice(0, -1);
        const key_file_part = key_parts.slice(-1)[0];

        const key_dirpath = path.join(this.data_dirpath, ...key_dir_parts);
        const key_filename = `${key_file_part}.json`;
        const key_filepath = path.join(key_dirpath, key_filename);

        return {
            filepath: key_filepath,
            dirpath: key_dirpath,
        };
    }

    async get<T extends Record<keyof T, DbType>>(key: string): Promise<T | null> {
        let mutex: Mutex | undefined = this.files_mutex.get(key);
        if (!mutex) {
            mutex = new Mutex();
            this.files_mutex.set(key, mutex);
        }
        const release = await mutex.acquire();

        try {
            const { filepath } = this.key_to_path(key);
            let file_content: Buffer;
            try {
                file_content = await promisify(fs.readFile)(filepath);
            } catch (error) {
                if (error.code === "ENOENT") {
                    this.misses += 1;
                    return null;
                }
                throw error;
            }

            try {
                const file_data = JSON.parse(file_content.toString()) as T;
                this.hits += 1;
                return file_data;
            } catch (error) {
                if (error.name === "SyntaxError") {
                    console.warn("Failed to parse JSON", file_content.toString());
                }
                throw error;
            }
        } finally {
            release();
        }
    }

    async set<T extends Record<keyof T, DbType>>(key: string, value: T): Promise<void> {
        let mutex: Mutex | undefined = this.files_mutex.get(key);
        if (!mutex) {
            mutex = new Mutex();
            this.files_mutex.set(key, mutex);
        }
        const release = await mutex.acquire();

        try {
            const { filepath, dirpath } = this.key_to_path(key);

            await mkdirp(dirpath);
            await promisify(fs.writeFile)(filepath, JSON.stringify(value, null, "\t"));
        } finally {
            release();
        }
    }

    public cache_stats(): DbCacheStats {
        return {
            hits: this.hits,
            misses: this.misses,
        };
    }
}
