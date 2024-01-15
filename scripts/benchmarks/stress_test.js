// export NODE_TLS_REJECT_UNAUTHORIZED=0
// https://blockscout.testing.wfp.parity.io/address/0xdF10e198333aD732ECB901c206f5A4CcAc24C6cB/contract_verifications/new

const fs = require('fs');
const axios = require('axios')
const { network, ethers } = require('hardhat');

const ROLE = process.env.ROLE || "deployer";
const TESTERS = process.env.TESTERS || 5;
const VERSION = process.env.VERSION || "v3.1";
const SEND_METHOD = process.env.SEND_METHOD || "1";
const HARDCODED_TX_PARAMS = process.env.HARDCODED_TX_PARAMS || "1";
const GAS_LIMIT = process.env.GAS_LIMIT || "200000";
const TRANSACTIONS = parseInt(process.env.TRANSACTIONS || 2000);

const CHECK_POOL_INTERVAL = parseInt(process.env.CHECK_POOL_INTERVAL || 5000);
const TXPOOL_TXS = parseInt(process.env.TXPOOL_TXS || 1000);
const TXPOOL_DELAY = parseInt(process.env.TXPOOL_DELAY || 3000);
const DELAY = parseInt(process.env.DELAY || 5);

const amountToMint = 1000000000;

const setupWallet = async (owner, other, alice, organization, token, walletFactoryAddress, vendorRole, benificiaryRole) => {
    // WalletFactory
    console.log(`[${VERSION}][Wallet] Creating Wallet...`);
    const walletFactory = (await ethers.getContractFactory("WalletFactory", owner)).attach(walletFactoryAddress);

    let tps2 = await walletFactory.newWallet(vendorRole);
    const tps2Receipt = await tps2.wait();
    const walletCreatedEvent = tps2Receipt.events?.find((e) => e.event === "ProxyWalletCreated");

    console.log(`[${VERSION}][ProxyWallet] Setup...`);
    const walletAddress = walletCreatedEvent.args.wallet;
    const wallet = (await ethers.getContractFactory("ProxyWallet", owner)).attach(walletAddress);

    let tps3 = await wallet.authorize(organization.address, other.address);
    _ = await tps3.wait();
    console.log(`[${VERSION}][Token] Minting...`);
    let tps4 = await token.mint(wallet.address, amountToMint);
    _ = await tps4.wait();

    const hasToken = await organization.hasToken(token.address);
    console.log(`[${VERSION}][Organization] hasToken -> ${hasToken}`);
    if (!hasToken) {
        console.log(`[${VERSION}][Organization] registerToken`);
        const tokenId = ethers.utils.hexlify(ethers.utils.randomBytes(32));
        let tps5 = await organization.registerToken(token.address, tokenId);
        _ = await tps5.wait();
    }

    console.log(`[${VERSION}][Organization] adjustUserRole`);
    let tps6 = await organization.adjustUserRole(wallet.address, vendorRole);
    _ = await tps6.wait();
    let tps7 = await organization.adjustUserRole(alice.address, benificiaryRole);
    _ = await tps7.wait();

    return wallet;
};

