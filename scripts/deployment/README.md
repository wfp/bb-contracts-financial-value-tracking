# Smart Contracts Deployment

## Overview



## Setup

Install the dependencies (add `sudo` if necessary):
```bash
apt update
apt install -y build-essential git make gcc g++ python3-dev curl ca-certificates gnupg

# NodeJS
mkdir -p /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg

NODE_MAJOR=18
echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_$NODE_MAJOR.x nodistro main" | tee /etc/apt/sources.list.d/nodesource.list

apt update
apt install -y nodejs
```

Clone the repository (branch `v3.1`) and set it up:
```bash
git clone -b v3.1 https://worldfoodprogramme@dev.azure.com/worldfoodprogramme/BuildingBlocks/_git/BB-Smartcontracts

cd BB-Smartcontracts

npm i
```

## Setting network endpoint:
- Add a network (eg `local`) to the `networks` key of Hardhat's [config](../../hardhat.config.ts) file:
```
local: {
    url: "http://0.0.0.0:8545",
    accounts: [],
},
```

## Setting Deployer's Private Key and Admin Address
```bash
export DEPLOYER_KEY='0x...'
export ADMIN_ADDR='0x...'

# [Optional] If we already have a deployed SystemRegistar and just want to create a new Organization
export SYSTEM_REGISTRAR_ADDR='0x...'
export NEW_ORG_NAME='MyNewOrgName'
```

## Deploying
```bash
npm run deploy

# Or
npx hardhat run scripts/deployment/run.ts --network local
```

## [EXTRA] Workflow Example

We should see something like this in the terminal:
```bash
export DEPLOYER_KEY='0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342'
export ADMIN_ADDR='0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac'

npm run deploy

>>

> buildingblocks-smartcontracts@3.1.0 deploy
> hardhat run scripts/deployment/run.ts --network local

Creating Typechain artifacts in directory typechain for target ethers-v5
Successfully generated Typechain artifacts!
[SystemRegistrar] Deploying contract...
[SystemRegistrar] Deployed at: 0xC2Bf5F29a4384b1aB0C063e1c666f02121B6084a
[Access         ] Setting 0x6Be02d1d3665660d22FF9624b7BE0551ee1Ac91b (deployer) as systemRegistrar.USER_ADMIN...
[Access         ] Setting 0x64A9d747fACd29Ba2A528741f7890f632C1E975f (organizationFactoryAddress) as systemRegistrar.ADMIN_MANAGER_ROLE...
[Organization   ] Creating new 'yem' Organization...
[Organization   ] Deployed at: 0x26d88d74BADC011913Ec9f0792af0D2990754853
[Organization   ] Setting 0x6Be02d1d3665660d22FF9624b7BE0551ee1Ac91b (deployer) as 'yem' ADMIN...
[Organization   ] authorizingTransfer (b, b)...
[Organization   ] authorizingTransfer (b, v)...
[Organization   ] authorizingTransfer (v, v)...
[Organization   ] authorizingTransfer (v, b)...
[Organization   ] Setting 0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac (adminAddr) as 'yem' ADMIN...
{
  "deployer": "0x6Be02d1d3665660d22FF9624b7BE0551ee1Ac91b",
  "deployerPK": "0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342",
  "adminAddress": "0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac",
  "systemRegistrar": "0xC2Bf5F29a4384b1aB0C063e1c666f02121B6084a",
  "walletFactoryAddress": "0x9f7F6a7C28e9d0733fD2d59071bA500B54430044",
  "tokenFactoryAddress": "0xe982D7547900694e16b3A729092730B11E2D14Bd",
  "organizationFactoryAddress": "0x64A9d747fACd29Ba2A528741f7890f632C1E975f",
  "access": "0x555cFF6E4Aa1dA5Cd1F947a825f159dd9c1E85E0",
  "organizations": [
    {
      "address": "0x26d88d74BADC011913Ec9f0792af0D2990754853",
      "label": "0xfefdfbc47026bbe7df4638db8b37bfbd9adf6420fc7a3e795b7eddc916dd5d89",
      "name": "yem"
    }
  ]
}
```

Using an existing SystemRegistrar to create a new Organization:
```bash
export DEPLOYER_KEY='0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342'
export ADMIN_ADDR='0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac'
export SYSTEM_REGISTRAR_ADDR='0xC2Bf5F29a4384b1aB0C063e1c666f02121B6084a'
export NEW_ORG_NAME='MyNewOrgName'

npm run deploy

>>

> buildingblocks-smartcontracts@3.1.0 deploy
> hardhat run scripts/deployment/run.ts --network local

Creating Typechain artifacts in directory typechain for target ethers-v5
Successfully generated Typechain artifacts!
[SystemRegistrar] Deployed at: 0xC2Bf5F29a4384b1aB0C063e1c666f02121B6084a
[Access         ] Setting 0x6Be02d1d3665660d22FF9624b7BE0551ee1Ac91b (deployer) as systemRegistrar.USER_ADMIN...
[Access         ] Setting 0x64A9d747fACd29Ba2A528741f7890f632C1E975f (organizationFactoryAddress) as systemRegistrar.ADMIN_MANAGER_ROLE...
[Organization   ] Creating new 'MyNewOrgName' Organization...
[Organization   ] Deployed at: 0x33Ef26E756357AFa2FF842A9FD311a374F9879E7
[Organization   ] Setting 0x6Be02d1d3665660d22FF9624b7BE0551ee1Ac91b (deployer) as 'MyNewOrgName' ADMIN...
[Organization   ] authorizingTransfer (b, b)...
[Organization   ] authorizingTransfer (b, v)...
[Organization   ] authorizingTransfer (v, v)...
[Organization   ] authorizingTransfer (v, b)...
[Organization   ] Setting 0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac (adminAddr) as 'MyNewOrgName' ADMIN...
{
  "deployer": "0x6Be02d1d3665660d22FF9624b7BE0551ee1Ac91b",
  "deployerPK": "0x99b3c12287537e38c90a9219d4cb074a89a16e9cdb20bf85728ebd97c343e342",
  "adminAddress": "0xf24FF3a9CF04c71Dbc94D0b566f7A27B94566cac",
  "systemRegistrar": "0xC2Bf5F29a4384b1aB0C063e1c666f02121B6084a",
  "walletFactoryAddress": "0x9f7F6a7C28e9d0733fD2d59071bA500B54430044",
  "tokenFactoryAddress": "0xe982D7547900694e16b3A729092730B11E2D14Bd",
  "organizationFactoryAddress": "0x64A9d747fACd29Ba2A528741f7890f632C1E975f",
  "access": "0x555cFF6E4Aa1dA5Cd1F947a825f159dd9c1E85E0",
  "organizations": [
    {
      "address": "0x33Ef26E756357AFa2FF842A9FD311a374F9879E7",
      "label": "0xbcb27d0548dbd782381f8a71bde24862ad2f6b8e91747c3c3cb0a7433c589b8f",
      "name": "MyNewOrgName"
    }
  ]
}
```
