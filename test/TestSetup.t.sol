// SPDX-License-Identifier: AGPL-3.0-only
pragma solidity ^0.8.35;

import "forge-std/Test.sol";
import "../contracts/ens/SystemRegistrar.sol";
import "../contracts/Organization.sol";
import "../contracts/TokenFactory.sol";
import "../contracts/WalletFactory.sol";
import "../contracts/OrganizationFactory.sol";
import "../contracts/ProxyWallet.sol";
import "../contracts/tokens/BaseToken.sol";
import "../contracts/tokens/ExpiringToken.sol";
import "../contracts/tokens/UniqueToken.sol";

/// @notice Shared base test contract that deploys the full system
contract TestSetup is Test {
    SystemRegistrar public registrar;
    SystemAccessControl public accessControl;
    TokenFactory public tokenFactory;
    WalletFactory public walletFactory;
    OrganizationFactory public orgFactory;
    Organization public org;

    address public owner;
    address public alice;
    address public bob;
    address public charlie;

    bytes32 public constant TOKEN_ID = keccak256("TOKEN_1");
    bytes32 public constant TOKEN_ID_2 = keccak256("TOKEN_2");
    bytes32 public constant TOKEN_ID_3 = keccak256("TOKEN_3");

    function setUp() public virtual {
        owner = address(this);
        alice = makeAddr("alice");
        bob = makeAddr("bob");
        charlie = makeAddr("charlie");

        // Deploy sub-contracts individually
        TokenFactory _tokenFactory = new TokenFactory();

        // Predict SystemRegistrar address (deployed after walletFactory, orgFactory)
        uint64 nonce = vm.getNonce(address(this));
        address predictedRegistrar = vm.computeCreateAddress(address(this), nonce + 2);

        WalletFactory _walletFactory = new WalletFactory(predictedRegistrar);
        OrganizationFactory _orgFactory = new OrganizationFactory(predictedRegistrar);

        registrar = new SystemRegistrar(
            address(_tokenFactory),
            address(_walletFactory),
            address(_orgFactory)
        );
        require(address(registrar) == predictedRegistrar, "address prediction mismatch");

        // Get deployed sub-contracts
        accessControl = registrar.accessControl();
        tokenFactory = TokenFactory(address(registrar.tokenFactory()));
        walletFactory = WalletFactory(address(registrar.walletFactory()));
        orgFactory = OrganizationFactory(address(registrar.organizationFactory()));

        // Grant ADMIN_MANAGER_ROLE to orgFactory so it can register organizations
        accessControl.grantRole(accessControl.ADMIN_MANAGER_ROLE(), address(orgFactory));

        // Create an organization via factory
        orgFactory.newOrganization(keccak256("TEST_ORG"));
        org = Organization(registrar.getOrganizationAt(0));

        // Grant ORG_ADMIN_ROLE to owner (test contract)
        org.grantRole(org.ORG_ADMIN_ROLE(), owner);
    }
}
