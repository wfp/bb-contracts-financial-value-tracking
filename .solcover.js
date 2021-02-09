module.exports = {
    istanbulReporter: [ "html", "text", "json" ],
    skipFiles: [
        "Dummy.sol", "SafeMath.sol", "Ownable.sol",
        "v2/BuildingBlocksV2_Tests.sol", "v2/BuildingBlocksV2_ETest.sol",
        "v1"
    ]
};
