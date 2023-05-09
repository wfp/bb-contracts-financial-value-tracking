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
const TRANSACTIONS = process.env.TRANSACTIONS || 2000;

const INITIAL_TXS = process.env.INITIAL_TXS || 650;
const DELAY_TXS = process.env.DELAY_TXS || 600;
const DELAY = process.env.DELAY || 7500;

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

const deploy = async (signers, alice) => {
    const owner = signers[0];
    const systemRegistrarFactory = await ethers.getContractFactory("SystemRegistrar", owner);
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
    const access = (await ethers.getContractFactory("SystemAccessControl", owner)).attach(accessAddress);

    let tx1 = await access.grantRole(await systemRegistrar.USER_ADMIN(), owner.address);
    _ = await tx1.wait();
    let tx2 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), organizationFactoryAddress);
    _ = await tx2.wait();

    // Creating an Org
    console.log(`[${VERSION}][Organization] Creating YEM Organization...`);
    const orgFactory = (await ethers.getContractFactory("OrganizationFactory", owner)).attach(organizationFactoryAddress);
    let orgName = 'yem'
    let label = ethers.utils.id(orgName.toLowerCase());
    let tx3 = await orgFactory.newOrganization(label);

    // Getting new Org address in Events
    let tx3Receipt = await tx3.wait();
    let searchOrgCreatedEvent = tx3Receipt.events?.find((e) => e.event === "OrganizationCreated");
    let newOrgAddress = searchOrgCreatedEvent.args.organization;

    // Setting new Org role
    console.log(`[${VERSION}][Organization] Role setup...`);
    let organization = (await ethers.getContractFactory("Organization", owner)).attach(newOrgAddress);
    let adminRole = await organization.ORG_ADMIN_ROLE();
    let tx4 = await organization.grantRole(adminRole, owner.address);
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
    const expiringTokenFactory = await ethers.getContractFactory("ExpiringToken", owner);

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
        wallet = await setupWallet(owner, signers[i], alice, organization, token, walletFactoryAddress, vendorRole, benificiaryRole);
        wallets.push(wallet.address);
    }

    let calldata = organization.interface.encodeFunctionData("transfer", [
        alice.address,
        [token.address],
        [1],
    ]);

    // v3 only
    if (VERSION == "v3") {
        const txid = ethers.utils.hexlify(ethers.utils.randomBytes(32));
        calldata = organization.interface.encodeFunctionData("transfer", [
            txid,
            alice.address,
            [token.address],
            [1],
        ]);
    };

    const deploymentData = {
        "version": VERSION,
        "deployerPK": "0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342",
        "deployer": owner.address,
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

const getTxPoolStatus = async () => {
    let url = network.config.url;
    url = url.replace('//localhost', '//127.0.0.1');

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

const sendTransactions = async (sender, walletAddress, organizationAddress, calldata) => {
    const wallet = (await ethers.getContractFactory("ProxyWallet", sender)).attach(walletAddress);

    console.log(`[${VERSION}][Test] Sending ${TRANSACTIONS} execute() transactions...`);

    let params;
    if (HARDCODED_TX_PARAMS == "1") {
        params = {
            gasLimit: ethers.BigNumber.from(GAS_LIMIT),
            gasPrice: ethers.BigNumber.from("0"),
        };
    }

    let last;
    for (let i = 0; i < TRANSACTIONS; i++) {
        console.log(i);
        if (HARDCODED_TX_PARAMS == "1") last = await wallet.execute(organizationAddress, calldata, params);
        else last = await wallet.execute(organizationAddress, calldata);
    };

    return last;
};

const sendRawTransactions = async (sender, pk, walletAddress, organizationAddress, calldata) => {
    console.log(`[${VERSION}][Test] Sending ${TRANSACTIONS} RAW execute() transactions...`);

    let chainId = (await ethers.provider.getNetwork()).chainId;

    const staticProvider = new ethers.providers.StaticJsonRpcProvider(network.config.url, { name: 'benchmarking', chainId });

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

    let signer = new ethers.Wallet(pk, staticProvider);
    let payload;
    let last;
    for (let i = 0; i < TRANSACTIONS; i++) {
        payload = await signer.signTransaction(unsigned);
        last = await staticProvider.sendTransaction(payload);
        unsigned.nonce++;
        if ((i == INITIAL_TXS) || ((i > INITIAL_TXS) && i % DELAY_TXS === 0)) {
            let pool = await getTxPoolStatus();
            while ((pool.pending + pool.queued) > DELAY_TXS) {
                console.log(`Waiting... [${JSON.stringify(pool)}]`);
                await new Promise(r => setTimeout(r, 500));
                pool = await getTxPoolStatus();
            }
        }
    };

    return last;
};

const sendRawTransactionsWithAxios = async (sender, pk, walletAddress, organizationAddress, calldata) => {
    console.log(`[${VERSION}][Test] Sending ${TRANSACTIONS} Axios-RAW execute() transactions...`);

    const wallet = (await ethers.getContractFactory("ProxyWallet", sender)).attach(walletAddress);

    let unsigned = await wallet.populateTransaction.execute(organizationAddress, calldata);
    if (HARDCODED_TX_PARAMS == "1") {
        unsigned = {
            ...unsigned,
            gasLimit: ethers.BigNumber.from(GAS_LIMIT),
            gasPrice: ethers.BigNumber.from("0"),
            chainId: (await ethers.provider.getNetwork()).chainId,
            nonce: await sender.getTransactionCount(),
        };
    }

    let url = network.config.url;
    url = url.replace('//localhost', '//127.0.0.1');

    console.log(`\nPayload:\n${JSON.stringify(unsigned, null, 2)}\n`);

    let signer = new ethers.Wallet(pk, ethers.provider);
    let payload;
    let r;
    console.log('Starting...');
    for (let i = 0; i < TRANSACTIONS; i++) {
        payload = await signer.signTransaction(unsigned);
        r = await axios({
            url,
            method: 'POST',
            data: {
                jsonrpc: "2.0",
                method: "eth_sendRawTransaction",
                params: [payload],
                id: 1
            },
            headers: { 'Content-Type': 'application/json' }
        });
        last = r.data ? r.data.result ? r.data.result : r.data.error : 'Error';
        unsigned.nonce++;
        if (i >= INITIAL_TXS) {
            if (i % DELAY_TXS === 0) {
                console.log('Waiting...');
                await new Promise(r => setTimeout(r, DELAY));
            }
        }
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
            last = await sendTransactions(tester, CONFIG.wallets[idx], CONFIG.orgs[0].address, CONFIG.calldata);
            break;
        case "2":
            last = await sendRawTransactions(tester, accounts[idx], CONFIG.wallets[idx], CONFIG.orgs[0].address, CONFIG.calldata);
            break;
        case "3":
            last = await sendRawTransactionsWithAxios(tester, accounts[idx], CONFIG.wallets[idx], CONFIG.orgs[0].address, CONFIG.calldata);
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
            await deploy(signers, alice);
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
