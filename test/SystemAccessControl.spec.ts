import { SignerWithAddress } from "@nomiclabs/hardhat-ethers/dist/src/signer-with-address";
import chai, { expect } from "chai";
import { ethers, waffle } from "hardhat";

import { SystemAccessControl } from "../typechain";
import { getContractFactory } from "./utils";

chai.use(waffle.solidity);

describe("SystemAccessControl", () => {
	let owner: SignerWithAddress;
	let accessControl: SystemAccessControl;

	beforeEach(async () => {
		[owner] = await ethers.getSigners();

		const accessControlFactory = await getContractFactory("SystemAccessControl", owner);

		accessControl = await accessControlFactory.deploy(owner.address);
		await accessControl.deployed();
	});

	it("should setup access properly", async () => {
		const AdminManagerRole = await accessControl.ADMIN_MANAGER_ROLE();
		const userAdminRole = await accessControl.USER_ADMIN();

		expect(await accessControl.hasRole(AdminManagerRole, owner.address)).to.be.true;
		expect(await accessControl.getRoleAdmin(AdminManagerRole)).to.equal(AdminManagerRole);
		expect(await accessControl.getRoleAdmin(userAdminRole)).to.equal(AdminManagerRole);
	});
});
