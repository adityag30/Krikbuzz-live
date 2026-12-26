const locks = new Map();

const withOverLock = async (key, operation) => {
    const previous = locks.get(key) || Promise.resolve();
    let release;

    const current = new Promise(resolve => {
        release = resolve;
    });

    const queued = previous.then(() => current);
    locks.set(key, queued);

    await previous;

    try {
        return await operation();
    } finally {
        release();

        if (locks.get(key) === queued) {
            locks.delete(key);
        }
    }
};

module.exports = {
    withOverLock
};
