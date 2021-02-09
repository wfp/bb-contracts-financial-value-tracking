/* global web3, artifacts */
module.exports = async (callback) => {
    try {
        await require("./verify_ts.ts").default(web3, artifacts);
        callback();
    } catch (error) {
        callback(error);
    }
};