const deploy = async (deployer, signers, alice) => {
    const systemRegistrarFactory = await ethers.getContractFactory("SystemRegistrar", deployer);
    console.log(`[${VERSION}][SystemRegistrar] Deploying...`);
    const systemRegistrar = await systemRegistrarFactory.deploy();
    let d1 = await systemRegistrar.deployed();

    // v3 Only!!!
    if (VERSION == "v3") {
        let tx0 = await systemRegistrar.initialize();
        console.log(`[${VERSION}][SystemRegistrar] v3 initialize()`);
        let _ = await tx0.wait();
    };

    const accessAddress = await systemRegistrar.accessControl();
    const tokenFactoryAddress = await systemRegistrar.tokenFactory();
    const walletFactoryAddress = await systemRegistrar.walletFactory();
    const organizationFactoryAddress = await systemRegistrar.organizationFactory();

    // Access
    console.log(`[${VERSION}][Access] setup...`);
    const access = (await ethers.getContractFactory("SystemAccessControl", deployer)).attach(accessAddress);

    let tx1 = await access.grantRole(await systemRegistrar.USER_ADMIN(), deployer.address);
    _ = await tx1.wait();
    let tx2 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), organizationFactoryAddress);
    _ = await tx2.wait();

    // Creating an Org
    console.log(`[${VERSION}][Organization] Creating YEM Organization...`);
    const orgFactory = (await ethers.getContractFactory("OrganizationFactory", deployer)).attach(organizationFactoryAddress);
    let orgName = 'yem'
    let label = ethers.utils.id(orgName.toLowerCase());
    let tx3 = await orgFactory.newOrganization(label);

    // Getting new Org address in Events
    let tx3Receipt = await tx3.wait();
    let searchOrgCreatedEvent = tx3Receipt.events?.find((e) => e.event === "OrganizationCreated");
    let newOrgAddress = searchOrgCreatedEvent.args.organization;

    // Setting new Org role
    console.log(`[${VERSION}][Organization] Role setup...`);
    let organization = (await ethers.getContractFactory("Organization", deployer)).attach(newOrgAddress);
    let adminRole = await organization.ORG_ADMIN_ROLE();
    let tx4 = await organization.grantRole(adminRole, deployer.address);
    _ = await tx4.wait();

    // Authorizing Org Transfers for Benificiary and Vendor roles
    console.log(`[${VERSION}][Organization] authorizeTransfer Roles setup...`);
    const benificiaryRole = ethers.utils.id("BENEFICIARY");
    const vendorRole = ethers.utils.id("VENDOR");
    let tx5 = await organization.authorizeTransfer(benificiaryRole, benificiaryRole);
    _ = await tx5.wait();
    let tx6 = await organization.authorizeTransfer(benificiaryRole, vendorRole);
    _ = await tx6.wait();
    let tx7 = await organization.authorizeTransfer(vendorRole, vendorRole);
    _ = await tx7.wait();
    let tx8 = await organization.authorizeTransfer(vendorRole, benificiaryRole);
    _ = await tx8.wait();

    // ---------- TPS analysis -> 

    const oneMonth = 30 * 86400;
    const expiringTokenFactory = await ethers.getContractFactory("ExpiringToken", deployer);

    const block = await ethers.provider.getBlock("latest");
    const validFrom = block.timestamp;
    const validUntil = block.timestamp + oneMonth;

    console.log(`[${VERSION}][Token] Creating new ExpiringToken...`);
    const token = await expiringTokenFactory.deploy(
        "test",
        "test",
        2,
        organization.address,
        validFrom,
        validUntil,
    );
    let tps1 = await token.deployed();

    let wallets = []
    let wallet;
    for (let i = 0; i < signers.length; i++) {
        wallet = await setupWallet(deployer, signers[i], alice, organization, token, walletFactoryAddress, vendorRole, benificiaryRole);
        wallets.push(wallet.address);
    }

    let calldata;
    if (VERSION == "v3") {
        const txid = ethers.utils.hexlify(ethers.utils.randomBytes(32));
        calldata = organization.interface.encodeFunctionData("transfer", [
            txid,
            alice.address,
            [token.address],
            [1],
        ]);
    } else {
        calldata = organization.interface.encodeFunctionData("transfer", [
            alice.address,
            [token.address],
            [1],
        ]);
    };

    const deploymentData = {
        "version": VERSION,
        "deployerPK": "0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342",
        "deployer": deployer.address,
        "systemRegistrar": systemRegistrar.address,
        "walletFactoryAddress": walletFactoryAddress,
        "tokenFactoryAddress": tokenFactoryAddress,
        "organizationFactoryAddress": organizationFactoryAddress,
        "access": accessAddress,
        "orgs": [
            {
                "address": newOrgAddress,
                "label": label,
                "name": orgName,
            }
        ],
        "tokenAddress": token.address,
        "wallets": wallets,
        "calldata": calldata,
    };

    const data = JSON.stringify(deploymentData, null, 2);
    console.log(data);
    fs.writeFileSync("/tmp/config.json", data);
}

const getTokenBalance = async (sender, tokenAddress, address) => {
    const token = (await ethers.getContractFactory("ExpiringToken", sender)).attach(tokenAddress);
    return await token.balanceOf(address);
}

const getTxPoolStatus = async (url) => {
    r = await axios({
        url,
        method: 'POST',
        data: {
            jsonrpc: "2.0",
            method: "txpool_status",
            params: [],
            id: 1
        },
        headers: { 'Content-Type': 'application/json' }
    });

    if (r.data == undefined || r.data.error) return { 'pending': -1, 'queued': -1 };
    return { 'pending': parseInt(r.data.result.pending), 'queued': parseInt(r.data.result.queued) };
}

const getTxPoolContent = async (url, address) => {
    address = address.toLowerCase();
    r = await axios({
        url,
        method: 'POST',
        data: {
            jsonrpc: "2.0",
            method: "txpool_content",
            params: [],
            id: 1
        },
        headers: { 'Content-Type': 'application/json' }
    });

    if (r.data == undefined || r.data.error) return { 'pending': [], 'queued': [] };
    let nonces = [];
    for (k of Object.keys(r.data.result.queued[address] || {})) {
        nonces.push(parseInt(k, 16));
    }
    nonces.sort();
    return nonces;
}

