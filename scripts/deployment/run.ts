import { ethers } from "hardhat";

// If you get 'UNABLE_TO_VERIFY_LEAF_SIGNATURE', do this:
// export NODE_TLS_REJECT_UNAUTHORIZED=0

const DEPLOYER_KEY = process.env.DEPLOYER_KEY || '0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342';
const SYSTEM_REGISTRAR_ADDR = process.env.SYSTEM_REGISTRAR_ADDR || ethers.constants.AddressZero;
const NEW_ORG_NAME = process.env.NEW_ORG_NAME || 'yem';
const ADMIN_ADDR = process.env.ADMIN_ADDR || ethers.constants.AddressZero;

const main = async (adminAddress: string = ADMIN_ADDR) => {
    const deployer = new ethers.Wallet(DEPLOYER_KEY, ethers.provider);

    const gasPrice = await deployer.getGasPrice();

    let systemRegistrar;
    if (SYSTEM_REGISTRAR_ADDR !== ethers.constants.AddressZero) {
        systemRegistrar = (await ethers.getContractFactory("SystemRegistrar", deployer)).attach(SYSTEM_REGISTRAR_ADDR);
    } else {
        console.log(`[SystemRegistrar] Deploying contract...`);
        const systemRegistrarFactory = await ethers.getContractFactory("SystemRegistrar", deployer);
        systemRegistrar = await systemRegistrarFactory.deploy({ gasLimit: 30_000_000, gasPrice });
        let d1 = await systemRegistrar.deployed();
    }
    console.log(`[SystemRegistrar] Deployed at: ${systemRegistrar.address}`);

    // v3 Only!!!
    // let tx0 = await systemRegistrar.initialize();

    const accessAddress = await systemRegistrar.accessControl();
    const tokenFactoryAddress = await systemRegistrar.tokenFactory();
    const walletFactoryAddress = await systemRegistrar.walletFactory();
    const organizationFactoryAddress = await systemRegistrar.organizationFactory();

    // Access
    const access = (await ethers.getContractFactory("SystemAccessControl", deployer)).attach(accessAddress);

    console.log(`[Access         ] Setting ${deployer.address} (deployer) as systemRegistrar.USER_ADMIN...`);
    let tx1 = await access.grantRole(await systemRegistrar.USER_ADMIN(), deployer.address, { gasLimit: 10_000_000, gasPrice });
    (await tx1.wait()).status;
    console.log(`[Access         ] Setting ${organizationFactoryAddress} (organizationFactoryAddress) as systemRegistrar.ADMIN_MANAGER_ROLE...`);
    let tx2 = await access.grantRole(await systemRegistrar.ADMIN_MANAGER_ROLE(), organizationFactoryAddress, { gasLimit: 10_000_000, gasPrice });
    (await tx2.wait()).status;

    // Creating an Org
    const orgFactory = (await ethers.getContractFactory("OrganizationFactory", deployer)).attach(organizationFactoryAddress);
    let orgName = NEW_ORG_NAME;
    let label = ethers.utils.id(orgName.toLowerCase());
    console.log(`[Organization   ] Creating new '${orgName}' Organization...`);
    let tx3 = await orgFactory.newOrganization(label, { gasLimit: 10_000_000, gasPrice });

    // Getting new Org address in Events
    let tx3Receipt = await tx3.wait();
    let searchOrgCreatedEvent = tx3Receipt.events?.find((e: any) => e.event === "OrganizationCreated");
    let newOrgAddress = searchOrgCreatedEvent.args.organization;
    console.log(`[Organization   ] Deployed at: ${newOrgAddress}`);

    // Setting Deployer as the Org's ORG_ADMIN_ROLE
    let organization = (await ethers.getContractFactory("Organization", deployer)).attach(newOrgAddress);
    let adminRole = await organization.ORG_ADMIN_ROLE();
    console.log(`[Organization   ] Setting ${deployer.address} (deployer) as '${orgName}' ADMIN...`);
    let tx4 = await organization.grantRole(adminRole, deployer.address, { gasLimit: 10_000_000, gasPrice });
    (await tx4.wait()).status;

    // Authorizing Org Transfers for Benificiary and Vendor roles
    const benificiaryRole = ethers.utils.id("BENEFICIARY");
    const vendorRole = ethers.utils.id("VENDOR");
    console.log(`[Organization   ] authorizingTransfer (b, b)...`);
    let tx5 = await organization.authorizeTransfer(benificiaryRole, benificiaryRole, { gasLimit: 10_000_000, gasPrice });
    (await tx5.wait()).status;
    console.log(`[Organization   ] authorizingTransfer (b, v)...`);
    let tx6 = await organization.authorizeTransfer(benificiaryRole, vendorRole, { gasLimit: 10_000_000, gasPrice });
    (await tx6.wait()).status;
    console.log(`[Organization   ] authorizingTransfer (v, v)...`);
    let tx7 = await organization.authorizeTransfer(vendorRole, vendorRole, { gasLimit: 10_000_000, gasPrice });
    (await tx7.wait()).status;
    console.log(`[Organization   ] authorizingTransfer (v, b)...`);
    let tx8 = await organization.authorizeTransfer(vendorRole, benificiaryRole, { gasLimit: 10_000_000, gasPrice });
    (await tx8.wait()).status;

    if (adminAddress !== ethers.constants.AddressZero) {
        // Setting ADMIN as the SystemRegistrar (Access) USER_ADMIN
        console.log(`[Access         ] Setting ${adminAddress} (adminAddr) as systemRegistrar.USER_ADMIN...`);
        let tx9 = await access.grantRole(await systemRegistrar.USER_ADMIN(), adminAddress, { gasLimit: 10_000_000, gasPrice });
        (await tx9.wait()).status;
        // Setting ADMIN as the Org's ORG_ADMIN_ROLE
        console.log(`[Organization   ] Setting ${adminAddress} (adminAddr) as '${orgName}' ADMIN...`);
        let tx10 = await organization.grantRole(adminRole, adminAddress, { gasLimit: 10_000_000, gasPrice });
        (await tx10.wait()).status;
        // Check
        let isAdmin = await organization.isAdmin(adminAddress);
        if (!isAdmin) throw Error(`[ERROR] ${adminAddress} was not set as ${orgName}'s ADMIN!`);
    }

    const deploymentData = {
        "deployer": deployer.address,
        "deployerPK": deployer.privateKey,
        "adminAddress": adminAddress,
        "systemRegistrar": systemRegistrar.address,
        "walletFactoryAddress": walletFactoryAddress,
        "tokenFactoryAddress": tokenFactoryAddress,
        "organizationFactoryAddress": organizationFactoryAddress,
        "access": accessAddress,
        "organizations": [
            {
                "address": newOrgAddress,
                "label": label,
                "name": orgName
            }
        ]
    };

    console.log(JSON.stringify(deploymentData, null, 2));
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
