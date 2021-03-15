import chai from "chai";
import { ethers, waffle, artifacts } from "hardhat";
import "@nomiclabs/hardhat-ethers";
import "@nomiclabs/hardhat-waffle";
chai.use(waffle.solidity);
import { expect, assert } from "chai";
import should from "should";
import { checkAllBalances, checkStatusOfTx, checkTotalAccounting } from "./utils";
import { access } from "fs-extra";

describe("Access", function () {
	let ens: any, alice: any, bob: any, owner: any, access: any

	beforeEach(async () => {
		[owner, alice, bob] = await ethers.getSigners();
		const SystemAccessControl = await artifacts.readArtifact("SystemAccessControl")
		access = await waffle.deployContract(owner, SystemAccessControl)
		await access.deployed()

	});


	it.only("should setup access properly", async function () {
		const superAdmin = await access.SUPER_ADMIN_ROLE()
		const userAdmin = await access.USER_ADMIN()

		const hasRole = await access.hasRole(superAdmin, owner.address)
		const superRoleAdmin = await access.getRoleAdmin(superAdmin)
		const userRoleAdmin = await access.getRoleAdmin(userAdmin)

		assert.equal(hasRole, true)
		assert.equal(superRoleAdmin, superAdmin)
		assert.equal(userRoleAdmin, superAdmin)

	})

})