const sendWrappedTransactions = async (sender, walletAddress, organizationAddress, calldata) => {
    const wallet = (await ethers.getContractFactory("ProxyWallet", sender)).attach(walletAddress);

    console.log(`[${VERSION}][Test] Sending ${TRANSACTIONS} Wrapped execute() transactions...`);

    let params;
    if (HARDCODED_TX_PARAMS == "1") {
        params = {
            gasLimit: ethers.BigNumber.from(GAS_LIMIT),
            gasPrice: ethers.BigNumber.from("0"),
            nonce: await sender.getTransactionCount(),
        };
    }

    let last;
    for (let i = 0; i < TRANSACTIONS; i++) {
        console.log(i);
        if (HARDCODED_TX_PARAMS == "1") {
            last = await wallet.execute(organizationAddress, calldata, params);
            params.nonce++;
        } else last = await wallet.execute(organizationAddress, calldata);
    };

    return last;
};

const sendTransactions = async (sender, pk, walletAddress, organizationAddress, calldata) => {
    console.log(`[${VERSION}][Test] Sending ${TRANSACTIONS} execute() transactions...`);

    const wallet = (await ethers.getContractFactory("ProxyWallet", sender)).attach(walletAddress);

    let unsigned = await wallet.populateTransaction.execute(organizationAddress, calldata);
    if (HARDCODED_TX_PARAMS == "1") {
        unsigned = {
            ...unsigned,
            gasLimit: ethers.BigNumber.from(GAS_LIMIT),
            gasPrice: ethers.BigNumber.from("0"),
            nonce: await sender.getTransactionCount(),
            chainId: (await ethers.provider.getNetwork()).chainId,
        };
    }

    let signer = new ethers.Wallet(pk, ethers.provider);
    let payload;
    let last;
    for (let i = 0; i < TRANSACTIONS; i++) {
        payload = await signer.signTransaction(unsigned);
        last = await ethers.provider.sendTransaction(payload);
        unsigned.nonce++;
        await new Promise(r => setTimeout(r, DELAY));
    };

    return last;
};

const sendRawTransactions = async (sender, pk, walletAddress, organizationAddress, calldata) => {
    console.log(`[${VERSION}][Test] Sending ${TRANSACTIONS} Axios-RAW execute() transactions...`);

    let chainId = (await ethers.provider.getNetwork()).chainId;

    let url = network.config.url;
    url = url.replace('//localhost', '//127.0.0.1');

    const staticProvider = new ethers.providers.StaticJsonRpcProvider(url, { name: 'benchmarking', chainId });

    const wallet = (await ethers.getContractFactory("ProxyWallet", sender)).attach(walletAddress);

    let unsigned = await wallet.populateTransaction.execute(organizationAddress, calldata);
    if (HARDCODED_TX_PARAMS == "1") {
        unsigned = {
            ...unsigned,
            gasLimit: ethers.BigNumber.from(GAS_LIMIT),
            gasPrice: ethers.BigNumber.from("0"),
            nonce: await sender.getTransactionCount(),
            chainId,
        };
    }

    let txpool_status;
    let txpool = await getTxPoolContent(url, sender.address);
    console.log(`Txpool has ${txpool.length} waiting transactions [${txpool[0]} | ${txpool[txpool.length -1 ]}]`);

    let txpool_1 = -1;
    let txpool_last = -1;
    if (txpool.length) {
        txpool_1 = txpool[0];
        txpool_last = txpool[txpool.length -1 ];
    }

    let signer = new ethers.Wallet(pk, staticProvider);
    let payload;
    let r;
    let slow_tx;
    
    let final_nonce = unsigned.nonce + TRANSACTIONS;
    let count = 0;

    console.log('Starting...');
    while (unsigned.nonce < final_nonce) {
        payload = await signer.signTransaction(unsigned);
        r = await axios.post(
            url,
            {
                jsonrpc: "2.0",
                method: "eth_sendRawTransaction",
                params: [payload],
                id: 1
            },
            { headers: { 'Content-Type': 'application/json' } }
        );

        await new Promise(r => setTimeout(r, DELAY));

        last = r.data ? r.data.result ? r.data.result : r.data.error : 'Error';
        if (r.status != 200 || last == 'Error') {
            console.log(`Failed!`);
            unsigned.nonce = await sender.getTransactionCount();
            continue;
        };

        unsigned.nonce++;

        // We reached the txpool lowest nonce, so we wait till the txpool is empty.
        if (unsigned.nonce == txpool_1) {
            txpool = await getTxPoolContent(url, sender.address);
            while (txpool.length) {
                txpool_1 = txpool[0];
                txpool_last = txpool[txpool.length - 1];
                console.log(`Waiting for Txpool [txns=${txpool.length}] to be empty [${txpool_1} | ${txpool_last}]`);
                console.log(`CurrentNonce: ${await sender.getTransactionCount()}`);
                for (let i = 0; i < 50; i++) {
                    slow_tx = await wallet.execute(organizationAddress, calldata);
                }
                txpool = await getTxPoolContent(url, sender.address);
            }
            unsigned.nonce = await sender.getTransactionCount();
            continue;
        }

        // Checks if there are any txn in the queued txpool slot.
        if (CHECK_POOL_INTERVAL && count % CHECK_POOL_INTERVAL == 0) {
            txpool = await getTxPoolContent(url, sender.address);
            if (txpool.length) {
                txpool_1 = txpool[0];
                txpool_last = txpool[txpool.length - 1];
                console.log(`Txpool has ${txpool.length} waiting transactions [${txpool_1} | ${txpool_last}]`);
                unsigned.nonce = await sender.getTransactionCount();
                if (unsigned.nonce == txpool_1 || unsigned.nonce == (txpool_1 - 1)) {
                    unsigned.nonce = txpool_last + 1;
                }
                console.log(`Updating NextNonce: ${unsigned.nonce} / ${final_nonce}`);
            } else {
                console.log(`Txpool is empty.`);
                txpool_1 = -1;
                txpool_last = -1;
            }
        }
        if (count % TXPOOL_TXS == 0) {
            txpool_status = await getTxPoolStatus(url);
            console.log(`NextNonce: ${unsigned.nonce} / ${final_nonce} [txpool: status=(${JSON.stringify(txpool_status)})]`);
            if (txpool_status.pending > 1000) {
                console.log(`Txpool pending is long, waiting a bit...`);
                await new Promise(r => setTimeout(r, TXPOOL_DELAY));
            }
        }
        count++;
    };

    last = await ethers.provider.getTransaction(last);
    return last;
};

