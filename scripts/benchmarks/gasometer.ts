const { network, ethers } = require('hardhat');

const RANGE = 1000;

const amountToMint = Math.pow(10, 8);
const decimals = 2;
let _;

const main = async () => {

    const [owner, alice] = await ethers.getSigners();

    const baseTokenFactory = await ethers.getContractFactory("BaseToken", owner);
    const organizationFactory = await ethers.getContractFactory("Organization", owner);
    const registrarFactory = await ethers.getContractFactory("SystemRegistrar", owner);

    const registrar = await registrarFactory.deploy();
    await registrar.deployed();

    let organization = await organizationFactory.deploy(registrar.address, owner.address);
    await organization.deployed();

    let adminRole = await organization.ORG_ADMIN_ROLE();
    let tx4 = await organization.grantRole(adminRole, owner.address);
    await tx4.wait();

    let tokensIds = [];
    for (let i = 0; i < RANGE; i++) {
        let d = {
            tokenId: ethers.utils.hexlify(ethers.utils.randomBytes(32)),
            token: await baseTokenFactory.deploy(`test-${i}`, `test-${i}`, decimals, organization.address),
        }
        await organization.registerToken(d.token.address, d.tokenId);
        tokensIds.push(d);
    }

    let args = [];
    let start = 0;
    let end = 1;
    let pace = 2;
    while (end < tokensIds.length) {
        let tmp = tokensIds.slice(start, end);
        args.push({
            tokens: tmp.map((t) => t.token.address),
            accounts: tmp.map((_) => alice.address),
            values: tmp.map((_) => amountToMint)
        });
        start = end;
        end = end + pace;
        pace++;
    }

    let mintReceipts = [];
    for (let i = 0; i < args.length; i++) {
        let tx = await organization.mint(args[i].tokens, args[i].accounts, args[i].values);
        let r = await tx.wait();
        mintReceipts.push({
            len: args[i].tokens.length,
            gasUsed: r.gasUsed,
            events: r.events.length,
            receipt: r,
        });
    }

    console.log("Mint gasUsed");
    for (let r of mintReceipts) {
        console.log(`${r.gasUsed}`);
    }

    const benificiaryRole = ethers.utils.id("BENEFICIARY");
    const vendorRole = ethers.utils.id("VENDOR");
    let tx5 = await organization.authorizeTransfer(benificiaryRole, benificiaryRole);
    let tx6 = await organization.authorizeTransfer(benificiaryRole, vendorRole);
    let tx7 = await organization.authorizeTransfer(vendorRole, vendorRole);
    let tx8 = await organization.authorizeTransfer(vendorRole, benificiaryRole);

    let tx9 = await organization.adjustUserRole(owner.address, benificiaryRole);
    await tx9.wait();
    let tx10 = await organization.adjustUserRole(alice.address, benificiaryRole);
    await tx10.wait();

    let transferReceipts = [];
    for (let i = 0; i < args.length; i++) {
        let tx = await organization.connect(alice).transfer(owner.address, args[i].tokens, args[i].values.map((_) => 1));
        let r = await tx.wait();
        transferReceipts.push({
            len: args[i].tokens.length,
            gasUsed: r.gasUsed,
            events: r.events.length,
            receipt: r,
        });
    }

    console.log("Transfer gasUsed");
    for (let r of transferReceipts) {
        console.log(`${r.gasUsed}`);
    }

    let burnReceipts = [];
    for (let i = 0; i < args.length; i++) {
        let tx = await organization.burn(args[i].tokens, args[i].accounts, args[i].values.map((_) => 1));
        let r = await tx.wait();
        burnReceipts.push({
            len: args[i].tokens.length,
            gasUsed: r.gasUsed,
            events: r.events.length,
            receipt: r,
        });
    }

    console.log("Burn gasUsed");
    for (let r of burnReceipts) {
        console.log(`${r.gasUsed}`);
    }

}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
