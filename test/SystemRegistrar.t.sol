// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "./TestSetup.t.sol";
import "../contracts/ens/RestrictedResolver.sol";

/// @notice Tests for SystemRegistrar functionality
contract SystemRegistrarTest is TestSetup {
    function setUp() public override {
        super.setUp();
        accessControl.grantRole(accessControl.USER_ADMIN(), owner);
    }

    /// @dev accessControl/tokenFactory/walletFactory/organizationFactory return deployed addresses
    function test_factoryAddresses() public view {
        assertTrue(address(registrar.accessControl()) != address(0));
        assertTrue(address(registrar.tokenFactory()) != address(0));
        assertTrue(address(registrar.walletFactory()) != address(0));
        assertTrue(address(registrar.organizationFactory()) != address(0));
    }

    /// @dev registerContract works
    function test_registerContract() public {
        bytes32 testLabel = keccak256("test");
        registrar.registerContract(testLabel, alice);

        bytes32 node = keccak256(abi.encodePacked(registrar.CONTRACTS_NODE(), testLabel));
        assertEq(registrar.addr(node), alice);
    }

    /// @dev registerOrganization works
    function test_registerOrganization() public {
        bytes32 testLabel = keccak256("test-org");
        registrar.registerOrganization(testLabel, alice);

        bytes32 node = keccak256(abi.encodePacked(registrar.ORGANIZATION_NODE(), testLabel));
        assertEq(registrar.addr(node), alice);

        // Check it was added to list
        assertEq(registrar.getOrganizationAt(1), alice); // index 0 is from setUp
        assertEq(registrar.getOrganizationLength(), 2);
    }

    /// @dev addr() returns registered addresses (and zero for unregistered)
    function test_addrReturnsZeroForUnregistered() public view {
        bytes32 fakeNode = keccak256(abi.encodePacked(registrar.CONTRACTS_NODE(), keccak256("nonexistent")));
        assertEq(registrar.addr(fakeNode), address(0));
    }

    /// @dev resolver() returns resolver address
    function test_resolver() public view {
        address resolverAddr = registrar.resolver(registrar.CONTRACTS_NODE());
        assertTrue(resolverAddr != address(0));
    }

    /// @dev registerId/getAllOrgs/getIdForEveryOrg/getAllIds/getAllIdsForOrg work
    function test_registerIdAndGetters() public {
        bytes32 id1 = keccak256("ID_1");
        bytes32 id2 = keccak256("ID_2");
        bytes32 id3 = keccak256("ID_3");

        address[] memory orgsArr = new address[](1);
        orgsArr[0] = address(org);

        // Register first id
        vm.expectEmit(true, true, true, false, address(registrar));
        emit ISystemRegistrar.IdRegistered(id1, address(org), alice);
        registrar.registerId(id1, address(org), alice, orgsArr);

        assertEq(registrar.accountIds(id1, address(org)), alice);
        assertEq(registrar.idCount(), 1);
        assertEq(registrar.allIds(0), id1);

        // Re-registering same id doesn't increment count
        registrar.registerId(id1, address(org), alice, orgsArr);
        assertEq(registrar.idCount(), 1);

        // Register more
        registrar.registerId(id2, address(org), bob, orgsArr);
        registrar.registerId(id3, address(org), charlie, orgsArr);
        assertEq(registrar.idCount(), 3);

        // getIdForEveryOrg
        address[] memory emptyOrgs = new address[](0);
        (address[] memory addresses, address[] memory returnedOrgs) = registrar.getIdForEveryOrg(emptyOrgs, id1);
        assertEq(addresses[0], alice);
        assertEq(returnedOrgs[0], address(org));

        // getAllIds
        bytes32[] memory allIds = registrar.getAllIds(0, 0);
        assertEq(allIds[0], id1);
        assertEq(allIds[1], id2);
        assertEq(allIds[2], id3);

        // getAllIdsForOrg
        (bytes32[] memory ids, address[][] memory addrs, address[][] memory orgs2) = registrar.getAllIdsForOrg(0, 0, emptyOrgs);
        assertEq(ids[0], id1);
        assertEq(addrs[0][0], alice);
        assertEq(orgs2[0][0], address(org));
    }

    /// @dev getAllOrgs works
    function test_getAllOrgs() public view {
        address[] memory allOrgs = registrar.getAllOrgs();
        assertEq(allOrgs[0], address(org));
        assertEq(allOrgs.length, 1);
    }

    /// @dev registerRecord works
    function test_registerRecord() public {
        bytes32 testLabel = keccak256("test-record");
        bytes32 contractsNode = registrar.CONTRACTS_NODE();

        registrar.registerRecord(testLabel, contractsNode);

        // Set addr via resolver directly
        address resolverAddr = registrar.resolver(contractsNode);
        bytes32 node = keccak256(abi.encodePacked(contractsNode, testLabel));
        RestrictedResolver(resolverAddr).setAddr(node, alice);

        assertEq(registrar.addr(node), alice);
    }

    /// @dev setApprovalForAll works
    function test_setApprovalForAll() public {
        registrar.setApprovalForAll(alice, true);

        ENS ens = registrar.ens();
        assertTrue(ens.isApprovedForAll(address(registrar), alice));

        registrar.setApprovalForAll(alice, false);
        assertFalse(ens.isApprovedForAll(address(registrar), alice));
    }
}

/// @notice Tests for SystemRegistrar failure cases
contract SystemRegistrarFailuresTest is TestSetup {
    function setUp() public override {
        super.setUp();
    }

    /// @dev non-admin-manager cant register contracts
    function test_revert_nonAdminManagerCantRegisterContract() public {
        vm.prank(alice);
        vm.expectRevert("SystemRegistry: not authorised");
        registrar.registerContract(keccak256("test"), alice);
    }

    /// @dev non-admin-manager cant register orgs
    function test_revert_nonAdminManagerCantRegisterOrg() public {
        vm.prank(alice);
        vm.expectRevert("SystemRegistry: not authorised");
        registrar.registerOrganization(keccak256("test"), alice);
    }

    /// @dev non-admin-manager cant setApproval
    function test_revert_nonAdminManagerCantSetApproval() public {
        vm.prank(alice);
        vm.expectRevert("SystemRegistry: not authorised");
        registrar.setApprovalForAll(alice, true);
    }

    /// @dev non-org-admin cant registerId
    function test_revert_nonOrgAdminCantRegisterId() public {
        address[] memory emptyOrgs = new address[](0);

        vm.prank(alice);
        vm.expectRevert("org admin");
        registrar.registerId(keccak256("test"), address(org), alice, emptyOrgs);
    }

    /// @dev non-admin cant registerRecord on restricted resolver
    function test_revert_nonAdminCantRegisterRecord() public {
        bytes32 contractsNode = registrar.CONTRACTS_NODE();

        vm.prank(alice);
        vm.expectRevert("SystemRegistry: not authorised");
        registrar.registerRecord(keccak256("test"), contractsNode);
    }
}