const run_tester = async (tester, idx, aliceAddress) => {
    let CONFIG = require('/tmp/config.json');

    // Hacky way to create a Wallet
    const accounts = network.config.accounts;

    let balance_before = parseInt(await getTokenBalance(tester, CONFIG.tokenAddress, aliceAddress));

    const start = Date.now();

    let last;
    switch (SEND_METHOD) {
        case "1":
            last = await sendRawTransactions(tester, accounts[idx], CONFIG.wallets[idx], CONFIG.orgs[0].address, CONFIG.calldata);
            break;
        case "2":
            last = await sendTransactions(tester, accounts[idx], CONFIG.wallets[idx], CONFIG.orgs[0].address, CONFIG.calldata);
            break;
        case "3":
            last = await sendWrappedTransactions(tester, CONFIG.wallets[idx], CONFIG.orgs[0].address, CONFIG.calldata);
            break;
        default:
            console.log(`Env var SEND_METHOD is invalid.`);
    }

    console.log(`Execution time: ${Date.now() - start} ms`);

    console.log(`Waiting for the last transaction...`);
    let tx = await last.wait();

    delete tx.logsBloom;
    delete tx.logs;
    console.log(`Last transaction Receipt:\n ${JSON.stringify(tx, null, 2)}`);

    let balance_after = parseInt(await getTokenBalance(tester, CONFIG.tokenAddress, aliceAddress));

    console.log(
        `Assert(balanceOf): ${balance_before} + ${TRANSACTIONS} == ${balance_after} [${(balance_before + parseInt(TRANSACTIONS)) == balance_after ? 'OK' : 'FAIL'}]`
    );
}

const main = async () => {
    const [owner, tester2, tester3, tester4, tester5, alice] = await ethers.getSigners();
    switch (ROLE) {
        case "deployer":
            const signers = [owner, tester2, tester3, tester4, tester5].slice(0, parseInt(TESTERS));
            await deploy(owner, signers, alice);
            break;
        case "tester1":
            await run_tester(owner, 0, alice.address);
            break;
        case "tester2":
            await run_tester(tester2, 1, alice.address);
            break;
        case "tester3":
            await run_tester(tester3, 2, alice.address);
            break;
        case "tester4":
            await run_tester(tester4, 3, alice.address);
            break;
        case "tester5":
            await run_tester(tester5, 4, alice.address);
            break;
        default:
            console.log(`Env var ROLE is invalid.`);
    };
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
