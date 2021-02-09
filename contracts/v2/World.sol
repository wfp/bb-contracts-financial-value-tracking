pragma solidity ^0.6.1;

import "./AccountRegistry.sol";
import "./AgencyRegistry.sol";
import "./BeneficiaryRegistry.sol";
import "./TokenRegistry.sol";
import "../Ownable.sol";

/// @title A representation of the World with its agencies and tokens
/// @author Parity Team <admin@parity.io>
/// @notice This contract includes a list of all the agencies, as well
/// as a all the available tokens in this given world.
/* solium-disable-next-line no-empty-blocks */
contract World is Ownable, AgencyRegistry, AccountRegistry, BeneficiaryRegistry, TokenRegistry {}
