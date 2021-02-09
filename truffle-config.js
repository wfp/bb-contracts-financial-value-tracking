// process.env.TS_NODE_PROJECT = require("path").resolve(__dirname, "tsconfig.json");
require("ts-node/register");

const Web3 = require("web3");
const HDWalletProvider = require("@truffle/hdwallet-provider");
const NonceTrackerSubprovider = require("web3-provider-engine/subproviders/nonce-tracker");

require('dotenv').config();

let cached_wallet = null;

module.exports = {
    networks: {
        development: {
            host: "localhost",
            port: 7545,
            network_id: "*",
        },
        wfp_staging: {
            // gas: 30_000_000,
            network_id: "*",
            gasPrice: 0,
            provider: () => {
                if (cached_wallet === null) {
                    const provider = new Web3.providers.HttpProvider("http://wfp-accessnode-lb-1443892443.eu-central-1.elb.amazonaws.com:8545/");
                    const wallet = new HDWalletProvider(
                        "legal winner thank year wave sausage worth useful legal winner thank yellow",
                        provider,
                    );

                    const nonceTracker = new NonceTrackerSubprovider();
                    wallet.engine._providers.unshift(nonceTracker);
                    nonceTracker.setEngine(wallet.engine);
                    cached_wallet = wallet;
                }
                return cached_wallet;
            },
        },
        paritypoa: {
            // websockets: true,
            // host: "localhost",
            // port: 8546,
            network_id: "*",
            gasPrice: 0,
            provider: () => {
                if (cached_wallet === null) {
                    const provider = new Web3.providers.HttpProvider("http://localhost:8545");
                    // const provider = new Web3.providers.WebsocketProvider("ws://localhost:8546");
                    const wallet = new HDWalletProvider(
                        "legal winner thank year wave sausage worth useful legal winner thank yellow",
                        provider,
                    );

                    const nonceTracker = new NonceTrackerSubprovider();
                    wallet.engine._providers.unshift(nonceTracker);
                    nonceTracker.setEngine(wallet.engine);
                    cached_wallet = wallet;
                }
                return cached_wallet;
            },
        },
        wfpnet: {
            host: "localhost",
            port: 8545,
            network_id: "*",
            from: "0x00Ea169ce7e0992960D3BdE6F5D539C955316432",
            gasPrice: 0
        },
        bds: {
            provider: () => new HDWalletProvider(
                [ process.env.OWNER_KEY ],
                `http://${process.env.NODE_HOST || "localhost"}:8545`
            ),
            network_id: "*",
            gasPrice: 0
        }
    },
    plugins: [ "solidity-coverage" ],
    compilers: {
        solc: {
            version: "0.6.4",
            settings: {
                optimizer: {
                    enabled: true,
                    runs: 2000,
                },
            },
        },
    },
    mocha: {
        reporter: "eth-gas-reporter",
    },
};
